# Kata Edu Backend — Nhật ký thay đổi API theo ngày (hướng dẫn FE)

> Với những thay đổi trước ngày 15/7/2026 hãy đọc file README.md.

File này ghi lại các thay đổi API dành cho Frontend **theo ngày sửa đổi code**, mới nhất ở trên cùng. Nội dung và văn phong hướng dẫn giống `README.md`, nhưng tổ chức theo dòng thời gian để FE dễ theo dõi "hôm đó đổi gì". Contract đầy đủ vẫn tra ở `README.md`.

Các response JSON được bọc trong envelope chuẩn; API tải file trả nội dung nhị phân theo contract riêng:

```jsonc
// success
{ "success": true, "data": { }, "meta": { }, "requestId": "…", "timestamp": "…" }
// error
{ "success": false, "statusCode": 400, "errorCode": "…", "message": "…",
  "fieldErrors": { }, "path": "…", "requestId": "…", "timestamp": "…" }
```

## 2026-11-28

### Thêm / bớt học sinh cho lượt giao bài thi đã tạo

Trước đây danh sách học sinh của một lượt giao bài thi bị chốt lúc tạo; học sinh vào lớp sau không nhận được bài. Giờ giáo viên (hoặc admin) thêm/bớt được học sinh trên lượt giao **đang hoạt động**. Quyền `learning.assign`, áp dụng cho cả lượt giao theo lớp lẫn giao theo danh sách học sinh. Chỉ áp dụng cho **lượt giao bài thi**; lượt giao giáo trình chưa đổi.

**Thêm học sinh**: `POST /learning/teacher/exam-assignments/:id/students`

```jsonc
// request
{ "studentIds": ["<studentId>", "…"] }   // id trong bảng students (student.id), ít nhất 1
// response.data
{
  "added": 2,        // học sinh mới được giao
  "reactivated": 1,  // học sinh từng bị bớt, được giao lại
  "skipped": 1,      // đã có trong lượt giao, bỏ qua (không lỗi)
  "assignment": { /* cùng shape với GET /learning/teacher/exam-assignments/:id */ }
}
```

- Phạm vi học sinh giống lúc tạo, tính theo **giáo viên của lượt giao** (không phải người đang gọi):
  - Lượt giao theo lớp (`classId` khác null): chỉ học sinh đang học lớp đó. Sai thì 404 "Một hoặc nhiều học viên không thuộc lớp đang hoạt động".
  - Lượt giao theo danh sách: học sinh thuộc các lớp giáo viên đó phụ trách. Sai thì 404 "Một hoặc nhiều học viên không thuộc lớp giáo viên đang quản lý".
- Học sinh mới nhận bài ngay, `status = "assigned"`, tiến độ 0. Báo cáo tính bài từ thời điểm được thêm, không bị tính trễ các tháng trước.
- Gợi ý FE: ô chọn học sinh dùng lại cách lọc của form tạo lượt giao, và loại sẵn học sinh đã có trong `assignment.students`.

**Bớt học sinh**: `POST /learning/teacher/exam-assignments/:id/students/remove`

Dùng `POST …/remove` chứ không phải `DELETE`, vì một số proxy bỏ mất body của `DELETE`.

```jsonc
// request
{ "studentIds": ["<studentId>"] }
// response.data
{ "removed": 1, "assignment": { /* … */ } }
```

- **Chỉ bớt được học sinh chưa có lượt làm nào** trong lượt giao này (tính cả bài đang làm dở, làm lại, hết giờ). Nhờ vậy báo cáo, bảng xếp hạng và thống kê không bị đổi số liệu.
- Bớt theo kiểu **tất cả hoặc không**: chỉ cần một học sinh trong danh sách đã làm bài là cả request bị từ chối, không ai bị bớt:

```jsonc
{
  "statusCode": 409,
  "errorCode": "STUDENT_HAS_ATTEMPTS",
  "message": "Không thể bớt học sinh đã làm bài: Nguyễn A, Trần B. Hãy huỷ lượt giao nếu giao nhầm.",
  "details": { "studentIds": ["<studentId>", "…"] },
}
```

- Học sinh bị bớt không còn thấy bài trong `GET /learning/student/exam-assignments`. Gọi lại bằng `id` cũ (link cũ) thì không còn truy cập được.
- Bớt **không xóa** dữ liệu. Thêm lại học sinh đó sau này thì dùng lại đúng bản ghi cũ (vào `reactivated`).
- Gợi ý FE: chỉ bật nút "Bớt" khi `students[i].status === "assigned"`, vì status chuyển `in_progress` ngay khi học sinh bắt đầu lượt đầu tiên. Lỗi 409 ở trên vẫn có thể xảy ra nếu học sinh vừa bấm làm bài, nên FE vẫn hiện `message` của lỗi.

**Các lỗi chung của 2 API**

| HTTP      | Khi nào                                                                         | message                                                                   |
| --------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 400       | `studentIds` rỗng hoặc có id không phải UUID                                    | lỗi validate (`fieldErrors`)                                              |
| 403       | Giáo viên không phải người tạo lượt giao                                        | "Không có quyền truy cập lượt giao này"                                   |
| 404       | Không có lượt giao                                                              | "Không tìm thấy lượt giao bài thi"                                        |
| 404       | (bớt) Học sinh không có trong lượt giao, hoặc đã bị bớt trước đó                | "Một hoặc nhiều học sinh không có trong lượt giao"                        |
| 404       | (thêm) Môn của bài thi đã ngừng                                                 | "Môn học không tồn tại hoặc đã ngừng hoạt động"                           |
| 403 / 404 | (thêm, lượt giao theo lớp) Giáo viên không còn phụ trách lớp, hoặc lớp đã ngừng | "Giáo viên không phụ trách lớp này" / "Không tìm thấy lớp đang hoạt động" |
| 409       | Lượt giao đã hủy                                                                | "Lượt giao đã huỷ, không thể sửa danh sách học sinh"                      |
| 409       | Danh sách có id trùng                                                           | "Danh sách học viên bị trùng"                                             |
| 409       | (bớt) Sau khi bớt không còn học sinh nào                                        | "Không thể bớt hết học sinh. Hãy huỷ lượt giao."                          |
| 409       | (bớt) Có học sinh đã làm bài                                                    | `errorCode = "STUDENT_HAS_ATTEMPTS"` (xem trên)                           |

Sau khi thêm/bớt thành công, FE reload danh sách lượt giao, hoặc dùng luôn `data.assignment` trả về để cập nhật dòng đó.

### Danh sách lượt giao chỉ trả học sinh đang được giao

- `GET /learning/teacher/exam-assignments` (khi `includeStudents` khác `false`): `students[]` của từng lượt giao **không còn** chứa học sinh đã bị bớt. Trước đây chưa có cách bớt nên chưa lộ lỗi; giờ cột "Đối tượng" và tooltip trên FE tự hiển thị đúng mà không cần sửa.
- `GET /learning/teacher/exam-assignments/:id`, thống kê (`/analytics/summary`, `/analytics/students`) và số người nhận khi `includeStudents=false` vốn đã chỉ tính học sinh đang được giao, không đổi.

### Câu gốc viết lại / sửa lỗi dùng chữ, ảnh hoặc âm thanh

Áp dụng cho `sentence_rewrite`, `hint_rewrite`, `error_correction` (`POST /learning/questions`, `PATCH /learning/questions/:id`). Trước đây câu gốc (`detail.sourceSentence`, hoặc `detail.incorrectSentence` với `error_correction`) **bắt buộc là chữ**. Câu hỏi chỉ có ảnh hoặc âm thanh qua được form FE nhưng bị BE trả 400.

- Giờ câu gốc chỉ cần **1 trong 3**: chữ (không tính toàn dấu cách), media `prompt_image`, hoặc media `prompt_audio`. Media `explanation_*` và `attachment` không được tính.
- Câu gốc trống thì gửi `""`. Bỏ hẳn trường này cũng được, BE lưu `""`.
- Các trường dùng để chấm điểm vẫn bắt buộc như cũ: `acceptedAnswers` (cùng `hintWord` với `hint_rewrite`), và `correctSentence`. Cách chấm điểm không đổi.
- `PATCH` kiểm tra trên **dữ liệu đã gộp** (dữ liệu cũ cộng phần gửi lên) và khoá câu hỏi trong lúc sửa:
  - Gửi `{ "mediaIds": [] }` cho câu chỉ có ảnh: bị từ chối.
  - Gửi `{ "detail": … }` mà không gửi `mediaIds`: media hiện có vẫn được tính.
  - Câu hỏi cũ đang thiếu câu gốc trong DB, khi sửa sẽ phải bổ sung chữ, ảnh hoặc âm thanh mới lưu được.

| HTTP | Khi nào                                                | message                                                                    |
| ---- | ------------------------------------------------------ | -------------------------------------------------------------------------- |
| 400  | Không có chữ, `prompt_image` hay `prompt_audio`        | "Câu gốc cần nội dung chữ, ảnh hoặc âm thanh đề bài"                       |
| 400  | `sentence_rewrite` thiếu `acceptedAnswers`             | "Câu hỏi viết lại câu cần ít nhất một đáp án chấp nhận"                    |
| 400  | `hint_rewrite` thiếu `hintWord` hoặc `acceptedAnswers` | "Câu hỏi viết lại theo gợi ý cần từ gợi ý và ít nhất một đáp án chấp nhận" |
| 400  | `error_correction` thiếu `correctSentence`             | "Câu hỏi sửa lỗi cần câu đúng"                                             |

**FE: không bắt buộc sửa.** Form tạo/sửa (`QuestionFormModal`) đã kiểm tra "chữ hoặc ảnh/audio đề bài" và gửi câu gốc rỗng là `""`. Màn làm bài hiển thị ảnh và audio đề bài cho cả 3 dạng.

**FE: gợi ý sửa ở modal sửa nhanh câu hỏi (`CurriculumOverviewTab`)**

1. Ô đề bài đang đặt `required: true`, nên câu hỏi chỉ có ảnh hoặc audio không lưu được ở modal này. Lỗi này áp với mọi dạng, kể cả `multiple_choice`, và có từ trước. Nên đổi sang cùng quy tắc với form chính: có chữ, **hoặc** câu hỏi đang có media `prompt_image` / `prompt_audio`.
2. **Lỗi có từ trước, nên ưu tiên:** với 3 dạng trên, modal chỉ gửi `prompt`, không cập nhật `detail.sourceSentence` / `detail.incorrectSentence`. Sửa câu gốc ở đây thì học sinh thấy chữ đề bài mới, còn ô câu gốc cũ vẫn hiện (khi hai chữ khác nhau). Cách sửa: với 3 dạng này, gửi kèm `detail` lấy từ detail hiện tại và thay câu gốc bằng chữ mới, giống cách form chính làm.

### Triển khai

- Không có migration, không đổi dependency.

## 2026-11-01

### Media và bài đọc: ngừng không còn bị chặn, có kích hoạt lại

- `DELETE /learning/media-assets/:id` và `DELETE /learning/reading-passages/:id` không còn 409 "đang được N câu hỏi sử dụng". Lần gọi đầu (không `?confirm=true`) trả `CONFIRM_REQUIRED` kèm số câu hỏi và vài đề bài mẫu; xác nhận thì chỉ đặt `is_active = false`, **không gỡ** khỏi câu hỏi. Câu hỏi, đề đã phát hành và bài làm cũ giữ nguyên vì snapshot chép sẵn địa chỉ file/văn bản; file chỉ bị cron xóa khi không còn tham chiếu nào (không đổi).
- Lưu câu hỏi chỉ kiểm tra media/bài đọc **mới thêm** còn hoạt động; thứ câu hỏi đã dùng sẵn thì cho qua dù đã ngừng, nên câu hỏi vẫn sửa được.
- Thêm `PATCH /learning/media-assets/:id/reactivate` và `PATCH /learning/reading-passages/:id/reactivate` (quyền `learning.delete`, cần môn còn hoạt động).

### Bỏ trạng thái `archived` ("Ngừng phát hành")

Trạng thái nội dung (đề thi, giáo trình, câu hỏi) chỉ còn `draft` và `published`. `archived` chưa từng được UI đặt và BE đối xử y hệt `draft`, nên bỏ để khỏi nhầm với "ngừng hoạt động" (`isActive = false`).

- `PATCH …/:id/status` và các DTO tạo/sửa chỉ nhận `draft` | `published`; gửi `archived` trả 400.
- Migration `1780000045000`: đổi các dòng `archived` còn lại về `draft`, rồi tạo lại kiểu `content_status_enum` chỉ còn 2 giá trị (`down` thêm lại `archived`). Đổi kiểu cột khóa bảng `exams`, `curriculums`, `questions` trong thời gian ngắn, nên chạy ngoài giờ cao điểm.

### Ngừng hoạt động: luôn cho phép, hỏi xác nhận kèm ảnh hưởng

Các API ngừng hoạt động không còn chặn vì "đang được tham chiếu". Lần gọi đầu (không có `?confirm=true`) BE **không đổi gì** mà trả 409:

```jsonc
{
  "statusCode": 409,
  "errorCode": "CONFIRM_REQUIRED",
  "message": "Vui lòng xác nhận trước khi ngừng hoạt động",
  "details": {
    "impacts": ["15 học sinh đang học: sẽ không làm được bài mới của lớp", "…"],
  },
}
```

FE hiện danh sách `impacts` (chỉ đếm những thứ còn hoạt động), người dùng đồng ý thì gọi lại cùng API kèm `?confirm=true`. Áp dụng cho:

- `DELETE /centers/:id`, `/classes/:id`, `/specializations/:id`
- `DELETE /learning/{levels,skills,topics,tags}/:id`, `/learning/questions/:id`, `/learning/exams/:id`, `/learning/curriculums/:id`
- `PATCH /learning/exams/:id/status` khi chuyển bài **đang phát hành** về nháp
- `DELETE /learning/curriculums/:id/exams/:examId`, `/learning/teacher/class-curriculums/:id`
- `DELETE /learning/teacher/exam-assignments/:id`, `/learning/teacher/curriculum-assignments/:id` (hủy giao)

Media và bài đọc đang được câu hỏi dùng vẫn bị chặn (409), message nêu số câu hỏi.

### Ngừng là tạm dừng, kích hoạt lại thì có lại như cũ

- **Lớp**: chỉ tắt lớp; giáo trình gắn với lớp và tiến độ học sinh giữ nguyên. Gỡ giáo trình khỏi lớp rồi gắn lại thì học sinh nối lại tiến độ cũ.
- **Trung tâm / môn học**: các lớp đang hoạt động của nó dừng theo (cột mới `classes.stopped_by`). Kích hoạt lại trung tâm/môn thì đúng các lớp đó mở lại; lớp admin tự ngừng trước đó vẫn đóng. Nội dung của môn (câu hỏi, đề, giáo trình) không bị tắt, chỉ bị khóa: không sửa, phát hành hay giao được khi môn đang ngừng.
- **Kỹ năng / chủ đề / thẻ / cấp độ**: ngừng thì gỡ khỏi các câu hỏi (và giáo trình, bài đọc với cấp độ). Kích hoạt lại **không** tự gắn lại. Chủ đề còn chủ đề con đang hoạt động vẫn bị chặn.
- **Đề thi, giáo trình**: thêm `PATCH /learning/exams/:id/reactivate`, `PATCH /learning/curriculums/:id/reactivate`. Tạo mới trùng mã của bản đã ngừng trả `DUPLICATE_INACTIVE_RECORD` như các danh mục khác.
- **Câu hỏi**: bỏ chặn "câu hỏi đang nằm trong đề". Các bản đề đã phát hành giữ bản chụp riêng; lần phát hành sau câu này không còn.

### Hủy giao bài giữ lịch sử

- Lượt giao bị hủy vẫn trả về trong danh sách của giáo viên với `status = "cancelled"` (trước đây biến mất). Response của API hủy giờ là `{ id, status }`.
- Bài đã làm vẫn còn trong lịch sử học sinh nhưng **không** tính vào báo cáo và bảng xếp hạng.
- Báo cáo theo khoảng thời gian giữ cả học sinh đã nghỉ học.

### Danh sách mặc định chỉ hiện mục đang hoạt động

- Mọi API danh sách (trung tâm, lớp, môn, danh mục, câu hỏi, media, bài đọc, đề, giáo trình, người dùng) mặc định trả mục đang hoạt động; truyền `isActive=false` để xem mục đã ngừng.
- `GET /learning/teacher/{exam,curriculum}-assignments` nhận `status=active|cancelled`; FE mặc định lọc `active`. Thống kê của lượt giao giáo trình đã hủy vẫn liệt kê học sinh của lượt đó.
- Nội dung của môn đã ngừng bị khóa ở mọi thao tác ghi (sửa, đổi trạng thái, thêm/gỡ/sắp xếp câu hỏi hoặc bài, sửa danh mục, bài đọc).

### Bài đang làm dở bị tạm dừng khi phía trên ngừng

Khi môn, lớp, giáo trình hoặc lượt giao của bài đã ngừng/hủy, các API bắt đầu, lưu, trả lời và nộp bài trả 409 `errorCode = "ATTEMPT_CLOSED"`. Câu đã trả lời được giữ; bài có giới hạn giờ vẫn tự nộp khi hết giờ; kích hoạt lại thì làm tiếp được. Giáo trình đã ngừng thì `GET /learning/student/curriculums/:id` trả 404.

### Khác

- Bỏ `DELETE /roles/:id` và `DELETE /permissions/:id` (không màn nào dùng, gọi nhầm có thể khóa cả nhóm người dùng).
- Sửa lỗi học sinh không bắt đầu được bài trong giáo trình gắn theo lớp ở lần đầu (lỗi SQL trong truy vấn tìm lớp được gắn).

### Lưu ý triển khai

- Chạy migration `1780000044000-keep-history-on-deactivate` (thêm `classes.stopped_by`, đưa các lượt giao đã hủy về `is_active = true`).

## 2026-10-30

### Đăng nhập: cả lớp đăng nhập cùng lúc và khóa tài khoản ngắn hơn

- `POST /auth/login` giới hạn 10 lần/phút **theo từng cặp IP + `identifier`** thay vì theo IP. Trước đây cả lớp dùng chung IP của trường chỉ 10 học sinh đầu đăng nhập được, các em còn lại nhận 429. Response và payload không đổi.
- Sai mật khẩu 5 lần thì khóa **3 phút** (trước là 15 phút). Message 401 khi bị khóa đổi thành "… vui lòng thử lại sau 3 phút".
- Refresh token cấp trước 17/10/2026 (không có session id) bị từ chối: `POST /auth/refresh` trả 401, `POST /auth/logout` trả `{ "revoked": false }`. Token cấp từ 17/10 đều có session id và hết hạn sau 7 ngày, nên thực tế không còn token cũ nào hợp lệ. FE xử lý như refresh thất bại thông thường: về màn đăng nhập.

### Giáo trình: bài thêm sau hiện cho mọi học viên

- Trước đây học viên đã bắt đầu một curriculum **không thấy và không làm được** bài thêm vào sau (chi tiết thiếu bài, `POST …/exams/:examId/attempts` trả 404), dù trang danh sách vẫn đếm đủ bài.
- Giờ khi admin thêm bài, đổi `isRequired`, gỡ bài, hoặc publish một exam đang nằm trong curriculum, BE bổ sung bài cho mọi học viên đã tham gia và tính lại `totalRequiredExamsCount`, `finishedExamsCount`, `progressPercentage`. Học viên chưa làm bài nào vẫn giữ `status = assigned`.
- Response không đổi field; FE không cần sửa.

### Bỏ API thống kê lượt giao không phân trang

Đã xóa hai endpoint cũ, FE không còn gọi:

- `GET /learning/teacher/exam-assignments/:id/analytics` → dùng `/analytics/summary`, `/analytics/students`, `/analytics/questions`.
- `GET /learning/teacher/curriculum-assignments/:id/analytics` → dùng `/analytics/students` (`meta.summary` giữ số liệu toàn đợt).

Gọi endpoint cũ giờ trả 404. Bản cũ tính "đạt" mà không loại lượt làm lại nên có thể lệch với bản phân trang; bản phân trang là số đúng.

### Chấm lại (regrade) chỉ sửa đáp án

- `POST /learning/question-versions/:id/regrade` chỉ nhận **trường đáp án** của loại câu: `selectedOptionIds`, `tokens`, `acceptedAnswers`, `correctedSentence`, `pairs`, `blanks`. Cài đặt chấm (`caseSensitive`, `allowPunctuationVariants`, `gradingMode`, `hintWord`, `mustUseHint`) giữ nguyên như bản đã phát hành, kể cả khi FE gửi kèm.
- Trả **400** khi không gửi trường đáp án nào, đáp án rỗng, hoặc `selectedOptionIds` có lựa chọn không thuộc câu hỏi. Trước đây gửi `{}` cho câu nghe điền từ sẽ chấm sai mọi học viên.
- FE hiện tại không cần sửa.

### Khác

- `PATCH /roles/:id` trả 400 khi đổi `code` của role `admin`, `teacher`, `student` (đổi `name` vẫn được). Code BE dựa vào đúng các mã này.
- Xóa ảnh trang chủ (`DELETE /admin/homepage/media/:id`) xóa luôn file trên đĩa.

### Triển khai

- Không có migration mới, không đổi dependency.
- Bỏ biến môi trường `JWT_REFRESH_TTL_MS`: hạn phiên trong DB giờ lấy từ chính refresh token, chỉ cấu hình bằng `JWT_REFRESH_EXPIRES_IN`. Biến cũ còn trong `.env` server sẽ bị bỏ qua.
- Cron 2h sáng xóa refresh token đã hết hạn quá 7 ngày.
- Log của job dọn file upload ban đêm (ảnh trung tâm, ảnh bằng cấp, media) dùng chung một format: `deleted`, `missing`, `referenced`, `failed`.
## 2026-10-23
### Báo cáo kết quả từng bài và bảng xếp hạng đúng phạm vi giao bài

Bổ sung backend theo tài liệu **Những điều cần chỉnh sửa web.docx**. Giữ nguyên lịch sử làm bài, điểm chính thức của đề kiểm tra, tiến độ ôn tập và bảng xếp hạng tổng hợp hiện tại. FE cần tích hợp các API bên dưới để hoàn thiện màn hình theo mẫu tài liệu.

API báo cáo hiện có bổ sung `data.summary`, không đổi `data.attempts` và `meta`:

```http
GET /api/v1/learning/student/attempts/:attemptId/report?page=1&limit=20
```

- JWT của học sinh, permission `learning.attempt`; `attemptId` phải thuộc học sinh đăng nhập.
- `summary` tổng hợp toàn bộ các lượt chính thức cùng học sinh, cùng đề, cùng lượt giao/đăng ký giáo trình. Không phụ thuộc trang lịch sử đang tải.
- `firstResult`: kết quả lượt chính thức `attemptNumber=1` đã nộp; chưa nộp trả `null`.
- `bestResult`: kết quả tích lũy tốt nhất của đề ôn tập. Với đề kiểm tra, luôn giữ kết quả lượt đầu; ôn tiếp đạt 100% không ghi đè điểm kiểm tra.
- `attemptsCount`: số lượt chính thức đã nộp. `attemptsToMastery`: số lượt đã nộp tính đến lần đầu tiến độ tích lũy đạt 100%; chưa đạt trả `null`. Không dùng `attemptsCount` thay cho số lần để đúng hết.
- `masteredAt`: thời điểm lần đầu đạt 100%, chưa đạt trả `null`.
- `status`: `not_started`, `in_progress`, `finished`. Đề kiểm tra `finished` sau khi nộp lượt đầu; đề ôn tập `finished` khi đạt 100%.
- Tất cả chỉ số trong `summary` loại `isRedo=true`. Lịch sử `attempts` vẫn bao gồm các lượt làm lại từ đầu để học sinh xem lại. `meta.total` là tổng lịch sử, không phải số lượt chính thức.

```jsonc
// Phần data bổ sung; ví dụ đề ôn tập 18 câu, lần đầu đúng 9 câu, lần hai đạt 100%
{
  "student": {
    "id": "<studentId>",
    "code": "HS001",
    "fullName": "Nguyễn Văn An",
  },
  "examId": "<examId>",
  "summary": {
    "firstResult": {
      "attemptId": "<attemptId-lần-1>",
      "correctCount": 9,
      "totalQuestions": 18,
      "percentage": 50,
      "submittedAt": "2026-10-22T08:10:00.000Z",
    },
    "bestResult": {
      "attemptId": "<attemptId-lần-2>",
      "correctCount": 18,
      "totalQuestions": 18,
      "percentage": 100,
      "submittedAt": "2026-10-22T08:23:00.000Z",
    },
    "attemptsCount": 2,
    "attemptsToMastery": 2,
    "masteredAt": "2026-10-22T08:23:00.000Z",
    "status": "finished",
  },
  "attempts": [
    /* Giữ contract lịch sử hiện có */
  ],
}
```

API mới cho bảng xếp hạng cạnh báo cáo:

```http
GET /api/v1/learning/student/attempts/:attemptId/leaderboard?page=1&limit=20
```

JWT vai trò `student`, permission `learning.attempt`. BE xác thực quyền sở hữu `attemptId`, tự xác định đề và nhóm; FE không gửi `studentId`, `classId`, `assignmentId` để mở rộng nhóm.

- Bài giao trực tiếp: so sánh người nhận trong cùng lượt giao bài, cùng đề. Nếu chỉ giao một nhóm trong lớp, tổng số là số người nhận, không phải toàn bộ sĩ số lớp.
- Bài trong giáo trình: cùng lượt giao giáo trình hoặc cùng liên kết giáo trình–lớp. Đăng ký không gắn lượt giao/lớp chỉ trả chính học sinh đó; không so sánh với người học cùng giáo trình ở lớp khác.
- Nhóm gồm cả người nhận chưa làm. Người đã có kết quả đứng trước người đang làm nhưng chưa nộp; người chưa bắt đầu ở cuối.
- Sắp theo tỷ lệ của `bestResult` giảm dần; bằng điểm ưu tiên ít lượt để đạt 100% hơn (chưa đạt dùng số lượt đã nộp), rồi thời điểm đạt/kết quả tốt nhất sớm hơn, cuối cùng ID để thứ tự ổn định. `rank` là thứ tự liên tiếp 1, 2, 3…, không đồng hạng.
- Mỗi entry có tên/mã và các trường summary nêu trên, thêm `rank`, `isMe`. Không trả đáp án, nội dung câu hỏi, email hoặc số điện thoại của bạn học.
- `viewer` luôn chứa dòng của học sinh đăng nhập kể cả khi nằm ngoài trang `entries`. FE dùng `viewer.rank` và `meta.total` cho ô “Xếp hạng trong lớp/nhóm”.
- `page` mặc định 1; `limit` mặc định 20, tối đa 100. Trang vượt phạm vi trả `entries=[]`, giữ `viewer` và `meta.total`.
- Bài/lượt giao không còn hoạt động hoặc attempt của người khác trả 404. UUID sai/giá trị phân trang sai trả 400; sai vai trò/quyền trả 403. JWT thiếu/hết hạn trả 401 theo cơ chế chung.

```jsonc
// data/meta bên trong envelope chuẩn
{
  "data": {
    "exam": {
      "id": "<examId>",
      "title": "Lesson 2 – School things",
      "examType": "practice",
    },
    "classId": "<classId-hoặc-null>",
    "entries": [
      {
        "student": {
          "id": "<studentId>",
          "code": "HS001",
          "fullName": "Nguyễn Văn An",
        },
        "rank": 1,
        "isMe": true,
        "firstResult": {
          /* Cùng cấu trúc summary.firstResult */
        },
        "bestResult": {
          /* Cùng cấu trúc summary.bestResult */
        },
        "attemptsCount": 2,
        "attemptsToMastery": 2,
        "masteredAt": "2026-10-22T08:23:00.000Z",
        "status": "finished",
      },
    ],
    "viewer": {
      /* Cùng cấu trúc một entry */
    },
  },
  "meta": { "page": 1, "limit": 20, "total": 12, "totalPages": 1 },
}
```

**FE sửa màn hình kết quả:** gọi report và leaderboard bằng attempt vừa nộp. Hiển thị tên từ `data.student.fullName`; kết quả lần đầu/best theo `summary`, ô “số lần để đúng hết” theo `attemptsToMastery`. Nếu chưa đạt, hiển thị “Chưa đạt 100%”, không hiển thị `null` thành 0 lần. Lịch sử vẫn phân biệt kết quả riêng lượt (`attemptCorrectCount/attemptQuestionCount`) với tiến độ tích lũy (`cumulativeCorrectCount/totalQuestions`). Dòng chưa làm hiển thị `—` thay điểm và nhãn “Chưa làm”; đề kiểm tra có thể hoàn thành dù điểm dưới 100%.

### Báo cáo tháng của giáo viên, thống kê kỹ năng và xuất Excel

```http
GET /api/v1/learning/teacher/reports/monthly?year=2026&month=10&classId=<uuid>&page=1&limit=20
GET /api/v1/learning/teacher/reports/monthly/export?year=2026&month=10&classId=<uuid>
```

Cả hai API yêu cầu JWT, vai trò `teacher` hoặc `admin`, permission `learning.assign` (hoặc quyền tổng `learning.manage`). Giáo viên chỉ xem học sinh đang thuộc lớp mình đang phụ trách; admin xem các lớp đang hoạt động. Không gửi filter lớp thì tổng hợp trong toàn bộ phạm vi được phép. Học sinh thuộc nhiều lớp chỉ xuất hiện một dòng.

| Query              | JSON                       | Excel     | Ý nghĩa                                                   |
| ------------------ | -------------------------- | --------- | --------------------------------------------------------- |
| `year`             | Bắt buộc                   | Bắt buộc  | Số nguyên 2000–2100                                       |
| `month`            | Bắt buộc                   | Bắt buộc  | Số nguyên 1–12                                            |
| `classId`          | Tùy chọn                   | Tùy chọn  | Giới hạn một lớp thuộc phạm vi quản lý                    |
| `studentId`        | Tùy chọn                   | Tùy chọn  | ID hồ sơ học sinh (`students.id`), không phải user ID     |
| `specializationId` | Tùy chọn                   | Tùy chọn  | Giới hạn môn học                                          |
| `page`, `limit`    | Mặc định 1, 20; limit ≤100 | Không gửi | Excel tự lấy toàn bộ học sinh, không chỉ trang FE đang mở |

**Quy tắc thống kê đã được xác nhận:**

- Tháng theo `Asia/Ho_Chi_Minh` (UTC+7); đầu tháng inclusive, đầu tháng sau exclusive. Tháng 10/2026 tương ứng `[2026-09-30T17:00:00Z, 2026-10-31T17:00:00Z)`.
- Đếm các đề **được giao trong tháng**, gồm giao trực tiếp và các đề trong giáo trình đã có dòng tiến độ của học sinh. Ngày giao đề là thời điểm muộn hơn giữa ngày nhận bài/giáo trình và ngày tạo liên kết đề/dòng tiến độ. Một giáo trình 10 đề tính 10 đề; cùng đề được giao ở hai lượt khác nhau tính hai nhiệm vụ.
- Chỉ tính lượt giao/người nhận còn active; lượt đã hủy không tính. Đây là báo cáo trực tiếp từ dữ liệu đang hoạt động; việc hủy bài/chuyển lớp có thể làm kết quả xem trực tiếp thay đổi. Dùng chức năng lưu/chốt bên dưới để giữ nguyên một bản báo cáo.
- `assignedExams = notStartedExams + inProgressExams + finishedExams`. Đề chưa mở là `notStarted`; đã mở nhưng chưa đạt điều kiện hoàn thành là `inProgress`. Đề ôn tập hoàn thành khi tiến độ tích lũy đạt 100%, đề kiểm tra hoàn thành khi nộp. Trạng thái lấy thực tế **đến thời điểm xem báo cáo**, kể cả học sinh hoàn thành ở tháng sau. Ví dụ bài giao tháng 9, hoàn thành tháng 10 vẫn thuộc báo cáo tháng 9 và hiển thị đã hoàn thành khi xem sau đó. Không thêm bài giao tháng khác vào số đếm. `statusAsOf` là thời điểm thống kê; `windowFrom/windowTo` chỉ giới hạn ngày giao bài.
- Tỷ lệ đúng dùng **các câu của lượt chính thức đầu tiên đã nộp đến `statusAsOf`**, bỏ mọi lượt ôn tiếp và làm lại từ đầu. `accuracy = correctAnswers / totalQuestions × 100`, làm tròn hai chữ số. Không lấy trung bình phần trăm của các đề; câu chưa trả lời trong lượt đã nộp tính chưa đúng.
- Chưa có lượt đầu đã nộp: `accuracy=null`, `totalQuestions=0`, `skills=[]`; `afterPractice` chưa có dữ liệu trả `correctCount=0`, `totalQuestions=0`, `percentage=null`. FE hiển thị “Chưa có dữ liệu”, không diễn giải là học sinh làm sai 100%.
- Học sinh trong phạm vi không được giao đề nào trong tháng vẫn có dòng với các bộ đếm bằng 0.
- Lượt giao không gắn lớp được tính cho học sinh trong phạm vi quản lý; lượt gắn lớp khác ngoài filter/phạm vi không tính.

```jsonc
{
  "data": {
    "year": 2026,
    "month": 10,
    "timeZone": "Asia/Ho_Chi_Minh",
    "windowFrom": "2026-09-30T17:00:00.000Z",
    "windowTo": "2026-10-31T17:00:00.000Z",
    "statusAsOf": "2026-10-23T09:00:00.000Z",
    "accuracyBasis": "first_official_attempt",
    "students": [
      {
        "student": {
          "id": "<studentId>",
          "code": "HS001",
          "fullName": "Nguyễn Văn An",
        },
        "assignedExams": 10,
        "notStartedExams": 3,
        "inProgressExams": 2,
        "finishedExams": 5,
        "correctAnswers": 42,
        "totalQuestions": 60,
        "accuracy": 70,
        "afterPractice": {
          "correctCount": 54,
          "totalQuestions": 60,
          "percentage": 90,
        },
        "skills": [
          {
            "skillId": "<skillId>",
            "skillName": "Ngữ pháp",
            "metadata": "frozen",
            "correct": 18,
            "total": 20,
            "accuracy": 90,
            "practiceCorrect": 20,
            "practiceTotal": 20,
            "practiceAccuracy": 100,
          },
          {
            "skillId": "<skillId-khác>",
            "skillName": "Từ vựng",
            "metadata": "frozen",
            "correct": 24,
            "total": 40,
            "accuracy": 60,
            "practiceCorrect": 34,
            "practiceTotal": 40,
            "practiceAccuracy": 85,
          },
        ],
      },
    ],
  },
  "meta": { "page": 1, "limit": 20, "total": 12, "totalPages": 1 },
}
```

**Kỹ năng và dữ liệu cũ:** snapshot câu hỏi mới lưu `skill={id,name}` hoặc `skill=null`. Kỹ năng đã lưu trong snapshot không đổi khi sửa câu hỏi/tên kỹ năng sau này. Không sửa lại snapshot hoặc phiên bản cũ và không yêu cầu migration.

| `skills[].metadata` | FE hiển thị/diễn giải                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `frozen`            | Kỹ năng đã lưu trong snapshot của câu hỏi                                                                                                              |
| `untagged`          | Snapshot mới ghi rõ chưa gắn kỹ năng; `skillId=null`                                                                                                   |
| `legacy_current`    | Snapshot cũ thiếu metadata; tạm dùng kỹ năng hiện tại của câu hỏi. Đánh dấu “Dữ liệu cũ – kỹ năng hiện tại”; thay đổi taxonomy có thể đổi thống kê này |
| `legacy_unknown`    | Snapshot cũ thiếu metadata và câu hỏi hiện tại cũng chưa gắn kỹ năng; `skillId=null`                                                                   |

Các dòng kỹ năng sắp theo tỷ lệ đúng giảm dần, số mẫu giảm dần rồi ID/metadata. Chỉ thống kê đúng/sai và tỷ lệ theo từng kỹ năng; **không gắn nhãn mạnh/yếu, không có ngưỡng tối thiểu 5 câu**, không trả `strongestSkill`/`weakestSkill`. Cùng kỹ năng nhưng nguồn metadata khác nhau trả dòng riêng; FE dùng key kết hợp `skillId + metadata`. Hiển thị số câu `total` cạnh phần trăm.

**Kết quả sau luyện:** `accuracy`, `correctAnswers`, `totalQuestions` vẫn giữ kết quả lần đầu làm chỉ số chính. Bổ sung `afterPractice={correctCount,totalQuestions,percentage}` cho từng học sinh và `practiceCorrect/practiceTotal/practiceAccuracy` cho từng dòng kỹ năng. Các chỉ số sau luyện lấy câu đã từng trả lời đúng trong các lượt chính thức đã nộp đến `statusAsOf`, tính mỗi câu một lần trong cùng nhiệm vụ/đề; không cộng trùng câu qua các lượt luyện. Vẫn loại `isRedo=true`; cùng câu được giao ở hai lượt khác nhau là hai nhiệm vụ riêng. Với đề kiểm tra, kết quả sau luyện chỉ thể hiện tiến độ luyện tập, không ghi đè điểm lần thi đầu.

**FE làm trang báo cáo giáo viên:**

1. Thêm bộ lọc tháng/năm, lớp, học sinh và môn; khi đổi filter đặt lại `page=1` và hủy/bỏ qua response cũ.
2. Bảng gồm tên/mã HS, đề được giao, chưa làm, đang làm, hoàn thành, tỷ lệ đúng lần đầu và tỷ lệ sau luyện. Dùng `meta` từ BE cho phân trang; không cộng dữ liệu trang đầu để suy ra tổng toàn lớp.
3. Mở chi tiết một học sinh bằng cùng API kèm `studentId`; vẽ biểu đồ đúng/sai theo kỹ năng từ `skills`, so sánh tỷ lệ lần đầu và sau luyện; không đánh giá năng lực mạnh/yếu. Không dùng bảng xếp hạng tổng hợp hoặc analytics một lượt giao thay cho báo cáo tháng.
4. Nút “Xuất báo cáo tháng” gọi endpoint export với **cùng filter**, bỏ `page/limit`, nhận Blob. Các trang của cùng file export được đọc trong một transaction nhất quán, tránh thiếu/trùng học sinh khi đang đổi tên hoặc chuyển lớp. File XLSX có sheet **Học sinh** và **Kỹ năng**, thêm các cột đúng/tổng/tỷ lệ sau luyện, lấy toàn bộ học sinh; trường không có dữ liệu để trống. Timeout export tối đa 10 phút theo cấu hình route, FE cần đặt timeout tải file tương ứng.

```ts
// Ví dụ Axios đã cấu hình baseURL=/api/v1 và interceptor JWT.
const params = { year, month, classId, studentId, specializationId };
const response = await api.get('/learning/teacher/reports/monthly/export', {
  params,
  responseType: 'blob',
  timeout: 600_000,
});
const url = URL.createObjectURL(response.data);
const a = document.createElement('a');
a.href = url;
a.download = `bao-cao-hoc-tap-${year}-${String(month).padStart(2, '0')}.xlsx`;
a.click();
URL.revokeObjectURL(url);
```

Client tải file cần bỏ qua bước unwrap JSON trong interceptor dùng chung. Nếu lỗi trả Blob JSON, đọc `await error.response.data.text()` rồi parse để hiển thị message chuẩn. Không lưu file lỗi thành `.xlsx`. Export không bọc envelope success vì trả binary; lỗi trước khi bắt đầu stream vẫn theo contract lỗi chung.

Query thiếu/sai tháng/năm, UUID không hợp lệ hoặc truyền field ngoài contract trả 400. `classId`/`studentId` ngoài phạm vi trả 403. Không có học sinh trong phạm vi/filter trả 200 với `students=[]`, `meta.total=0`; Excel vẫn có hai sheet và hàng tiêu đề.

### Lưu/chốt báo cáo tháng để giữ nguyên số liệu

Báo cáo live luôn cập nhật trạng thái đến lúc xem. Giáo viên có thể bấm **Lưu/chốt báo cáo** để tạo một bản lưu cố định gồm danh sách học sinh, tên/mã, số đề, kết quả lần đầu/sau luyện và kỹ năng tại `statusAsOf`. Mỗi lần lưu tạo một `id` mới; không ghi đè bản cũ, không tự động chốt theo lịch. Không có API sửa/xóa bản đã chốt.

| Thao tác           | API                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------- |
| Lưu/chốt           | `POST /api/v1/learning/teacher/reports/monthly/snapshots`                                   |
| Danh sách bản lưu  | `GET /api/v1/learning/teacher/reports/monthly/snapshots?year=2026&month=10&page=1&limit=20` |
| Xem bản lưu        | `GET /api/v1/learning/teacher/reports/monthly/snapshots/:id?page=1&limit=20`                |
| Xuất Excel bản lưu | `GET /api/v1/learning/teacher/reports/monthly/snapshots/:id/export`                         |

Cả bốn API yêu cầu JWT, vai trò teacher/admin, permission `learning.assign` hoặc `learning.manage`. Giáo viên chỉ đọc/xuất bản do chính mình tạo; admin có thể đọc tất cả. Không cần học sinh còn ở lớp cũ khi đọc bản lưu; quyền đọc theo người tạo bản lưu, không mở quyền cho giáo viên khác. ID không tồn tại hoặc không thuộc quyền đọc trả 404; học sinh gọi trả 403. Danh sách chỉ trả metadata, không tải nội dung toàn bộ các bản lưu.

```jsonc
// POST .../snapshots. BE tự tính toàn bộ; không nhận report/payload từ FE.
{ "year": 2026, "month": 10, "classId": "<uuid-lớp>" }
```

Body nhận cùng filter `year/month/classId/studentId/specializationId` của báo cáo live, **không gửi page/limit/payload**. Khi lưu, BE kiểm tra phạm vi lớp/học sinh hiện tại và lấy tất cả các trang trong cùng một transaction để không chốt thiếu học sinh. Response tạo trả 201; `data` gồm `{id,createdByUserId,year,month,filters,statusAsOf,createdAt,report}` với `report.students` đầy đủ.

GET danh sách nhận cùng filter tháng/năm và filter tùy chọn; filter lớp/học sinh/môn khớp **filter đã dùng lúc lưu**, không tìm theo từng học sinh bên trong bản toàn lớp. Response `data` là mảng metadata cùng `meta` phân trang, mặc định 20, tối đa 100. GET chi tiết có cấu trúc `data` như tạo nhưng `report.students` phân trang và `meta.total` là tổng học sinh đã lưu. Tên, trạng thái, kết quả và ghi chú kỹ năng của bản lưu không được tính lại khi xem/xuất.

**FE:** tách “Báo cáo trực tiếp” và “Báo cáo đã chốt”. Màn trực tiếp hiển thị “Các bài được giao trong tháng X — kết quả cập nhật lúc statusAsOf”, cùng cột kết quả lần đầu/sau luyện. Nút lưu gửi cùng filter đang xem, khóa nút trong lúc request để tránh lưu lặp do bấm nhiều lần; sau thành công chuyển sang bản lưu theo `id`. Mỗi bản lưu hiển thị thời điểm `statusAsOf/createdAt`. Nút tải Excel ở màn bản lưu phải gọi URL có snapshot ID, không gọi export live. Nếu muốn cập nhật số liệu, quay lại màn live và tạo bản lưu mới; các bản trước giữ nguyên.

Lưu và xuất có timeout route 10 phút. Export bản lưu dùng Blob và xử lý lỗi giống export live ở trên. Chức năng này lưu báo cáo khi bấm nút, không khóa việc giao bài, sửa câu hỏi hoặc học sinh tiếp tục làm bài.

### FE hoàn thiện tổng quan giáo trình, xem trước/sửa đề và hiển thị

Backend đã có API cho mục 4 trong tài liệu, không cần giao bài thử cho học sinh:

| Luồng FE                     | API hiện có                                                                                                                               |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Tổng quan giáo trình         | `GET /api/v1/learning/curriculums?specializationId=<uuid>&page=1&limit=20`; dùng `examCount`, `testCount`, `practiceCount`                |
| Mở giáo trình                | `GET /api/v1/learning/curriculums/:id`; các đề trong `data.exams`, theo `orderIndex`                                                      |
| Xem bản soạn hiện tại của đề | `GET /api/v1/learning/exams/:examId`; giáo viên nhận `data.questions` có câu hỏi và media                                                 |
| Xem đúng bản đã phát hành    | `GET /api/v1/learning/exams/:examId/versions/:versionId` hoặc endpoint `/questions` có phân trang; dùng `currentVersionId` từ chi tiết đề |
| Sửa nội dung câu hỏi         | `PATCH /api/v1/learning/questions/:questionId`; gửi các field cần đổi và `expectedUpdatedAt` mới nhất                                     |
| Phát hành bản đề sau sửa     | `PATCH /api/v1/learning/exams/:examId/status` với `status=published` và `expectedUpdatedAt` mới nhất                                      |

- API đọc CMS dùng `learning.read`; sửa câu hỏi dùng `learning.write`; phát hành dùng `learning.publish`. Giáo viên có bộ quyền này theo mặc định.
- Phân biệt tab **Bản đang soạn** và **Bản đã phát hành** (`currentVersionId`, `hasUnpublishedChanges`). Chế độ xem trước dùng cùng component hiển thị câu hỏi của học sinh, lấy dữ liệu CMS/phiên bản; không gọi API tạo attempt hay tự nộp câu trả lời của học sinh.
- Câu hỏi dùng chung có thể nằm trong nhiều đề. PATCH nội dung câu hỏi sửa bản soạn dùng chung và đánh dấu các đề liên quan có thay đổi chưa phát hành. Nếu muốn biến thể riêng, nhân bản câu hỏi bằng API hiện có rồi thay liên kết trong đề.
- `PATCH /learning/exams/:examId/questions/:questionId` chỉ chỉnh liên kết/thứ tự, không dùng để sửa nội dung câu hỏi. Khi sửa ảnh/options, gửi đủ danh sách cần giữ theo contract thay thế hiện có; không đổi `type` câu hỏi.
- Phát hành tạo phiên bản mới; lượt giao/lượt làm đã ghim bản cũ vẫn giữ nội dung, đáp án và điểm cũ. Không hứa việc sửa câu hỏi sẽ tự sửa điểm bài học sinh đã làm.

- Mục 5: FE tăng vùng ảnh ở desktop, đưa ô/nhóm đáp án xuống dưới ảnh; giữ tỷ lệ ảnh, cho phép phóng to. API media không thay đổi.
- Mục 6: FE kiểm tra viewport, overflow ngang, chiều cao khi bàn phím mở và font-size input trên trình duyệt điện thoại thực tế. Nếu làm trải nghiệm thêm vào màn hình chính, bổ sung manifest/icon và cấu hình web/PWA phù hợp. Không cache API JWT, dữ liệu báo cáo hoặc đáp án học sinh bằng service worker dùng chung.

### Kiểm thử và triển khai

- Không thêm dependency. **Cần chạy migration `1780000043000-add-monthly-report-snapshots.ts`** để tạo bảng lưu báo cáo trước khi dùng chức năng lưu/chốt; deploy backend rồi FE tích hợp. Không sửa snapshot câu hỏi/đề cũ. Các API live giữ trường kết quả lần đầu, thêm kết quả sau luyện và bỏ trường nhãn mạnh/yếu của bản triển khai trước.
- Unit test kiểm tra snapshot kỹ năng, điểm chính thức/ôn tập, số lần đạt 100%, bỏ redo, dữ liệu trống và stream export đóng/lỗi.
- E2E PostgreSQL kiểm tra report không phụ thuộc trang, thứ hạng và học sinh chưa làm, phạm vi bài giao/giáo trình lớp/giao giáo trình thủ công/đăng ký riêng, chặn truy cập chéo, bộ lọc tháng/môn/học sinh, học sinh nhiều lớp, dữ liệu cũ, bài hủy, dữ liệu tương lai, phân trang và Excel hơn 100 học sinh.
- Chạy test báo cáo mới trên database QA **riêng đã chạy migration**, không trỏ vào database ứng dụng:

```bash
DB_NAME=kata_reports_qa_<số> REPORTS_QA_DB=kata_reports_qa_<số> \
  npm run test:e2e -- --runInBand learning-reports.e2e-spec.ts
```

`REPORTS_QA_DB` phải khớp `DB_NAME`; test chặn tên ngoài mẫu trên và rollback fixture khi kết thúc. Test concurrency export dùng fixture commit riêng để mô phỏng kết nối đồng thời và tự xóa đúng các dòng đã tạo.

Kết quả xác minh sau khi áp dụng các quy tắc đã xác nhận ngày 23/10/2026:

- `npm test -- --runInBand`: 44 suite, **295 test pass**.
- E2E PostgreSQL báo cáo gồm **16 test live** và **8 test lưu/chốt**: trạng thái cập nhật sau tháng giao bài, so sánh sau luyện không cộng trùng câu, bỏ redo/tương lai, 101+ học sinh, quyền truy cập, snapshot bất biến, bản lưu mới và rollback khi lưu lỗi.
- E2E toàn repo trên QA: **7 suite, 91 test pass**, gồm 2 ca export khi có chỉnh sửa đồng thời (tái hiện lỗi ở cách cũ và xác minh bản sửa). Ba suite opt-in được skip theo điều kiện môi trường.
- Các suite opt-in câu hỏi tổng hợp/media đã được chạy ở vòng triển khai trước: 27 + 6 test pass. Suite performance/concurrency yêu cầu database synthetic riêng (`kata_perf_qa`) chưa chạy ở vòng này.
- `npm run build`, `npm run build:production`, ESLint toàn repo và `git diff --check` pass.
- `tools:check-memory`: memory backend/learning cập nhật; các module cũ khác vẫn thiếu MEMORY.md từ trước. Lệnh TypeScript tổng quát `tsc --noEmit` còn lỗi type ở spec cũ; hai lệnh build chính thức loại spec và đã pass.
- Migration mới phải chạy khi triển khai: `npm run migration:run` với đúng môi trường mục tiêu. Revert migration43 sẽ xóa bảng cùng các báo cáo đã lưu; không dùng revert để thay thế việc điều chỉnh số liệu, hãy tạo bản lưu mới.

## 2026-10-15

### Bổ sung thông tin version bài thi và thông tin học sinh trong danh sách giao bài thi (Teacher Exam Assignments)

Cập nhật API:

```http
GET /api/v1/learning/teacher/exam-assignments
GET /api/v1/learning/teacher/exam-assignments/:id
```

#### 1. Trả về phiên bản bài thi (`versionNumber`, `examVersion`) trong mảng `exams[]`
* **Vấn đề trước đây:** Bảng `exam_assignment_exams` có lưu `exam_version_id` khi giao bài thi, nhưng hàm `mapAssignment` trong `teacher-exam-assignments.service.ts` trước đó chỉ trả về `examId` và `exam` (thông tin chung của exam), không trả về thông tin `examVersion`. Do đó Frontend không nhận được số phiên bản đã giao (ví dụ v6) và bị rơi vào fallback `v1`.
* **Thay đổi:** Mỗi phần tử trong mảng `exams[]` của assignment hiện trả về thêm `versionNumber` và `examVersion`:

```jsonc
{
  "examId": "<examId>",
  "versionNumber": 6,
  "examVersion": {
    "id": "<examVersionId>",
    "versionNumber": 6,
    "title": "21"
  },
  "exam": {
    "id": "<examId>",
    "code": "7842",
    "title": "21",
    "examType": "exam"
  }
}
```

#### 2. Nạp quan hệ `student.user` khi query với query param `includeStudents=true`
* **Vấn đề trước đây:** Khi client gọi `includeStudents=true`, service chỉ nạp quan hệ `relations: { student: true }`. Vì không nạp lồng quan hệ `user` (`student.user`), các trường như `user.fullName`, `user.code` bị thiếu trong payload trả về, dẫn tới tooltip danh sách học sinh trên FE không hiển thị được tên học sinh.
* **Thay đổi:** Trong `findAll` và `findOne` của `teacher-exam-assignments.service.ts`, khi truy vấn `assignmentStudentRepo`, quan hệ được cập nhật thành:

```ts
relations: {
  student: {
    user: true,
  },
}
```

Nhờ đó, mỗi phần tử trong mảng `students[]` có đầy đủ thông tin:

```jsonc
{
  "id": "<assignmentStudentId>",
  "assignmentId": "<assignmentId>",
  "studentId": "<studentProfileId>",
  "status": "not_started",
  "student": {
    "id": "<studentProfileId>",
    "user": {
      "id": "<userId>",
      "fullName": "Demo Student",
      "code": "student.demo"
    }
  }
}
```

## 2026-10-01

### Xem chi tiết snapshot câu hỏi của một phiên bản exam

API mới:

```http
GET /api/v1/learning/exams/:id/versions/:versionId
```

Chỉ role `admin` và `teacher` được gọi API này vì response có đáp án đúng của snapshot.

API trả metadata của version cùng `questions[]` theo đúng `orderIndex` đã publish. Mỗi câu giữ nguyên snapshot tại thời điểm tạo version, gồm `questionId`, `versionNumber`, `type`, `snapshot`, `correctAnswer` và `feedback`; không lấy nội dung câu hỏi đang được chỉnh sửa ở hiện tại.

`versionId` phải thuộc exam có `id` trên URL. Nếu exam hoặc version không tồn tại, hoặc version thuộc exam khác, Backend trả `404`.

Ví dụ response `data`:

```jsonc
{
  "id": "<versionId>",
  "examId": "<examId>",
  "versionNumber": 2,
  "title": "Grammar test",
  "examType": "exam",
  "timeLimitSeconds": 900,
  "createdAt": "2026-10-01T01:00:00.000Z",
  "questions": [
    {
      "id": "<questionVersionId>",
      "questionId": "<questionId>",
      "versionNumber": 3,
      "type": "multiple_choice",
      "orderIndex": 1,
      "snapshot": { "prompt": "...", "options": [] },
      "correctAnswer": { "selectedOptionIds": ["<optionId>"] },
      "feedback": { "explanation": "..." },
    },
  ],
}
```

### Phân trang các danh sách có thể tăng lớn

Các API sau nhận thêm `page` và `limit`. Mặc định là `page=1`, `limit=20`; `limit` không vượt quá `100`.

- `GET /api/v1/users`
- `GET /api/v1/centers`
- `GET /api/v1/classes`
- `GET /api/v1/specializations`
- `GET /api/v1/homepage/teachers`
- `GET /api/v1/admin/homepage/media`
- `GET /api/v1/learning/exams/:id/versions`
- `GET /api/v1/learning/student/exam-assignments/:assignmentStudentId/attempts`

Ví dụ: `GET /api/v1/users?roleCode=student&page=2&limit=20`.

Response giữ envelope chuẩn. Dữ liệu của trang nằm trong `data`; thông tin phân trang nằm trong `meta`:

```jsonc
{
  "success": true,
  "data": [
    /* tối đa 20 bản ghi */
  ],
  "meta": { "page": 2, "limit": 20, "total": 53, "totalPages": 3 },
}
```

### Giáo viên quản lý trạng thái và xóa nội dung học tập

Role `teacher` hiện có thể thực hiện cùng role `admin` các thao tác sau:

- Xuất bản, chuyển về draft hoặc archive exam: `PATCH /api/v1/learning/exams/:id/status`.
- Xóa mềm exam: `DELETE /api/v1/learning/exams/:id`.
- Xóa mềm câu hỏi: `DELETE /api/v1/learning/questions/:id`.

URL, request body và response của các API không thay đổi. Các role khác không có quyền gọi ba API trên sẽ nhận `403`.

### Giáo viên quản lý học sinh

Role `teacher` hiện có thể tạo, sửa và xóa mềm tài khoản có role `student`:

- `POST /api/v1/users`
- `PATCH /api/v1/users/:id`
- `DELETE /api/v1/users/:id`

Request body và response giữ nguyên contract tạo user hiện có. Giáo viên không thể dùng các API này với tài khoản `admin` hoặc `teacher`; Backend trả `403`.

### Ôn tiếp câu sai sau khi làm lại toàn bộ đề

Sửa luồng ôn tập sau lượt `isRedo: true` cho cả bài giáo viên giao và bài trong chương trình học. Trước đây, nếu học sinh đã đạt 100% ở lượt chính thức, nộp lượt redo còn câu sai rồi yêu cầu ôn tiếp, Backend trả `mastered: true` và không tạo attempt mới. Nay Backend tạo lượt ôn các câu sai/chưa trả lời trong chu kỳ redo đó.

Hai API bắt đầu làm bài giữ nguyên URL và body:

```http
POST /api/v1/learning/student/curriculums/:curriculumId/exams/:examId/attempts
POST /api/v1/learning/student/exam-assignments/:assignmentStudentId/exams/:examId/attempts
```

- **Ôn tiếp câu sai:** gửi `{}` hoặc `{ "restart": false }`. Nếu lượt redo đã nộp còn câu sai/chưa trả lời, API trả attempt mới có `id`, `isRedo: true` và `answers[]` chỉ gồm những câu đó.
- **Làm lại toàn bộ đề:** gửi `{ "restart": true }`. Điều kiện vẫn là đã làm đúng toàn bộ câu hỏi ở các lượt chính thức, tính cộng dồn qua các lượt đã nộp. Điểm chu kỳ redo mới bắt đầu từ 0; có thể bắt đầu chu kỳ mới dù chu kỳ redo trước đã nộp nhưng chưa đạt 100%.
- **Có lượt đang làm:** API tiếp tục trả lượt đó, kể cả gửi `restart: true`.
- `score`, `percentage`, `cumulativeCorrectCount` và `remainingQuestionCount` của lượt ôn tiếp được tính cộng dồn trong **chu kỳ redo hiện tại**, tách biệt với thành tích chính thức. `attemptQuestionCount` là số câu cần làm trong lượt này.
- Với lượt redo đã nộp nhưng chưa đạt 100%, kể cả `examType: "exam"`, response có `mastered: false`, `finished: false`, `taskStatus: "in_progress"` và `requiresRemediation: true`.
- Khi sửa đúng hết câu còn lại và nộp, chu kỳ redo đạt 100%. Gọi tiếp với `restart: false` trả `mastered: true`, không có `id` attempt mới.
- Tất cả lượt ôn tiếp của redo vẫn có `isRedo: true`; không cập nhật tiến độ chính thức, leaderboard, điểm tốt nhất hoặc lượt làm chính thức gần nhất. Không cần migration.

#### Phân biệt `restart`, `isRedo` và `mastered`

- `restart` là **yêu cầu trong body** của API bắt đầu lượt làm bài; bỏ trống tương đương `false`. Đây không phải thuộc tính xác định loại lượt trong response.
- `isRedo` là **thuộc tính của attempt trả về**: `false` cho lượt tính tiến độ chính thức; `true` cho lượt thuộc chu kỳ ôn lại, bao gồm cả lượt sửa câu sai của chu kỳ đó. Vì vậy, gửi `restart: false` vẫn có thể nhận `isRedo: true`.
- `mastered` trong response attempt phản ánh tiến độ của lượt/chu kỳ đang xem. Một lượt redo có thể có `mastered: false` dù thành tích chính thức của đề đã đạt 100%.
- Điều kiện cho phép restart toàn bộ dựa trên **mastery chính thức đã đạt 100%**, không yêu cầu chu kỳ redo vừa nộp phải đạt 100%.

#### Bảng tình huống gọi API bắt đầu lượt làm bài

Áp dụng giống nhau cho assignment và curriculum. Ví dụ đề có 10 câu; các dòng đã nộp giả định không còn attempt `in_progress`.

| Trạng thái trước khi gọi API                              | Body                                        | Kết quả Backend                                                                                       |
| --------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Có attempt `in_progress`, dù chính thức hay redo          | `{}`, `restart: false` hoặc `restart: true` | Trả lại attempt đang làm với cùng `id` và `isRedo`; không tạo lượt mới, không reset đáp án.           |
| Chưa từng làm đề                                          | `{}` hoặc `restart: false`                  | Tạo lượt đầu đủ 10 câu, điểm từ 0, `isRedo: false`.                                                   |
| Chưa từng làm đề                                          | `restart: true`                             | Vẫn tạo lượt đầu đủ 10 câu, điểm từ 0, `isRedo: false`; chưa có mastery chính thức để tạo redo.       |
| Các lượt chính thức đã nộp mới đạt cộng dồn 7/10          | `{}` hoặc `restart: false`                  | Tạo lượt ôn 3 câu chưa đúng, điểm ban đầu 7/10, `isRedo: false`.                                      |
| Các lượt chính thức đã nộp mới đạt cộng dồn 7/10          | `restart: true`                             | Vẫn chỉ ôn 3 câu chưa đúng, điểm ban đầu 7/10, `isRedo: false`.                                       |
| Chính thức đã đạt 10/10, chưa có lượt redo                | `{}` hoặc `restart: false`                  | Trả `mastered: true`, không có `id` attempt mới.                                                      |
| Chính thức đã đạt 10/10, chưa có lượt redo                | `restart: true`                             | Tạo chu kỳ redo mới đủ 10 câu, điểm từ 0, `isRedo: true`.                                             |
| Chính thức đã đạt 10/10, chu kỳ redo vừa nộp mới đạt 7/10 | `{}` hoặc `restart: false`                  | Tạo lượt ôn 3 câu chưa đúng của chu kỳ redo hiện tại, điểm ban đầu 7/10, `isRedo: true`.              |
| Chính thức đã đạt 10/10, chu kỳ redo vừa nộp mới đạt 7/10 | `restart: true`                             | Bắt đầu chu kỳ redo mới đủ 10 câu, điểm từ 0, `isRedo: true`; không tiếp tục sửa 3 câu của chu kỳ cũ. |
| Chu kỳ redo đã đạt 10/10 và đã nộp                        | `{}` hoặc `restart: false`                  | Trả `mastered: true`, không có `id` attempt mới.                                                      |
| Chu kỳ redo đã đạt 10/10 và đã nộp                        | `restart: true`                             | Bắt đầu chu kỳ redo mới đủ 10 câu, điểm từ 0, `isRedo: true`.                                         |

Với loại `exam`, lượt chính thức đã nộp có thể có `finished: true` dù mới đạt 7/10. `finished` không thay thế điều kiện mastery chính thức khi quyết định restart toàn bộ. FE cần phân biệt trạng thái hoàn thành nhiệm vụ và số câu đã làm đúng.

Ví dụ đề 10 câu: lượt redo đầu đúng 9 câu, lượt ôn tiếp chỉ chứa 1 câu nhưng bắt đầu với `score: "9.00"`. Khi làm đúng câu cuối và nộp, kết quả là `score: "10.00"`, `percentage: "100.00"`, `mastered: true`.

Response `data` rút gọn khi tạo lượt ôn 1 câu còn lại:

```jsonc
{
  "id": "redo-remediation-attempt-id",
  "isRedo": true,
  "status": "in_progress",
  "score": "9.00",
  "maxScore": "10.00",
  "percentage": "90.00",
  "totalQuestions": 10,
  "attemptQuestionCount": 1,
  "cumulativeCorrectCount": 9,
  "remainingQuestionCount": 1,
  "mastered": false,
  "finished": false,
  "taskStatus": "in_progress",
  "answers": [{ "questionId": "wrong-question-id", "answer": null }],
}
```

Luồng FE:

1. Nút **Ôn tập lại toàn bộ** gọi API bắt đầu với `{ "restart": true }`; chỉ cho phép thao tác này khi mastery chính thức đã đạt 100%. Không dùng riêng `mastered` của lượt redo đang xem để xác định điều kiện này.
2. Sau khi nộp, nếu `requiresRemediation: true`, nút **Làm lại câu sai** gọi cùng API với `{}` hoặc `{ "restart": false }`, mở attempt bằng `data.id` và dùng `data.answers[]`.
3. Không tự động gọi lại `restart: true` khi nhận `mastered: true` mà không có `id`; trường hợp đó không có lượt mới để mở.

Kiểm tra sau sửa: **73/73 unit test của module learning pass** (11 test suites), gồm chu kỳ redo nhiều lượt và restart chu kỳ mới cho cả assignment và curriculum. Lint các file thay đổi và TypeScript theo cấu hình build đều pass; chưa kiểm thử API trên database thực.

---

## 2026-09-20

### 1. Đề xuất Public API: Danh sách cơ sở Kata Edu cho Khách vãng lai & Trang chủ (Footer)

- **Vấn đề phát hiện trên Frontend:**
  - Khách vãng lai chưa đăng nhập hoặc người dùng sau khi bấm Đăng xuất truy cập Trang chủ (`/home`) và Footer đều cần xem danh sách cơ sở Kata Edu (tên cơ sở, địa chỉ, hotline, email).
  - Hiện tại endpoint `GET /api/v1/centers` đang được bảo vệ bởi `PermissionsGuard` (yêu cầu quyền `centers.read`), khiến khách vãng lai hoặc người chưa login gặp lỗi **401 Unauthorized** trên Network/Console trình duyệt.
- **Đề xuất Backend triển khai (1 trong 2 phương án):**
  - **Phương án 1 (Khuyên dùng - Chuẩn RESTful):**
    - Mở endpoint public riêng: `GET /api/v1/centers/public` (hoặc `GET /api/v1/homepage/centers`).
    - Gắn decorator `@Public()` (không yêu cầu Bearer token).
    - Chỉ trả về danh sách các cơ sở đang hoạt động (`isActive = true`), sắp xếp theo `orderIndex` hoặc ngày tạo.
    - Envelope trả về:
      ```jsonc
      {
        "success": true,
        "data": [
          {
            "id": "center-uuid",
            "name": "Kata Academy - Cơ sở Bắc Giang",
            "code": "BG-01",
            "address": "123 Đình Cả, Quảng Minh, Việt Yên, Bắc Giang",
            "phone": "0123 456 789",
            "email": "contact@kataedu.vn",
            "isActive": true
          }
        ]
      }
      ```
  - **Phương án 2 (Mở rộng endpoint hiện tại):**
    - Cho phép endpoint `GET /api/v1/centers` hoạt động ở chế độ Public hoặc Optional Auth (nếu không có Bearer token thì tự động lọc trả về các cơ sở `isActive = true`).
- **Trạng thái Frontend đã sẵn sàng:**
  - Đã bổ sung method `academicService.centers.publicList()` tại `src/services/academicService.ts`.
  - Service này tự động bắt tay với `GET /api/v1/centers/public` hoặc `GET /api/v1/homepage/centers`, đồng thời có cơ chế fallback thông minh không để phát sinh lỗi 401 khi khách vãng lai duyệt website.

### 2. API Random câu hỏi theo Môn học (`specializationId`) của đề thi [BACKEND ĐÃ TRIỂN KHAI & FE ĐÃ ĐỒNG BỘ CONTRACT]

- **Hiện trạng Backend:**
  - Backend đã chọn và triển khai thành công **Phương án 1**: Bổ sung endpoint `POST /api/v1/learning/exams/:id/random-questions`.
  - Backend tự động truy vấn bài thi theo `examId` để lấy `exam.specializationId`, từ đó bắt buộc lọc tất cả câu hỏi random theo đúng môn học của đề thi.
  - DTO `RandomCriterionDto` của Backend chỉ cho phép các trường: `count`, `levelId`, `type`, `topicId`, `skillId`, `tagId` (áp dụng strict whitelist). Do đó, `specializationId` không được gửi trong body `criteria` để tránh lỗi ValidationPipe `forbidNonWhitelisted` (`criteria.0.specializationId không được phép xuất hiện`).
- **Đồng bộ phía Frontend:**
  - `ManageQuestionsModal.tsx`: Đã bỏ gửi `specializationId` trong mảng `criteria` (vì Backend tự động suy luận từ `examId` trên URL).
  - `learningCmsService.ts`: Tự động sanitize payload để chỉ gửi các trường hợp lệ được Backend whitelist, đồng thời ưu tiên gọi `POST /api/v1/learning/exams/:examId/random-questions`.
  - Kết quả: Tạo câu hỏi ngẫu nhiên và gắn vào đề thi (Bulk Attach) hoạt động trơn tru 100%, câu hỏi random ra luôn đúng môn học của bài thi.

### 3. Chuẩn hóa logic Hoàn thành 100% (Mastery Learning): Phân biệt giữa `finished` và `mastered` cho Đề kiểm tra (`exam`)

- **Bản chất nghiệp vụ:**
  - Với đề kiểm tra (`exam`), sau khi học sinh nộp bài Lần 1 (lượt thi tính giờ), Backend đánh dấu `status = "finished"` để ghi nhận chốt điểm số lượt đầu (`firstAttemptResult`).
  - Tuy nhiên, theo triết lý **Mastery Learning**, bài thi **CHỈ ĐƯỢC TÍNH LÀ HOÀN THÀNH 100% KHI `mastered = true`** (tức làm đúng tất cả các câu trong đề qua lượt đầu hoặc qua các lượt rèn luyện sửa câu sai).
  - Nếu học sinh mới chỉ làm đúng một phần (ví dụ 3/4 câu = 75%), dù lượt thi đầu tiên đã `finished`, đề vẫn ở trạng thái **"Cần làm lại câu sai (75%)"**, nút bấm là **"Làm lại câu sai"** để học sinh tiếp tục rèn luyện cho đạt 100%.
- **Đề xuất bổ sung phía Backend:**
  - Trong method `buildAssignmentExamProgress` (`GET /api/v1/learning/assignments/:id`), đề xuất Backend trả về thêm thuộc tính `mastered: boolean` (`mastered: bestPercentage >= 100` hoặc `mastered: cumulativeCorrectCount >= totalQuestions`) tương tự như endpoint `GET /api/v1/learning/attempts/:id` để đồng bộ contract dữ liệu.
- **Frontend đã chuẩn hóa:**
  - `studentExamUtils.ts` và `StudentMyExams.tsx`: Đã bỏ điều kiện `status === "finished"` khỏi `isCompleted`. Bài thi chỉ được tính `isCompleted = true` khi `mastered === true` hoặc `bestPercentage >= 100`.
  - Tách riêng 2 cột "Tiến độ" và "Trạng thái" trên bảng bài thi: Cột "Tiến độ" hiển thị rõ thanh progress và % điểm đạt được (ví dụ 75%, 88%); cột "Trạng thái" hiển thị nhãn trạng thái thuần túy ("Đã hoàn thành", "Cần làm lại", "Cần làm lại câu sai") để tránh gây hiểu lầm.

### 4. Đề xuất Backend: Logic chốt điểm Lần đầu (`attemptNumber = 1`) cho Đề kiểm tra (`exam`) trong Bảng xếp hạng (Leaderboard / Ranking)

- **Vấn đề phát hiện:**
  - Theo quy chuẩn nghiệp vụ, Đề kiểm tra (`exam`) chỉ ghi nhận điểm số của **Lượt 1 (`attemptNumber = 1`)** làm điểm thi chính thức để xếp loại và vào sổ điểm. Các lượt làm lại câu sai sau đó chỉ mang tính rèn luyện kiến thức (Mastery Learning), không được dùng điểm lượt sau để thay thế điểm thi chính thức.
  - Tuy nhiên, trong file `src/modules/learning/utils/leaderboard-query.util.ts` của Backend, câu query tính điểm ranking hiện tại đang dùng:
    ```sql
    WITH per_exam AS (
      SELECT a.student_id, a.exam_id,
             MAX(a.score) AS best_score,
             MAX(a.percentage) AS best_pct,
             MAX(a.submitted_at) AS last_at
      FROM exam_attempts a
      ...
      WHERE a.status = 'submitted' ...
      GROUP BY a.student_id, a.exam_id
    )
    ```
  - Việc dùng `MAX(a.score)` và `MAX(a.percentage)` chung cho mọi loại đề khiến cho học sinh làm đề kiểm tra (`exam`) sau khi thi lượt 1 (ví dụ 60%), nếu làm tiếp lượt ôn tập/sửa câu sai lượt 2 (được 90%) thì điểm đưa vào Bảng xếp hạng (Leaderboard) lại bị tăng lên theo Lượt 2!
- **Đề xuất Backend điều chỉnh query Leaderboard:**
  - Đối với Đề ôn tập (`practice`): Tiếp tục lấy `MAX(score)` và `MAX(percentage)`.
  - Đối với Đề kiểm tra (`exam`): Chỉ lấy điểm số và độ chính xác của **Lượt đầu tiên (`attempt_number = 1`)**.
  - Ví dụ gợi ý điều chỉnh câu query SQL:
    ```sql
    WITH per_exam AS (
      SELECT a.student_id, a.exam_id,
             CASE
               WHEN MAX(CASE WHEN e.exam_type = 'exam' THEN 1 ELSE 0 END) = 1 THEN
                 COALESCE(MAX(a.score) FILTER (WHERE a.attempt_number = 1), 0)
               ELSE MAX(a.score)
             END AS best_score,
             CASE
               WHEN MAX(CASE WHEN e.exam_type = 'exam' THEN 1 ELSE 0 END) = 1 THEN
                 COALESCE(MAX(a.percentage) FILTER (WHERE a.attempt_number = 1), 0)
               ELSE MAX(a.percentage)
             END AS best_pct,
             MAX(a.submitted_at) AS last_at
      ...
    ```

### 5. Backend Fix: Endpoint Thống kê Giáo viên `GET /api/v1/learning/teacher/exam-assignments/:id/analytics` - Trạng thái học sinh bị gán cứng thành `submitted` thay vì `finished` khi đã đạt 100%

- **Vị trí code Backend:** `src/modules/learning/services/teacher-exam-assignments.service.ts` trong method `analytics()`:
  ```ts
  // Code hiện tại của Backend:
  const status = latestSubmittedAttempt
    ? 'submitted'
    : studentAttempts.some(
          (attempt) => attempt.status === ExamAttemptStatus.IN_PROGRESS,
        )
      ? 'in_progress'
      : assignmentStudent.status;
  ```
- **Vấn đề:**
  - Backend đang quy định: hễ có `latestSubmittedAttempt` (bất kể học sinh làm đúng bao nhiêu %) thì đều gán `status = 'submitted'` ("Cần làm lại")!
  - Khi học sinh đã đạt 100% (ví dụ Lượt 3 đạt 3/3 = 100%, `percentages.some(pct => pct >= 100)` hoặc `mastered === true`), hệ thống Backend vẫn trả về `status = "submitted"`, khiến trên giao diện Thống kê Giáo viên:
    - Bảng báo học sinh là **"Cần làm lại"** (thay vì "Đã hoàn thành")
    - Bộ lọc / thẻ KPI phía trên hiển thị **"Đã hoàn thành 100% (0)"**, **"Cần làm lại / Đang làm (2)"** dù học sinh đã làm đúng 100% câu hỏi!
- **Đề xuất Backend sửa:**
  ```ts
  const isMastered =
    assignmentStudent.status === ExamAssignmentStudentStatus.FINISHED ||
    percentages.some((pct) => pct >= 100) ||
    submittedStudentAttempts.some((a) => (a as any).mastered === true);

  const status = isMastered
    ? ExamAssignmentStudentStatus.FINISHED
    : latestSubmittedAttempt
      ? 'submitted'
      : studentAttempts.some(
            (attempt) => attempt.status === ExamAttemptStatus.IN_PROGRESS,
          )
        ? 'in_progress'
        : assignmentStudent.status;
  ```
- **Frontend đã xử lý:**
  - Tại `ExamAnalyticsModal.tsx`, Frontend đã chủ động kiểm tra `isMastered = bestPercentage >= 100 || s.mastered || submittedAttempts.some(...)` để chuẩn hóa trạng thái thành `finished` ("Đã hoàn thành") ngay trên UI, đồng thời hiển thị điểm số nguyên gọn gàng.

---

## 2026-09-18

### 1. API: `GET /api/v1/learning/curriculums/popular` [ĐÃ KHẮC PHỤC XONG]

- **Endpoint:** `GET /api/v1/learning/curriculums/popular?limit=5`
- **Quyền:** `@Public()` (Khách vãng lai và học sinh không cần đăng nhập).
- **Hiện trạng Backend:** Backend đã bổ sung mệnh đề `GROUP BY curriculum.created_at` trong truy vấn TypeORM (commit `f2e3e5c`), khắc phục hoàn toàn lỗi 500 DATABASE_QUERY_ERROR và đã gắn decorator `@Public()`.
- **Áp dụng Frontend:**
  - `CourseHighlights.tsx` gọi `learningCmsService.curriculums.popular(5)`.
  - Tối ưu tải trang: Trực tiếp sử dụng `examsCount` và `assignedStudentsCount` do Backend trả về, loại bỏ các request chi tiết phụ không cần thiết.

---

### 2. Tích hợp API Public: Đội ngũ Giáo viên hiển thị Trang chủ [ĐÃ TRIỂN KHAI HOÀN TẤT]

- **Endpoint mới:** `GET /api/v1/homepage/teachers`
- **Quyền:** `@Public()` (Không yêu cầu Bearer token).
- **Dữ liệu trả về:** Danh sách giáo viên active đã được chuẩn hóa thông tin hiển thị (họ tên, ảnh đại diện, mô tả, số năm kinh nghiệm, môn học chuyên môn, cơ sở giảng dạy).
- **Áp dụng Frontend:**
  - Thêm kiểu `HomepageTeacher` vào `src/types/homepage.ts`.
  - Bổ sung method `homepageService.getTeachers()` vào `src/services/homepageService.ts`.
  - Cập nhật `HomeTeachers.tsx` gọi trực tiếp API public này (kèm cơ chế fallback), loại bỏ hoàn toàn lỗi 401 Unauthorized / 403 Forbidden khi khách hoặc học sinh truy cập trang chủ.

---

## 2026-09-17

### 1. Fix phân quyền Homepage Admin (Lỗi 403 Forbidden: Vai trò không đủ quyền)

- **Nguyên nhân**: `HomepageAdminController` (`src/modules/homepage/homepage.controller.ts`) trước đây dùng decorator `@Roles('ADMIN')` (chữ HOA), trong khi bảng `roles` và user token trong hệ thống lưu mã role là `'admin'` (chữ thường). `PermissionsGuard` kiểm tra phân biệt hoa thường nên tài khoản Admin bị từ chối truy cập (403).
- **Khắc phục**:
  - `homepage.controller.ts`: Đổi decorator thành `@Roles('admin', 'ADMIN')`.
  - `permissions.guard.ts`: Chuẩn hóa so sánh `roleCode` không phân biệt hoa thường (`some(r => r.toLowerCase() === user.roleCode?.toLowerCase())`).
- **Endpoint ảnh hưởng**: `GET /api/v1/admin/homepage`, `GET /api/v1/admin/homepage/media` và các API quản trị homepage.

### 2. Thêm Public API lấy Top giáo trình phân công nhiều nhất cho học sinh

- **Endpoint mới**: `GET /api/v1/learning/curriculums/popular?limit=5`
- **Quyền hạn**: `@Public()` (Truy cập công khai không bắt buộc token, dùng cho Homepage/Trang chủ).
- **Query Params**:
  - `limit` (number, tùy chọn, mặc định 5): Số lượng giáo trình cần lấy.
- **Logic sắp xếp**:
  - Đếm số lượng học sinh được phân công (`COUNT(DISTINCT assignmentStudent.id)` từ `curriculum_assignment_students`).
  - Lọc các giáo trình có `status = 'published'` và `is_active = true`.
  - Sắp xếp giảm dần theo số học sinh được gán (`assigned_students_count DESC`) và ngày tạo (`createdAt DESC`).
- **Dữ liệu trả về**: Mảng các giáo trình đầy đủ thông tin kèm:
  - `assignedStudentsCount`: Số lượng học sinh đã được phân công giáo trình này.
  - `examsCount`: Số lượng đề thi trong giáo trình.
  - `level`, `specialization`, `exams`, `image`, v.v.
- **Áp dụng Frontend**: Phần "Khóa Luyện Thi Nổi Bật" trên trang chủ gọi API này để hiển thị các khóa học / giáo trình thực tế có nhiều học viên theo học nhất thay vì dùng mockData tĩnh.

---

## 2026-09-16

### Curriculum có một ảnh bìa

**Migration cần chạy:**

```bash
npm run migration:run
```

Migration `1780000031000-add-curriculum-image` thêm cột `curriculums.image`.

`POST /api/v1/learning/curriculums` và `PATCH /api/v1/learning/curriculums/:id` nhận thêm field tùy chọn `image` (string URL). Mỗi curriculum chỉ có một ảnh bìa.

```jsonc
{
  "specializationId": "specialization-id",
  "code": "CURR_A1",
  "title": "A1 Curriculum",
  "image": "/api/v1/learning/media-assets/files/a1-cover.jpg",
}
```

Ảnh không được upload trực tiếp trong request tạo/cập nhật curriculum. FE upload file ảnh trước qua `POST /api/v1/learning/media-assets/upload` (`multipart/form-data`, field `file`), sau đó lấy URL ảnh từ response và gửi URL đó vào `image`. Field `image` cũng được trả trong response curriculum.

---

## 2026-09-09

### Tách quyền đọc dữ liệu học vụ và người dùng

**Migration cần chạy:** `npm run migration:run` (`1780000028000-add-academic-read-permissions`).

> **Trước:** toàn bộ endpoint `/centers`, `/specializations`, `/classes` cần `classes.manage`; toàn bộ endpoint `/users` cần `users.manage`.
>
> **Sau:** các endpoint `GET` dùng permission đọc riêng; `POST`, `PATCH`, `DELETE` vẫn cần permission quản lý như trước.

| Permission             | Admin | Teacher | Student | Endpoint GET áp dụng                                                               |
| ---------------------- | ----- | ------- | ------- | ---------------------------------------------------------------------------------- |
| `centers.read`         | Có    | Có      | Có      | `GET /centers`, `GET /centers/:id`                                                 |
| `specializations.read` | Có    | Có      | Có      | `GET /specializations`, `GET /specializations/:id`                                 |
| `classes.read`         | Có    | Có      | Không   | `GET /classes`, `GET /classes/:id`                                                 |
| `users.read`           | Có    | Có      | Không   | `GET /users`, `GET /users/:id`, `GET /users/teacher-degree-images/files/:filename` |

- Các mutation `/centers`, `/specializations`, `/classes` tiếp tục cần `classes.manage`.
- Các mutation `/users` và upload ảnh bằng cấp (`POST /users/teacher-degree-images/upload/multiple`) tiếp tục cần `users.manage`.
- Sau khi chạy migration, người dùng cần đăng nhập hoặc refresh token để JWT nhận danh sách permission mới.

### Auth response trả profile theo phân công lớp/môn

**Migration cần chạy:** không có.

> **Trước:** login, refresh và `/auth/me` chỉ trả role/permission cùng thông tin user cơ bản. Teacher không có nguồn dữ liệu scoped để biết các lớp mình phụ trách; FE phải gọi API user/class tổng quát, dẫn đến dropdown giao bài rỗng hoặc dễ hiển thị cả lớp không thuộc teacher.
>
> **Sau:** auth response trả profile teacher/student cùng các quan hệ active cần cho UI. Teacher lấy danh sách lớp giao bài trực tiếp từ `teacher.classes`, kèm center và môn của từng lớp.

#### Endpoint áp dụng và vị trí dữ liệu

```http
POST /api/v1/auth/login
POST /api/v1/auth/refresh
GET /api/v1/auth/me
Authorization: Bearer <accessToken> // GET /auth/me
```

Không đổi request body, endpoint hay permission.

| Endpoint             | Vị trí profile trong envelope `data` | Token pair                                    |
| -------------------- | ------------------------------------ | --------------------------------------------- |
| `POST /auth/login`   | `data.user`                          | Có `data.accessToken`, `data.refreshToken`    |
| `POST /auth/refresh` | `data.user`                          | Có token pair mới; refresh token cũ bị revoke |
| `GET /auth/me`       | trực tiếp ở `data`                   | Không trả token                               |

#### Response teacher — phần FE cần dùng

```jsonc
{
  "success": true,
  "data": {
    "user": {
      "id": "user-id",
      "code": "GV000001",
      "role": {
        "code": "teacher",
        "permissions": [
          "centers.read",
          "specializations.read",
          "classes.read",
          "users.read",
        ],
      },
      "teacher": {
        "id": "teacher-id",
        "classes": [
          {
            "id": "teacher-class-id",
            "teacherId": "teacher-id",
            "classId": "class-id",
            "isActive": true,
            "class": {
              "id": "class-id",
              "name": "English 6",
              "centerId": "center-id",
              "specializationId": "specialization-id",
              "center": {
                "id": "center-id",
                "name": "Kata Center",
                "isActive": true,
              },
              "specialization": {
                "id": "specialization-id",
                "code": "english",
                "name": "Tiếng Anh",
                "isActive": true,
              },
            },
          },
        ],
        "teacherSpecializations": [
          {
            "id": "teacher-specialization-id",
            "teacherId": "teacher-id",
            "specializationId": "specialization-id",
            "isActive": true,
            "specialization": {
              "id": "specialization-id",
              "code": "english",
              "name": "Tiếng Anh",
              "isActive": true,
            },
          },
        ],
      },
    },
    "accessToken": "jwt",
    "refreshToken": "jwt",
  },
}
```

Với `GET /auth/me`, bỏ lớp `user`, `accessToken`, `refreshToken` bên ngoài: object user trong ví dụ là chính `data`.

#### Quy tắc scope và dữ liệu active

- `teacher.classes` chỉ chứa teacher-class membership active mà class, center và specialization đều active.
- `teacher.teacherSpecializations` chỉ chứa teacher-specialization membership và specialization active.
- `student.classes` được trả theo cùng nguyên tắc và mỗi item cũng có `class.center`, `class.specialization`.
- Teacher profile luôn dùng hai mảng `classes` và `teacherSpecializations`; mảng rỗng nghĩa là không có phân công active, không phải lỗi API.
- Không dùng `GET /api/v1/classes` làm danh sách lớp giao bài. API đó không giới hạn theo teacher đăng nhập, nên có thể chứa lớp mà BE sẽ từ chối khi giao bài.

#### Hướng dẫn FE cho modal “Giao Bài Thi Mới”

1. Sau login/refresh, lưu `data.user` vào auth state. Khi reload app, thay bằng kết quả `GET /auth/me`.
2. Lấy dropdown lớp từ `user.teacher?.classes ?? []`; `Select.value` là `item.classId` và label khuyến nghị là `item.class.name + ' (' + item.class.specialization.name + ')'`.
3. Khi teacher chọn lớp, lấy `item.class.specializationId` để chỉ hiển thị các đề cùng môn.
4. Gửi đúng `classId` tới `POST /api/v1/learning/teacher/exam-assignments`; không cho tạo value từ một class ngoài auth profile.
5. Nếu admin đổi phân công teacher trong khi teacher đang đăng nhập, gọi lại `GET /api/v1/auth/me` trước lần giao bài tiếp theo để lấy scope mới.

BE vẫn kiểm tra độc lập, nên FE cần xử lý các lỗi sau nếu scope đã cũ hoặc request bị can thiệp:

| Điều kiện                          | HTTP  | `message`                                  |
| ---------------------------------- | ----- | ------------------------------------------ |
| Teacher không phụ trách lớp        | `403` | `Giáo viên không phụ trách lớp này`        |
| Teacher không phụ trách môn của đề | `403` | `Giáo viên không phụ trách môn học này`    |
| Lớp khác môn với đề                | `400` | `Lớp không thuộc cùng môn học với bài thi` |

#### Acceptance checklist

- Đăng nhập bằng teacher có phân công class và xác nhận `data.user.teacher.classes[].class.specialization` có dữ liệu.
- Reload trang, gọi `/auth/me` và xác nhận dữ liệu/shape teacher không đổi ngoài vị trí `data`.
- Dropdown chỉ hiện class trong `teacher.classes`; chọn từng class chỉ hiển thị đề cùng `specializationId`.
- Giao bài với class trong dropdown và đề cùng môn thành công; không phát sinh `400` khác môn hoặc `403` không phụ trách lớp.
- Gỡ một teacher-class hoặc teacher-specialization rồi gọi lại `/auth/me`: relationship vừa inactive không còn trong profile.

---

## 2026-09-04

### Bổ sung CMS settings cho Homepage

**Migration cần chạy:** `1780000027000-add-homepage-cms.ts`.

Nội dung Homepage được công khai ngay sau khi admin lưu. Không có trạng thái draft/publish.

#### 1. API public lấy toàn bộ dữ liệu Homepage

```http
GET /api/v1/homepage
```

Không cần Bearer token, không có request body. API chỉ trả Slider và Gallery có `isActive=true`, sắp xếp theo `orderIndex` tăng dần.

```jsonc
{
  "success": true,
  "data": {
    "slider": [
      {
        "id": "slide-uuid",
        "mediaId": "media-uuid",
        "media": {
          "id": "media-uuid",
          "url": "/api/v1/homepage/media/files/hero.jpg",
          "mimeType": "image/jpeg",
          "altText": "Banner khai giảng",
        },
        "altText": "Học viên Kata Edu",
        "title": "Khai giảng khóa mới",
        "subtitle": "Đăng ký để được tư vấn",
        "ctaLabel": "Đăng ký ngay",
        "ctaLink": "/dang-ky",
        "orderIndex": 0,
        "isActive": true,
      },
    ],
    "about": {
      "title": "Về Kata Edu",
      "description": "...",
      "mission": "...",
      "vision": "...",
      "stats": [{ "label": "Học viên", "value": "1000+" }],
      "image": {
        "id": "media-uuid",
        "url": "/api/v1/homepage/media/files/about.jpg",
      },
    },
    "facilities": {
      "title": "Cơ sở vật chất & Hoạt động",
      "description": "...",
      "highlights": [{ "title": "Phòng học hiện đại", "description": "..." }],
      "gallery": [
        {
          "id": "gallery-uuid",
          "mediaId": "media-uuid",
          "media": { "url": "/api/v1/homepage/media/files/gallery.jpg" },
          "altText": "Hoạt động ngoại khóa",
          "orderIndex": 0,
          "isActive": true,
        },
      ],
    },
    "footer": {
      "brandName": "Kata Edu",
      "description": "...",
      "socialLinks": [
        { "platform": "Facebook", "url": "https://facebook.com/kataedu" },
      ],
      "phone": "0900000000",
      "email": "contact@kata.edu",
      "copyright": "© Kata Edu",
    },
  },
}
```

#### 2. Quy ước Footer và API Centers

Homepage settings **không lưu/không trả** `centerId`, tên cơ sở, địa chỉ, Google Maps URL hoặc liên hệ riêng từng cơ sở.

- Danh sách cơ sở ở Footer: FE gọi `GET /api/v1/centers`, dùng `data[].name` để hiển thị.
- Số điện thoại/email Footer: lấy lần lượt từ `data.footer.phone` và `data.footer.email` của `GET /api/v1/homepage`; hai giá trị này **dùng chung cho toàn bộ cơ sở**.
- Địa chỉ và map theo từng cơ sở: FE lấy từ API Centers, không lấy từ Homepage settings.

#### 3. API admin cập nhật singleton settings

Tất cả API `/api/v1/admin/homepage/*` yêu cầu Bearer token của user có `roleCode = ADMIN`. User đã đăng nhập nhưng không phải ADMIN nhận `403`; không có token nhận `401`.

```http
PATCH /api/v1/admin/homepage
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```jsonc
{
  "aboutTitle": "Về Kata Edu",
  "aboutDescription": "...",
  "aboutMission": "...",
  "aboutVision": "...",
  "aboutStats": [{ "label": "Giáo viên", "value": "50+" }],
  "aboutMediaId": "media-uuid", // gửi null để bỏ ảnh About
  "facilitiesTitle": "Cơ sở vật chất & Hoạt động",
  "facilitiesDescription": "...",
  "facilitiesHighlights": [
    { "title": "Hoạt động ngoại khóa", "description": "..." },
  ],
  "footerBrandName": "Kata Edu",
  "footerDescription": "...",
  "footerSocialLinks": [
    { "platform": "Facebook", "url": "https://facebook.com/kataedu" },
  ],
  "footerPhone": "0900000000",
  "footerEmail": "contact@kata.edu",
  "footerCopyright": "© Kata Edu",
}
```

Response `200` trả cùng shape `data` của API public nhưng gồm cả Slider/Gallery inactive. Các field trong body đều optional. Nested payload sai (ví dụ social URL không hợp lệ hoặc email không đúng định dạng) trả `400`.

#### 4. Site media

```http
POST /api/v1/admin/homepage/media/upload
Authorization: Bearer <accessToken>
Content-Type: multipart/form-data
```

```txt
file: <file-ảnh>
altText: Banner khai giảng
```

Response `201`:

```jsonc
{
  "success": true,
  "data": {
    "id": "media-uuid",
    "url": "/api/v1/homepage/media/files/hero.jpg",
    "mimeType": "image/jpeg",
    "altText": "Banner khai giảng",
  },
}
```

- Field multipart bắt buộc là `file`; chỉ nhận MIME type `image/*`. File không phải ảnh hoặc thiếu file trả `400`.
- `GET /api/v1/admin/homepage/media` trả danh sách media.
- `DELETE /api/v1/admin/homepage/media/:id` trả `{ "data": { "id": "media-uuid" } }` khi xóa được.
- Media đang được About, Slider hoặc Gallery tham chiếu trả `409` và không bị xóa.

#### 5. Slider và Gallery

Tạo Slider:

```http
POST /api/v1/admin/homepage/slides
```

```jsonc
{
  "mediaId": "media-uuid",
  "altText": "Lớp học Kata Edu",
  "title": "Khai giảng khóa mới",
  "subtitle": "...",
  "ctaLabel": "Xem chi tiết",
  "ctaLink": "/khoa-hoc",
  "orderIndex": 0,
  "isActive": true,
}
```

Response `201` trả Slider vừa tạo. `ctaLink` nhận route nội bộ hoặc URL ngoài. `PATCH /api/v1/admin/homepage/slides/:id` nhận các field tương tự; `DELETE` trả `{ "data": { "id": "slide-uuid" } }`.

Tạo Gallery:

```http
POST /api/v1/admin/homepage/gallery
```

```json
{
  "mediaId": "media-uuid",
  "altText": "Hoạt động ngoại khóa",
  "orderIndex": 0,
  "isActive": true
}
```

Response `201` trả Gallery vừa tạo. `PATCH /api/v1/admin/homepage/gallery/:id` và `DELETE /api/v1/admin/homepage/gallery/:id` hoạt động tương ứng.

Sắp xếp Slider hoặc Gallery:

```http
PATCH /api/v1/admin/homepage/slides/reorder
PATCH /api/v1/admin/homepage/gallery/reorder
```

```json
{
  "items": [
    { "id": "item-uuid-1", "orderIndex": 0 },
    { "id": "item-uuid-2", "orderIndex": 1 }
  ]
}
```

Response `200` trả toàn bộ settings admin sau khi sắp xếp. ID trùng, ID không tồn tại hoặc `orderIndex` không hợp lệ bị reject.

Giới hạn nghiệp vụ:

- Tối đa **8 Slider active** và **4 Gallery active**; tạo/kích hoạt vượt giới hạn trả `409`.
- About có đúng một trường `aboutMediaId`, nên tối đa một ảnh.
- Có thể lưu Slider/Gallery inactive; chúng không xuất hiện ở API public.

### Sửa lọc trạng thái tài khoản người dùng

**Migration cần chạy:** không có.

```http
GET /api/v1/users
```

- Không truyền `isActive` sẽ chỉ trả user đang active.
- Gửi `?isActive=true` để chỉ lấy user active; gửi `?isActive=false` để chỉ lấy user inactive.
- Backend parse chính xác chuỗi query `true` và `false`; giá trị khác trả `400` do không phải boolean hợp lệ.

---

## 2026-08-27

### Bổ sung lọc theo tag khi random câu hỏi cho exam

**Migration cần chạy:** không có.

```http
POST /api/v1/learning/exams/random-questions
```

API này chỉ preview danh sách câu hỏi, **không ghi dữ liệu vào exam**. Mỗi phần tử trong `criteria` chọn ngẫu nhiên `count` câu hỏi khớp tất cả bộ lọc được truyền:

```jsonc
{
  "criteria": [
    {
      "count": 5,
      "levelId": "...",
      "type": "multiple_choice",
      "topicId": "...",
      "skillId": "...",
      "tagId": "...",
    },
  ],
}
```

- `levelId`, `type`, `topicId`, `skillId` và `tagId` đều optional; `tagId` là bộ lọc được bổ sung trong đợt này.
- Chỉ chọn câu hỏi đang active và có trạng thái `published`.
- Một câu hỏi không xuất hiện lại ở nhóm sau; kết quả giữ thứ tự nhóm và có `orderIndex` liên tục từ `0`.
- `tagId` không tồn tại trả `404`; nhóm không đủ số câu phù hợp trả `409`.
- Response trả `data.items` để FE truyền thẳng sang API bulk attach và `data.groups[].questions` để preview đầy đủ nội dung câu hỏi.

```http
POST /api/v1/learning/exams/:id/questions/bulk
```

```jsonc
{
  "items": [{ "questionId": "...", "orderIndex": 0 }],
}
```

---

## 2026-08-06

### Tách đề ôn tập và đề thi, bắt buộc làm đúng 100%

**Migration cần chạy:** `1780000026000-add-exam-type.ts`.

- Exam có `examType = practice | exam`; dữ liệu cũ được backfill `practice`, cần phân loại lại các đề thi cũ trước khi sử dụng.
- `practice`: làm tuần tự, nộp từng câu, nhận đúng/sai và lời giải ngay, không sửa được câu đã nộp.
- Lượt đầu của `exam`: được nhảy câu/bỏ qua/sửa đáp án qua `PUT /learning/student/attempts/:attemptId/answers/:questionId`; không lộ review trước khi nộp.
- Lượt đầu của `exam` tự kết thúc khi hết `timeLimitSeconds`; backend cưỡng chế deadline và có scheduler đóng attempt hết hạn.
- Sau lượt đầu, cả hai loại chỉ tạo lại câu sai/chưa làm. Retry làm tuần tự, chấm ngay và không bị `maxAttempts` chặn.
- Exam/assignment/curriculum chỉ `finished` khi mọi câu bắt buộc đạt 100%.
- Response attempt thêm `examType`, `attemptPhase`, `expiresAt`, `firstAttemptResult`, `remainingQuestionCount`, `mastered`, `requiresRemediation`, `taskStatus`.
- Điểm báo cáo chính thức lấy từ attempt số 1; teacher analytics không dùng điểm cộng dồn của retry làm điểm thi.

---

## 2026-07-18

### Siết invariant môn học và phạm vi giao bài của giáo viên

**Migration cần chạy:** không có. Đợt này chỉ thay đổi validation, quyền truy cập và cơ chế soft-revoke; request/response DTO không đổi.

> **Trước:** teacher có thể được gắn class nhưng thiếu specialization của class; `studentIds` không có `classId` có thể chứa học viên ngoài phạm vi teacher; standing curriculum có thể lệch môn với class; enrollment sinh từ class có thể còn active sau khi quan hệ cấp quyền bị thu hồi.
> **Sau:** BE kiểm tra trạng thái cuối của teacher, giới hạn mọi recipient theo class teacher quản lý, bắt buộc class ↔ curriculum cùng môn và revalidate quyền class-derived ở mọi luồng student.

#### 1) Tạo/cập nhật teacher — class phải được phủ bởi specialization

Áp dụng cho:

```http
POST /api/v1/users
PATCH /api/v1/users/:id
```

- Mọi active class trong `teacherProfile.classIds` phải có `specializationId` nằm trong `teacherProfile.specializationIds` của teacher.
- Teacher vẫn được có thêm specialization chưa gắn class.
- Khi `PATCH` chỉ gửi `classIds` hoặc chỉ gửi `specializationIds`, BE ghép với danh sách hiện tại rồi kiểm tra **trạng thái cuối**; không thể lách invariant bằng partial update.
- Vi phạm trả `400`:

```jsonc
{
  "success": false,
  "statusCode": 400,
  "message": "Chuyên môn của mọi lớp giáo viên phụ trách phải nằm trong danh sách chuyên môn của giáo viên",
  "path": "…",
  "requestId": "…",
  "timestamp": "…",
}
```

#### 2) Giao exam/curriculum — `studentIds` luôn nằm trong phạm vi teacher

Áp dụng cho:

```http
POST /api/v1/learning/teacher/exam-assignments
POST /api/v1/learning/teacher/curriculum-assignments
```

| Input recipient                  | Quy tắc mới                                                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Chỉ có `classId`                 | Giao cho toàn bộ học viên đang active trong class; teacher phải đang quản lý class.                                      |
| Có `classId` và `studentIds`     | Mọi student phải đang thuộc chính class đó.                                                                              |
| Chỉ có `studentIds`, không class | Mỗi student phải thuộc ít nhất một active class mà teacher đang quản lý; chỉ cần một student sai là hủy toàn bộ request. |

Các lỗi recipient chính:

| Điều kiện                                                         | HTTP  | `message`                                                        |
| ----------------------------------------------------------------- | ----- | ---------------------------------------------------------------- |
| Class không có học viên active khi giao cả lớp                    | `409` | `Lớp chưa có học viên đang hoạt động để giao bài`                |
| Có `classId` nhưng một hoặc nhiều student không thuộc class       | `404` | `Một hoặc nhiều học viên không thuộc lớp đang hoạt động`         |
| Không có `classId` và student nằm ngoài các class teacher quản lý | `404` | `Một hoặc nhiều học viên không thuộc lớp giáo viên đang quản lý` |

Lưu ý:

- Curriculum giao trực tiếp **không cần** là standing curriculum của class. Teacher vẫn có thể giao một curriculum ngoài cho học viên tự học thêm, miễn teacher phụ trách môn của curriculum và học viên nằm trong phạm vi class teacher quản lý.
- Nếu gửi `classId`, exam/curriculum phải cùng specialization với class như trước.
- Không thay đổi shape response của assignment.

#### 3) Standing curriculum của class — cùng môn và thu hồi quyền đúng nguồn

Áp dụng cho:

```http
POST /api/v1/learning/teacher/class-curriculums
DELETE /api/v1/learning/teacher/class-curriculums/:id
DELETE /api/v1/classes/:id
PATCH /api/v1/users/:studentUserId
```

Khi tạo standing curriculum:

- Class và curriculum bắt buộc cùng `specializationId`; lệch môn trả `400 "Lớp không thuộc cùng môn học với chương trình"`.
- Teacher thường phải đang quản lý class và có active specialization tương ứng; thiếu specialization trả `403 "Giáo viên không phụ trách môn học của chương trình"`.
- User có `learning.manage` vẫn có thể quản lý mọi class, nhưng không được gắn curriculum lệch môn.

Quyền class-derived của học viên bị soft-revoke khi xảy ra một trong các trường hợp:

- Xóa standing link class ↔ curriculum.
- Học viên bị gỡ khỏi class qua `studentProfile.classIds`.
- Class bị vô hiệu hóa.
- Class hoặc standing link không còn active khi student truy cập.

Ảnh hưởng tới FE:

- `GET /api/v1/learning/student/curriculums` không còn trả enrollment class-derived đã mất quyền.
- Detail/start attempt cũng revalidate quyền, không chỉ tin vào enrollment cũ.
- Assignment trực tiếp từ teacher và lịch sử attempt **không bị xóa hoặc thu hồi** bởi các thao tác trên.
- Nếu học viên còn một class active khác có cùng standing curriculum, chương trình vẫn truy cập được qua class hợp lệ đó.

#### 4) Không thể vô hiệu hóa specialization còn dữ liệu active tham chiếu

```http
DELETE /api/v1/specializations/:id
```

BE trả `409 "Không thể vô hiệu hóa chuyên môn đang được dữ liệu active tham chiếu"` nếu specialization còn được tham chiếu bởi class, teacher specialization, level, skill, topic, reading passage, question, exam hoặc curriculum đang active.

Khi reactivate class/level/skill/topic, specialization cha cũng phải active; nếu không, BE trả `404 "Không tìm thấy môn học"`.

---

## 2026-07-16

### Bảng xếp hạng (Leaderboard / Ranking)

**Migration cần chạy:** `npm run migration:run` (`1780000025000-add-leaderboard-indexes` — chỉ thêm chỉ mục, không đổi dữ liệu).

> **Trước:** hệ thống chưa có bảng xếp hạng.
> **Sau:** thêm 1 endpoint `GET /learning/leaderboard` tính xếp hạng học viên theo **5 phạm vi** × **3 tiêu chí** × **3 khung thời gian**, kèm **hạng của chính người xem**. Tính trực tiếp từ `exam_attempts` (không có bảng mới, không thay đổi contract cũ).

#### Endpoint

```http
GET /api/v1/learning/leaderboard
```

- **Quyền:** chỉ cần **đăng nhập** (gửi `Authorization: Bearer <accessToken>`). Không cần permission đặc biệt. Quyền xem được kiểm theo phạm vi trong service (xem bảng lỗi).
- Mỗi lần gọi trả **một bảng** (chọn bằng `metric`). Muốn hiển thị 2–3 bảng cạnh nhau thì FE gọi song song nhiều lần (mỗi lần một `metric`), phân trang độc lập.

#### Tham số query

| Tham số            | Bắt buộc                                 | Giá trị                                                         | Ý nghĩa                                                        |
| ------------------ | ---------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------- |
| `scope`            | ✅                                       | `class` \| `assignment` \| `curriculum` \| `center` \| `global` | Phạm vi so kè                                                  |
| `scopeId`          | ✅ trừ khi `scope=global`                | UUID                                                            | classId / assignmentId / curriculumId / centerId tương ứng     |
| `specializationId` | ✅ khi `scope` là `center` hoặc `global` | UUID                                                            | Môn học (Specialization) cần lọc                               |
| `metric`           | ❌ (mặc định `mastery`)                  | `mastery` \| `accuracy` \| `progress`                           | Tiêu chí xếp hạng                                              |
| `period`           | ❌ (mặc định `all_time`)                 | `all_time` \| `month` \| `week`                                 | Khung thời gian. **`metric=progress` bắt buộc `month`/`week`** |
| `source`           | ❌ (mặc định `all`)                      | `all` \| `assigned` \| `self_study`                             | Lọc nguồn attempt                                              |
| `page`             | ❌ (mặc định 1)                          | số ≥ 1                                                          | Trang                                                          |
| `limit`            | ❌ (mặc định 20, tối đa 100)             | 1–100                                                           | Số dòng/trang                                                  |

**3 tiêu chí (`metric`):**

- `mastery` — **Cao thủ**: `masteryTotal` = tổng số câu _distinct_ đã làm đúng (`SUM(best_score)`) trong phạm vi + môn.
- `accuracy` — **Chính xác nhất**: `avgAccuracy` = trung bình `best_percentage` các bài đã làm. Có **cổng tối thiểu** số bài: `center`/`global` cần **≥ 3 bài** mới lên bảng; `class`/`assignment`/`curriculum` cần ≥ 1. Xem `data.minExamsRequired`.
- `progress` — **Tiến bộ nhất**: `progressGained` = số câu master **tăng thêm** trong kỳ (`period`). Luôn ≥ 0.

**Ngữ nghĩa `source`:** `assigned` = attempt của Exam Assignment (`teacher_assigned`); `self_study` = attempt luyện tập theo Curriculum. Mặc định `all` gộp cả hai.

**Khung thời gian:** `month` = từ đầu tháng hiện tại; `week` = 7 ngày gần nhất — tính theo múi giờ **Asia/Ho_Chi_Minh**.

#### Ví dụ request

```http
GET /api/v1/learning/leaderboard?scope=class&scopeId=018f7f76-0000-7000-8000-000000001102&metric=mastery
GET /api/v1/learning/leaderboard?scope=center&scopeId=<centerId>&specializationId=<specId>&metric=accuracy
GET /api/v1/learning/leaderboard?scope=global&specializationId=<specId>&metric=progress&period=week
```

#### Response `data` (ví dụ thật, `scope=class`, `metric=mastery`)

```jsonc
{
  "success": true,
  "data": {
    "scope": "class",
    "scopeId": "018f7f76-0000-7000-8000-000000001102",
    "specializationId": "018f7f76-0000-7000-8000-000000001103",
    "metric": "mastery",
    "period": "all_time",
    "source": "all",
    "windowFrom": null, // khác null khi period=month/week
    "windowTo": null,
    "minExamsRequired": 1, // ngưỡng số bài cho bảng accuracy
    "generatedAt": "2026-07-16T01:44:57.631Z",
    "entries": [
      {
        "rank": 1,
        "studentId": "018f7f76-0000-7000-8000-000000001202",
        "student": {
          "id": "018f7f76-0000-7000-8000-000000001202",
          "code": "student.demo",
          "fullName": "Demo Student",
        },
        "masteryTotal": 1, // SUM(best_score)
        "avgAccuracy": 11.11, // AVG(best_percentage)
        "progressGained": null, // chỉ có số khi metric=progress
        "examsCounted": 1,
        "lastSubmittedAt": "2026-07-04T01:14:34.030Z",
        "isMe": true,
      },
      // …
    ],
    "viewer": {
      // hạng của chính người xem; null nếu người xem là GV/admin
      "rank": 1, // null nếu chưa có dữ liệu / chưa đủ điều kiện xếp hạng
      "studentId": "018f7f76-0000-7000-8000-000000001202",
      "student": {
        "id": "…",
        "code": "student.demo",
        "fullName": "Demo Student",
      },
      "masteryTotal": 1,
      "avgAccuracy": 11.11,
      "progressGained": null,
      "examsCounted": 1,
      "lastSubmittedAt": "2026-07-04T01:14:34.030Z",
      "qualified": true, // accuracy: examsCounted ≥ minExamsRequired; progress: progressGained > 0
      "examsNeeded": 0, // accuracy: số bài còn thiếu để đủ điều kiện
    },
  },
  "meta": { "page": 1, "limit": 20, "total": 2, "totalPages": 1 },
  "requestId": "…",
  "timestamp": "…",
}
```

- Khi `metric=progress`: mỗi entry có `progressGained` là số (câu tăng thêm trong kỳ); `masteryTotal`/`avgAccuracy` không dùng.
- `viewer=null` khi người gọi là **giáo viên/admin** (không phải học viên trong phạm vi). Học viên trong phạm vi luôn có `viewer` (kể cả khi chưa lọt bảng — lúc đó `rank=null`).

#### Bảng lỗi (điều kiện → statusCode + message)

| Điều kiện                                                 | statusCode | message (tiếng Việt)                                               |
| --------------------------------------------------------- | ---------- | ------------------------------------------------------------------ |
| `metric=progress` mà `period=all_time`                    | 400        | `Bảng Tiến bộ cần chọn kỳ thống kê (tháng hoặc tuần)`              |
| Thiếu/không hợp lệ `scope`, `scopeId`, `specializationId` | 400        | `Dữ liệu không hợp lệ` (kèm `fieldErrors`)                         |
| HS xem lớp không thuộc                                    | 403        | `Bạn không có quyền xem bảng xếp hạng của lớp này`                 |
| HS xem lượt giao bài không thuộc                          | 403        | `Bạn không thuộc lượt giao bài này`                                |
| HS xem chương trình không thuộc                           | 403        | `Bạn không thuộc chương trình học này`                             |
| HS xem trung tâm không thuộc                              | 403        | `Bạn không thuộc trung tâm này`                                    |
| HS xem môn chưa tham gia                                  | 403        | `Bạn chưa tham gia môn học này`                                    |
| GV xem phạm vi không quản lý                              | 403        | `Không có quyền xem bảng xếp hạng này` (hoặc message theo phạm vi) |
| `scopeId` lớp không tồn tại                               | 404        | `Không tìm thấy lớp đang hoạt động`                                |
| `scopeId` assignment không tồn tại                        | 404        | `Không tìm thấy lượt giao bài`                                     |
| `scopeId` curriculum không tồn tại                        | 404        | `Không tìm thấy chương trình học`                                  |
| `scopeId` center không tồn tại                            | 404        | `Không tìm thấy trung tâm đang hoạt động`                          |
| `specializationId` (global) không tồn tại                 | 404        | `Không tìm thấy môn học đang hoạt động`                            |

#### Lưu ý khi dùng API

- **Ai được xem gì:** HS chỉ xem phạm vi mình thuộc (lớp/lượt giao/chương trình/trung tâm/môn của mình). GV xem phạm vi mình dạy/sở hữu/được phân môn. Admin (`learning.manage`) xem tất cả.
- **Điểm dựa trên đếm câu** (mỗi câu = 1 điểm mastery); chống cày lại nhờ mô hình mastery cộng dồn + lấy `best`.
- **Bảng accuracy ở `center`/`global`** cần ≥ 3 bài mới xuất hiện — HS chưa đủ vẫn thấy `viewer` với `qualified=false` và `examsNeeded` = số bài còn thiếu.
- **`viewer.rank=null`** nghĩa là người xem chưa lọt bảng (chưa có dữ liệu trong kỳ, hoặc chưa đủ điều kiện).
- Endpoint **chỉ đọc**, không đổi state; có thể gọi lại tuỳ ý (không idempotency concern).

#### Endpoint phụ trợ

**1) `GET /learning/leaderboard/scopes`** — trả về **các phạm vi người dùng hiện tại được phép chọn**, để FE đổ thẳng vào bộ chọn (không cần ghép nhiều API). Không tham số. Học viên → lớp/trung tâm/lộ trình/lượt giao/môn của mình; giáo viên → phạm vi mình dạy/sở hữu/được phân môn; admin → tất cả.

```jsonc
GET /api/v1/learning/leaderboard/scopes
{
  "data": {
    "classes":     [{ "id": "…1102", "name": "KATA-DEMO-A1", "specializationId": "…1103", "subjectName": "Demo English", "centerId": "…1101", "centerName": "Kata Demo Center" }],
    "centers":     [{ "id": "…1101", "name": "Kata Demo Center", "subjects": [{ "id": "…1103", "name": "Demo English" }] }],
    "curriculums": [{ "id": "…1701", "title": "Demo A1 Curriculum", "specializationId": "…1103", "subjectName": "Demo English" }],
    "assignments": [{ "id": "019f…", "title": "cumulative-check" }],
    "subjects":    [{ "id": "…1103", "name": "Demo English" }]
  }
}
```

FE dùng: `classes[].id`→`scopeId` (scope=class); `assignments[].id`, `curriculums[].id` tương tự; `centers[].id`+`centers[].subjects[].id`→`scopeId`+`specializationId` (scope=center); `subjects[].id`→`specializationId` (scope=global).

**2) `GET /learning/leaderboard/summary`** — trả về **hạng của chính người xem trên cả 3 bảng** trong 1 lời gọi (cho widget hồ sơ/dashboard, khỏi gọi endpoint chính 3 lần).

| Tham số            | Bắt buộc                 | Ghi chú                                           |
| ------------------ | ------------------------ | ------------------------------------------------- |
| `scope`            | ✅                       | như endpoint chính                                |
| `scopeId`          | ✅ trừ `global`          |                                                   |
| `specializationId` | ✅ khi `center`/`global` |                                                   |
| `period`           | ❌ (mặc định `month`)    | `all_time` \| `month` \| `week` — áp cho cả 3 thẻ |
| `source`           | ❌ (mặc định `all`)      |                                                   |

```jsonc
GET /api/v1/learning/leaderboard/summary?scope=class&scopeId=…1102&period=month
{
  "data": {
    "scope": "class", "scopeId": "…1102", "specializationId": "…1103", "period": "month",
    "generatedAt": "2026-07-16T02:22:13.249Z",
    "mastery":  { "rank": 1, "value": 1,     "examsCounted": 1, "qualified": true, "examsNeeded": 0 },
    "accuracy": { "rank": 1, "value": 11.11, "examsCounted": 1, "qualified": true, "examsNeeded": 0 },
    "progress": { "rank": 1, "value": 1,     "examsCounted": 1, "qualified": true, "examsNeeded": 0 }
  }
}
```

- `value` = `masteryTotal` / `avgAccuracy` / `progressGained` tương ứng.
- **`progress=null`** khi `period=all_time` (bảng Tiến bộ cần kỳ tháng/tuần).
- **Cả 3 thẻ = `null`** khi người xem là giáo viên/admin (không có hạng cá nhân).
- Lỗi quyền/không tồn tại giống endpoint chính (403/404).

#### Gợi ý các bảng xếp hạng nên dựng (FE tham khảo)

FE **không phải tự tính toán gì** — thứ hạng, điểm, tie-break, hạng của người xem đều do BE trả sẵn; FE chỉ hiển thị + truyền tham số. Bộ leaderboard khuyến nghị (ưu tiên theo giá trị thực tế):

**Nhóm PHẢI CÓ (làm trước):**

| #   | Leaderboard                       | Query                                                      | Đặt ở đâu                            | Số chính         |
| --- | --------------------------------- | ---------------------------------------------------------- | ------------------------------------ | ---------------- |
| 1   | Bảng vàng của Lớp                 | `scope=class&scopeId=<lớp>&metric=mastery&period=all_time` | Trang lớp / tab "Xếp hạng"           | `masteryTotal`   |
| 2   | Ngôi sao tiến bộ tháng (cùng lớp) | `scope=class&scopeId=<lớp>&metric=progress&period=month`   | Tab cạnh #1                          | `progressGained` |
| 3   | Bảng điểm Bài kiểm tra            | `scope=assignment&scopeId=<assignment>&metric=mastery`     | Sau khi nộp bài + chi tiết lượt giao | `masteryTotal`   |

- #1 là bảng dùng hằng ngày, công bằng nhất (cùng GV/đề/môn).
- #2 giúp học sinh yếu vẫn có cửa lên top → giữ chân.
- #3 là bảng điểm tức thì sau khi làm bài — engagement cao.

**Nhóm NÊN CÓ (giai đoạn sau):**

| #   | Leaderboard                                  | Query                                                                           | Mục đích                                                     |
| --- | -------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 4   | Vinh danh Trung tâm — Chính xác nhất (tháng) | `scope=center&scopeId=<tt>&specializationId=<môn>&metric=accuracy&period=month` | So kè liên lớp, vinh danh định kỳ; cổng ≥3 bài giữ công bằng |
| 5   | BXH Lộ trình tự học                          | `scope=curriculum&scopeId=<lộ trình>&metric=mastery&period=all_time`            | Đua cho nhóm cùng học tự luyện                               |

**Widget "Hạng của tôi":** đọc thẳng field `viewer` từ lời gọi #1 (không cần bảng đầy đủ) — VD "Bạn đang hạng #3 trong lớp · 64 câu". Đặt ở dashboard học viên.

**Mặc định UX gợi ý:**

- Mở màn "Xếp hạng lớp" → mặc định tab Cao thủ (`metric=mastery`, `all_time`), 2 tab phụ: Chính xác (`metric=accuracy`) và Tiến bộ tháng (`metric=progress&period=month`).
- **Ẩn combo ít ý nghĩa**: Tiến bộ/Chính xác cho một Bài kiểm tra (#3 chỉ nên có Cao thủ).
- Bảng rỗng (chưa ai đủ điều kiện ở #4) → hiện thông điệp + `viewer.examsNeeded`.
- `scope=global` chưa nên ưu tiên khi hệ thống còn ít trung tâm (gần trùng #4, cân nhắc quyền riêng tư).
- Bộ chọn (lớp/trung tâm/môn nào được xem) lấy từ các endpoint sẵn có (`/learning/student/exam-assignments`, `/learning/student/curriculums`, lớp/môn của học viên), rồi truyền `scopeId`/`specializationId` vào leaderboard.

---

## 2026-07-15

Trong ngày có các nhóm thay đổi lớn (đọc theo thứ tự nếu triển khai mới):

- **C)** Version hoá đề (item + exam version) — **thay thế cho A)**, áp dụng cho cả 3 loại phát đề.
- **A)** ~~Snapshot đề bài Exam Assignment tại thời điểm giao~~ — **đã bị C) thay thế** (đọc để hiểu bối cảnh; cơ chế cuối cùng là C).
- **B)** Gắn môn học (Specialization) vào lớp và toàn bộ nội dung.

### C) Version hoá đề — item version + exam version (thay thế A)

**Migration cần chạy:** `npm run migration:run` (`1780000024000-exam-item-versioning`).

> **Trước (A):** chỉ Exam Assignment đóng băng đề khi giao (bảng `exam_assignment_questions`); Curriculum/tự học đóng băng khi start attempt — không đồng nhất.
> **Sau (C):** đề được **version hoá 2 tầng**: `question_version` (nội dung câu, bất biến) + `exam_version` (bố cục đề = danh sách question_version theo thứ tự). Publish exam = **cắt một version**. Mọi nơi phát đề chỉ **pin `exam_version_id`**. Sửa question/exam về sau **không** đụng version đã phát.

#### Khái niệm & vòng đời

- `exam` là bản thảo **sống** (sửa được). Publish (`PATCH /learning/exams/:id/status` với `status=published`) → **cắt version mới**; `exams.current_version_id` trỏ bản mới nhất.
- Sửa exam/câu hỏi trong exam → cờ `exams.has_unpublished_changes=true` (nhắc "cần republish để áp dụng"). **Sửa question trong ngân hàng KHÔNG tự bật cờ** — muốn áp dụng phải republish exam.
- Object `exam` trong mọi response nay có thêm `currentVersionId`, `hasUnpublishedChanges`.

#### Liệt kê version (để FE đổ dropdown chọn version)

```http
GET /api/v1/learning/exams/{id}/versions
```

```jsonc
{
  "success": true,
  "data": [
    {
      "id": "…v2",
      "versionNumber": 2,
      "title": "…",
      "timeLimitSeconds": 1800,
      "questionCount": 9,
      "isCurrent": true,
      "createdAt": "…",
    },
    {
      "id": "…v1",
      "versionNumber": 1,
      "questionCount": 9,
      "isCurrent": false,
      "createdAt": "…",
    },
  ],
}
```

#### Giao bài — chọn version (FE mặc định bản mới nhất)

> **Trước:** body `{"examIds": ["…"]}`.
> **Sau:** body `{"exams": [{ "examId": "…", "examVersionId"?: "…" }]}`. Bỏ trống `examVersionId` = **pin bản published mới nhất**. Truyền version cũ = **rollback / giao đúng bản** (validate version thuộc đúng exam, nếu sai → `404 "Phiên bản bài thi không hợp lệ"`).

```http
POST /api/v1/learning/teacher/exam-assignments
```

```jsonc
// body — giao bản mới nhất
{ "exams": [{ "examId": "…-001601" }], "studentIds": ["…"], "title": "Kiểm tra A1" }
// body — giao đúng version 1
{ "exams": [{ "examId": "…-001601", "examVersionId": "…v1" }], "studentIds": ["…"] }
```

- Response: khối `exams[]` có thêm `examVersionId`.
- Lỗi: exam chưa có version xuất bản (chưa từng publish) → `409 "Một hoặc nhiều bài thi chưa có phiên bản xuất bản, vui lòng xuất bản lại bài thi"`.

#### Curriculum Assignment & Class Curriculum — danh mục sống, pin lúc mở bài

- **Không** pin lúc giao/enroll. Thêm/cập nhật exam trong curriculum → học viên **thấy ngay** (danh mục sống).
- Khi học viên **mở một bài lần đầu**, hệ thống **pin `exam_version` hiện hành** cho riêng (học viên, bài) đó (`student_curriculum_exam_progress.exam_version_id`). Sửa bài + republish sau đó: học viên đã mở **không đổi**; học viên khác mở sau nhận bản mới.
- **Sticky:** đã FINISHED không bị thu hồi khi thêm bài bắt buộc; bài bị gỡ khỏi curriculum vẫn **giữ kết quả** (không tính vào mẫu số required nữa).

#### Làm bài

- Attempt đọc từ `exam_version` đã pin (assignment) hoặc pin-lúc-mở (curriculum). `timeLimitSecondsSnapshot` lấy từ version.
- Mỗi answer trong response có thêm `questionVersionId`. Thứ tự xáo trộn (word_ordering/matching) **vẫn ngẫu nhiên mỗi lượt**.

#### Sửa lỗi đáp án + chấm lại (hotfix, có chủ đích)

```http
POST /api/v1/learning/question-versions/{questionVersionId}/regrade
```

Quyền `learning.manage`. Body `{ "correctAnswer": { … } }` (đúng cấu trúc correctAnswer của loại câu). Tác dụng: cập nhật đáp án đúng của **phiên bản câu** đó, **chấm lại** mọi answer đã trả lời trỏ tới nó, và cập nhật điểm attempt + best/last summary + best của curriculum progress.

```jsonc
// data trả về
{ "questionVersionId": "…", "regradedAnswers": 3, "affectedAttempts": 3 }
```

> Đây là thao tác **riêng biệt** với sửa question thường (sửa thường không lan ngược tới bài đã phát/chấm).

#### Bảng điều kiện → lỗi (C)

| Tình huống                                    | Kết quả                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------- |
| Giao bài chưa từng publish (không có version) | `409` `"…chưa có phiên bản xuất bản, vui lòng xuất bản lại bài thi"`         |
| Giao với `examVersionId` không thuộc exam     | `404` `"Phiên bản bài thi không hợp lệ"`                                     |
| Học viên mở bài curriculum chưa publish       | `409` `"Bài thi chưa có phiên bản xuất bản"`                                 |
| Sửa question/exam sau khi phát                | Bản đã phát **không đổi**; muốn áp dụng phải **republish** + phát lại/mở mới |
| regrade phiên bản câu không tồn tại           | `404` `"Không tìm thấy phiên bản câu hỏi"`                                   |

#### Lưu ý thay thế A)

Cơ chế A (`exam_assignment_questions`, cột `exam_assignment_exams.time_limit_seconds_snapshot`) **đã bị gỡ**. Exam Assignment nay pin `exam_version_id`; time limit lấy từ version. Mục A giữ lại chỉ để hiểu bối cảnh.

### A) Snapshot đề bài Exam Assignment tại thời điểm GIAO

**Migration cần chạy:** `npm run migration:run` (`1780000023000-snapshot-exam-assignment-at-issue`).

> **Trước:** đề (câu hỏi + đáp án) chỉ được "đóng băng" **khi học viên bắt đầu làm bài**. Nếu giáo viên sửa/thêm/bớt câu hỏi sau khi giao nhưng trước khi học viên start, học viên sẽ làm **bản mới**.
> **Sau:** đề được đóng băng **ngay khi giáo viên bấm giao** (`POST .../exam-assignments`). Sửa đề sau đó **không** ảnh hưởng các lượt đã giao. Muốn học viên nhận bản mới → **hủy lượt cũ và giao lại** (lượt mới chụp đề hiện tại).

#### Phạm vi & lưu ý chung

- Chỉ áp dụng **Exam Assignment**. Curriculum Assignment và tự học (self-study) **vẫn** đóng băng khi start attempt như cũ (chưa đồng nhất — sẽ làm sau).
- Không có API "cập nhật snapshot tại chỗ": snapshot **chốt cứng** theo từng lượt giao. Vòng đời để lấy bản mới = `DELETE` lượt cũ → `POST` giao lại.
- FE **không cần đổi shape request/response**; đây chủ yếu là thay đổi hành vi phía BE. Điểm FE cần biết nêu ở bảng dưới.

#### 1) Giao bài — `POST /api/v1/learning/teacher/exam-assignments`

Quyền: có **hồ sơ giáo viên**, dạy đúng môn của (các) bài thi (đã áp dụng từ mục specialization).

Request (không đổi):

```jsonc
{
  "examIds": ["018f7f76-0000-7000-8000-000000001601"],
  "studentIds": ["018f7f76-0000-7000-8000-000000001203"],
  "title": "Giao đề kiểm tra A1",
}
```

Hành vi mới: trong cùng transaction, BE chụp toàn bộ câu hỏi **đã xuất bản** của mỗi bài thi tại thời điểm này (đề, phương án, đáp án đúng, và **giới hạn thời gian**). Response `data` **không đổi** so với trước.

Lỗi mới cần lưu ý:

- Bài thi không còn câu hỏi đã xuất bản để chụp → `409` `"Bài thi chưa có câu hỏi đã xuất bản để giao"`.

#### 2) Lấy snapshot mới sau khi sửa đề — hủy rồi giao lại

```http
DELETE /api/v1/learning/teacher/exam-assignments/{id}
```

Đánh dấu lượt giao `CANCELLED` + `isActive=false` (học viên không start được nữa → `409 "Lượt giao bài thi không còn hoạt động"`). Sau đó `POST` giao lại để chụp đề hiện tại. Dữ liệu lượt cũ (attempts, snapshot) vẫn được giữ.

#### 3) Học viên làm bài — `POST /api/v1/learning/student/exam-assignments/{assignmentStudentId}/exams/{examId}/attempts`

> **Trước:** đọc câu hỏi live từ ngân hàng đề tại lúc start.
> **Sau:** đọc từ snapshot đã đóng băng khi giao. Số câu, nội dung, đáp án đúng và `timeLimitSecondsSnapshot` đều theo bản tại thời điểm giao. Thứ tự xáo trộn (word_ordering, matching) **vẫn ngẫu nhiên mỗi lượt** (không bị đóng băng).

Response `data` (rút gọn, shape **không đổi**):

```jsonc
{
  "id": "…",
  "source": "teacher_assigned",
  "status": "in_progress",
  "timeLimitSecondsSnapshot": 1800,
  "answers": [
    {
      "questionId": "…-001401",
      "questionType": "multiple_choice",
      "orderIndex": 1,
      "question": {
        "prompt": "Choose the correct word: She _____ to school every day.",
        "options": [
          /* … */
        ],
      },
    },
  ],
}
```

#### Bảng điều kiện → lỗi

| Tình huống                                            | Kết quả                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| Giao bài thi không còn câu hỏi published              | `409` `"Bài thi chưa có câu hỏi đã xuất bản để giao"`      |
| Học viên start lượt đã bị hủy/không active            | `409` `"Lượt giao bài thi không còn hoạt động"`            |
| Sửa đề sau khi giao                                   | Lượt đã giao **không đổi**; cần hủy + giao lại để cập nhật |
| Bài thi đã xuất bản nhưng gỡ hết câu hỏi sau khi giao | Lượt đã giao **vẫn làm được** (đề đã đóng băng)            |

---

### B) Gắn môn học (Specialization) vào lớp và toàn bộ nội dung

**Migration cần chạy:** `npm run migration:run` (`1780000022000-add-specialization-links`).

#### Tóm tắt

Hệ thống hỗ trợ nhiều môn (Tiếng Anh, Toán…). Môn học (`Specialization`) trở thành **gốc** của cả lớp và nội dung học tập. Mọi thứ con suy ra môn từ cha; BE **chặn trộn môn khi ghi**.

Điểm đổi với FE:

- `specializationId` (UUID) **bắt buộc** trong body khi tạo: lớp, skill, topic, level, reading passage, question, exam, curriculum.
- Các `PATCH` tương ứng **không nhận** `specializationId` (không cho đổi môn) — gửi lên sẽ `400`.
- Mọi endpoint list ở trên nhận thêm query `?specializationId=<uuid>`.
- Object `question` / `exam` / `curriculum` / `class` trong mọi response nay đều có `specializationId`.

**Quyền truy cập** (không đổi so với trước):

- `/classes`, `/specializations`: cần permission `classes.manage`.
- Learning CMS (`/learning/skills|topics|levels|reading-passages|questions|exams|curriculums`): hiện chỉ cần đăng nhập (các permission `learning.*` đang tạm tắt ở controller).
- Giao bài (`/learning/teacher/...`): cần tài khoản có **hồ sơ giáo viên**; admin có `learning.manage` xem được mọi lượt giao.

Gửi kèm header `Authorization: Bearer <accessToken>` cho mọi request dưới đây.

#### 0) Lấy danh sách môn học để có `specializationId`

> **Trước:** endpoint này đã có, nhưng `specializationId` chỉ dùng để gán chuyên môn cho giáo viên.
> **Sau:** endpoint không đổi, nhưng `specializationId` lấy ở đây giờ là **đầu vào bắt buộc** cho toàn bộ luồng tạo lớp/nội dung bên dưới — FE nên gọi đầu tiên để đổ dropdown chọn môn.

`GET /api/v1/specializations?isActive=true`

```jsonc
{
  "success": true,
  "data": [
    {
      "id": "018f7f76-0000-7000-8000-000000001103",
      "name": "Demo English",
      "code": "DEMO-EN",
      "description": "English specialization for seeded teacher",
      "isActive": true,
      "createdAt": "2026-07-15T02:00:00.000Z",
      "updatedAt": "2026-07-15T02:00:00.000Z",
    },
    {
      "id": "018f7f76-0000-7000-8000-000000001104",
      "name": "Demo Math",
      "code": "DEMO-MATH",
      "description": "Math specialization to demo multi-subject listing",
      "isActive": true,
      "createdAt": "2026-07-15T02:00:00.000Z",
      "updatedAt": "2026-07-15T02:00:00.000Z",
    },
  ],
}
```

#### 1) Tạo lớp — `POST /api/v1/classes`

> **Trước:** body chỉ có `name`, `centerId`, `description?`, `image?`; lớp không gắn môn; unique theo `(name, center_id)`.
> **Sau:** body **bắt buộc thêm** `specializationId`; lớp thuộc đúng 1 môn; unique đổi thành `(name, center_id, specialization_id)`; response có thêm `specializationId`; list nhận `?specializationId=…`; `PATCH` không cho đổi môn.

Body (thêm `specializationId`):

```jsonc
{
  "name": "KATA-EN-A1",
  "centerId": "018f7f76-0000-7000-8000-000000001101",
  "specializationId": "018f7f76-0000-7000-8000-000000001103",
  "description": "Lớp Tiếng Anh A1",
}
```

Response `data`:

```jsonc
{
  "id": "018f80aa-1111-7000-8000-000000000201",
  "name": "KATA-EN-A1",
  "centerId": "018f7f76-0000-7000-8000-000000001101",
  "specializationId": "018f7f76-0000-7000-8000-000000001103",
  "description": "Lớp Tiếng Anh A1",
  "image": null,
  "isActive": true,
  "createdAt": "2026-07-15T03:10:00.000Z",
  "updatedAt": "2026-07-15T03:10:00.000Z",
}
```

- Lọc: `GET /api/v1/classes?specializationId=018f7f76-0000-7000-8000-000000001103`
- Unique lớp đổi thành `(name, center_id, specialization_id)`; trùng → `409` với `reactivateEndpoint` như cũ.
- `PATCH /classes/:id` **không nhận** `specializationId`.

#### 2) Tạo taxonomy — skill / topic / level

> **Trước:** skill/topic/level dùng chung toàn hệ thống; `code` skill/level unique toàn cục; topic unique `(parent_id, code)`; không có ràng buộc môn.
> **Sau:** mỗi skill/topic/level **thuộc 1 môn** (`specializationId` bắt buộc); `code` skill/level unique **trong 1 môn**; topic unique `(specialization_id, parent_id, code)` và topic con phải cùng môn với cha; list nhận `?specializationId=…`.

`POST /api/v1/learning/skills`:

```jsonc
// body
{ "specializationId": "018f7f76-0000-7000-8000-000000001103", "code": "reading", "name": "Reading" }
// data
{
  "id": "018f80aa-2222-7000-8000-000000000301",
  "specializationId": "018f7f76-0000-7000-8000-000000001103",
  "code": "reading",
  "name": "Reading",
  "isActive": true,
  "createdAt": "2026-07-15T03:11:00.000Z",
  "updatedAt": "2026-07-15T03:11:00.000Z"
}
```

`POST /api/v1/learning/topics` — body `{ specializationId, code, name, parentId? }`. Nếu có `parentId`, topic cha phải **cùng môn** (lệch → `409 "Chủ đề cha không thuộc cùng môn học"`). `code` unique theo `(specialization_id, parent_id, code)`.

`POST /api/v1/learning/levels` — body `{ specializationId, code, name, rank }`. `code` unique theo `(specialization_id, code)`.

Cả 3 nhận query lọc `?specializationId=…`.

#### 3) Tạo câu hỏi — `POST /api/v1/learning/questions`

> **Trước:** câu hỏi không gắn môn; `skillId`/`topicId`/`difficultyLevelId`/`passageId` chỉ cần tồn tại là được.
> **Sau:** body **bắt buộc thêm** `specializationId`; các tham chiếu `skillId`/`topicId`/`difficultyLevelId`/`passageId` phải **cùng môn** với câu hỏi (lệch → `400`); response có thêm `specializationId`; list nhận `?specializationId=…`; `PATCH` không cho đổi môn.

Body (thêm `specializationId`; `skillId`/`topicId`/`difficultyLevelId` phải cùng môn):

```jsonc
{
  "specializationId": "018f7f76-0000-7000-8000-000000001103",
  "type": "multiple_choice",
  "prompt": "She _____ to school every day.",
  "instruction": "Chọn một đáp án.",
  "difficultyLevelId": "018f7f76-0000-7000-8000-000000001301",
  "skillId": "018f7f76-0000-7000-8000-000000001311",
  "topicId": "018f7f76-0000-7000-8000-000000001321",
  "options": [
    { "label": "A", "content": "go", "isCorrect": false, "orderIndex": 1 },
    { "label": "B", "content": "goes", "isCorrect": true, "orderIndex": 2 },
  ],
  "detail": {},
  "status": "draft",
}
```

Response `data` (có `specializationId`):

```jsonc
{
  "id": "018f80aa-3333-7000-8000-000000000401",
  "specializationId": "018f7f76-0000-7000-8000-000000001103",
  "type": "multiple_choice",
  "prompt": "She _____ to school every day.",
  "instruction": "Chọn một đáp án.",
  "explanation": null,
  "difficultyLevelId": "018f7f76-0000-7000-8000-000000001301",
  "difficultyLevel": {
    "id": "018f7f76-0000-7000-8000-000000001301",
    "specializationId": "018f7f76-0000-7000-8000-000000001103",
    "code": "DEMO-A1",
    "name": "Demo A1",
    "rank": 1,
    "isActive": true,
  },
  "skillId": "018f7f76-0000-7000-8000-000000001311",
  "skill": {
    "id": "018f7f76-0000-7000-8000-000000001311",
    "specializationId": "018f7f76-0000-7000-8000-000000001103",
    "code": "demo-grammar",
    "name": "Demo Grammar",
    "isActive": true,
  },
  "topicId": "018f7f76-0000-7000-8000-000000001321",
  "topic": {
    "id": "018f7f76-0000-7000-8000-000000001321",
    "specializationId": "018f7f76-0000-7000-8000-000000001103",
    "code": "demo-basics",
    "name": "Demo Basics",
    "parentId": null,
    "isActive": true,
  },
  "status": "draft",
  "isActive": true,
  "options": [
    {
      "id": "…",
      "questionId": "018f80aa-3333-7000-8000-000000000401",
      "label": "A",
      "content": "go",
      "isCorrect": false,
      "orderIndex": 1,
      "explanation": null,
    },
    {
      "id": "…",
      "questionId": "018f80aa-3333-7000-8000-000000000401",
      "label": "B",
      "content": "goes",
      "isCorrect": true,
      "orderIndex": 2,
      "explanation": null,
    },
  ],
  "media": [],
  "tags": [],
  "detail": {},
  "createdAt": "2026-07-15T03:12:00.000Z",
  "updatedAt": "2026-07-15T03:12:00.000Z",
}
```

Lỗi đồng-môn (vd `skillId` thuộc môn khác):

```jsonc
{
  "success": false,
  "statusCode": 400,
  "message": "Kỹ năng không thuộc cùng môn học với câu hỏi",
  "path": "/api/v1/learning/questions",
  "requestId": "…",
  "timestamp": "…",
}
```

Lọc: `GET /api/v1/learning/questions?specializationId=…&status=published`.

#### 4) Tạo bài thi & gắn câu hỏi

> **Trước:** exam không gắn môn; gắn câu hỏi vào exam chỉ cần câu hỏi tồn tại/active.
> **Sau:** tạo exam **bắt buộc thêm** `specializationId`; gắn câu hỏi vào exam thì câu hỏi phải **cùng môn** với exam (lệch → `400`); response có thêm `specializationId`; list nhận `?specializationId=…`; `PATCH` không cho đổi môn.

`POST /api/v1/learning/exams`:

```jsonc
// body
{ "specializationId": "018f7f76-0000-7000-8000-000000001103", "code": "EN-A1-01", "title": "English A1 Test 01", "timeLimitSeconds": 1800 }
// data
{
  "id": "018f80aa-4444-7000-8000-000000000501",
  "specializationId": "018f7f76-0000-7000-8000-000000001103",
  "code": "EN-A1-01",
  "title": "English A1 Test 01",
  "description": null,
  "status": "draft",
  "timeLimitSeconds": 1800,
  "isActive": true,
  "questions": [],
  "createdAt": "2026-07-15T03:13:00.000Z",
  "updatedAt": "2026-07-15T03:13:00.000Z"
}
```

`POST /api/v1/learning/exams/018f80aa-4444-7000-8000-000000000501/questions`:

```jsonc
// body
{ "questionId": "018f80aa-3333-7000-8000-000000000401", "orderIndex": 1 }
```

Nếu câu hỏi khác môn với bài thi:

```jsonc
{
  "success": false,
  "statusCode": 400,
  "message": "Câu hỏi không thuộc cùng môn học với bài thi",
  "path": "…",
  "requestId": "…",
  "timestamp": "…",
}
```

#### 5) Tạo chương trình & gắn bài thi

> **Trước:** curriculum không gắn môn; `levelId` chỉ cần tồn tại; gắn exam vào curriculum chỉ cần exam tồn tại/active.
> **Sau:** tạo curriculum **bắt buộc thêm** `specializationId`; `levelId` (nếu có) phải cùng môn; gắn exam vào curriculum thì exam phải **cùng môn** (lệch → `400`); response có thêm `specializationId`; list nhận `?specializationId=…`; `PATCH` không cho đổi môn.

`POST /api/v1/learning/curriculums`:

```jsonc
// body — levelId (nếu có) phải cùng môn
{ "specializationId": "018f7f76-0000-7000-8000-000000001103", "code": "EN-A1-CUR", "title": "English A1 Curriculum", "levelId": "018f7f76-0000-7000-8000-000000001301" }
// data
{
  "id": "018f80aa-5555-7000-8000-000000000601",
  "specializationId": "018f7f76-0000-7000-8000-000000001103",
  "code": "EN-A1-CUR",
  "title": "English A1 Curriculum",
  "description": null,
  "levelId": "018f7f76-0000-7000-8000-000000001301",
  "level": { "id": "018f7f76-0000-7000-8000-000000001301", "specializationId": "018f7f76-0000-7000-8000-000000001103", "code": "DEMO-A1", "name": "Demo A1", "rank": 1, "isActive": true },
  "status": "draft",
  "isActive": true,
  "exams": [],
  "createdAt": "2026-07-15T03:14:00.000Z",
  "updatedAt": "2026-07-15T03:14:00.000Z"
}
```

`POST /api/v1/learning/curriculums/:id/exams` body `{ examId, orderIndex, isRequired? }`. Exam khác môn → `400 "Bài thi không thuộc cùng môn học với chương trình"`.

#### 6) Giao bài — kiểm quyền theo môn

> **Trước:** giáo viên giao exam/curriculum cho bất kỳ lớp mình phụ trách; không kiểm môn; một lượt exam-assignment có thể trộn exam khác môn.
> **Sau:** giáo viên chỉ giao được nội dung của **môn mình đang dạy** (`403` nếu không); `classId` (nếu có) phải **cùng môn** với nội dung (`400` nếu lệch); mọi exam trong một lượt phải **cùng một môn** (`400` nếu trộn); khối `exam`/`curriculum`/`class` trong response có thêm `specializationId`.

`POST /api/v1/learning/teacher/exam-assignments`:

```jsonc
// body
{
  "examIds": ["018f80aa-4444-7000-8000-000000000501"],
  "classId": "018f80aa-1111-7000-8000-000000000201",
  "title": "Giao bài A1",
}
```

Response `data` (khối `exams[].exam` và `class` có `specializationId`):

```jsonc
{
  "id": "018f80aa-6666-7000-8000-000000000701",
  "teacherId": "018f7f76-0000-7000-8000-000000001201",
  "classId": "018f80aa-1111-7000-8000-000000000201",
  "title": "Giao bài A1",
  "status": "active",
  "isActive": true,
  "exams": [
    {
      "id": "…",
      "examId": "018f80aa-4444-7000-8000-000000000501",
      "orderIndex": 0,
      "isRequired": true,
      "exam": {
        "id": "018f80aa-4444-7000-8000-000000000501",
        "specializationId": "018f7f76-0000-7000-8000-000000001103",
        "code": "EN-A1-01",
        "title": "English A1 Test 01",
        "status": "published",
        "timeLimitSeconds": 1800,
      },
    },
  ],
  "class": {
    "id": "018f80aa-1111-7000-8000-000000000201",
    "name": "KATA-EN-A1",
    "centerId": "018f7f76-0000-7000-8000-000000001101",
    "specializationId": "018f7f76-0000-7000-8000-000000001103",
  },
  "students": [
    /* … */
  ],
}
```

Các lỗi có thể gặp:

```jsonc
// giáo viên không dạy môn của nội dung
{ "success": false, "statusCode": 403, "message": "Giáo viên không phụ trách môn học này", "path": "…", "requestId": "…", "timestamp": "…" }
// lớp khác môn với bài thi
{ "success": false, "statusCode": 400, "message": "Lớp không thuộc cùng môn học với bài thi", "path": "…", "requestId": "…", "timestamp": "…" }
// các exam trong 1 lượt giao không cùng môn
{ "success": false, "statusCode": 400, "message": "Các bài thi trong một lượt giao phải cùng một môn học", "path": "…", "requestId": "…", "timestamp": "…" }
```

`POST /api/v1/learning/teacher/curriculum-assignments` áp cùng quy tắc: giáo viên phải dạy môn của curriculum; nếu có `classId` thì lớp phải cùng môn. Khối `curriculum` và `class` trong response cũng có `specializationId`.

#### 7) Lưu ý khi dùng API (điều kiện → lỗi)

Bảng dưới gom các trường hợp lỗi liên quan tới môn học để FE bắt và hiển thị đúng:

| Khi nào                                                  | HTTP          | `message`                                                                                |
| -------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------- |
| Tạo lớp/nội dung mà thiếu `specializationId` trong body  | `400`         | `specializationId should not be empty` / `specializationId must be a UUID` (fieldErrors) |
| `specializationId` không tồn tại hoặc đang inactive      | `404`         | `Không tìm thấy môn học`                                                                 |
| Gửi `specializationId` trong `PATCH` (đổi môn)           | `400`         | `property specializationId should not exist` (forbidNonWhitelisted)                      |
| Tạo/sửa question có `skillId` khác môn                   | `400`         | `Kỹ năng không thuộc cùng môn học với câu hỏi`                                           |
| Tạo/sửa question có `topicId` khác môn                   | `400`         | `Chủ đề không thuộc cùng môn học với câu hỏi`                                            |
| Tạo/sửa question có `difficultyLevelId` khác môn         | `400`         | `Cấp độ không thuộc cùng môn học với câu hỏi`                                            |
| Question `reading_comprehension` có `passageId` khác môn | `400`         | `Bài đọc không thuộc cùng môn học với câu hỏi`                                           |
| Tạo topic con mà topic cha khác môn                      | `409`         | `Chủ đề cha không thuộc cùng môn học`                                                    |
| Reading passage / curriculum có `levelId` khác môn       | `409` / `400` | `Cấp độ không thuộc cùng môn học` / `Cấp độ không thuộc cùng môn học với chương trình`   |
| Gắn câu hỏi vào exam khác môn                            | `400`         | `Câu hỏi không thuộc cùng môn học với bài thi`                                           |
| Gắn exam vào curriculum khác môn                         | `400`         | `Bài thi không thuộc cùng môn học với chương trình`                                      |
| Giáo viên giao nội dung của môn mình không dạy           | `403`         | `Giáo viên không phụ trách môn học này`                                                  |
| Giao kèm `classId` mà lớp khác môn với nội dung          | `400`         | `Lớp không thuộc cùng môn học với bài thi` / `… với chương trình`                        |
| Một lượt exam-assignment gồm nhiều exam khác môn nhau    | `400`         | `Các bài thi trong một lượt giao phải cùng một môn học`                                  |
| Trùng `(name, center_id, specialization_id)` khi tạo lớp | `409`         | `Tên lớp đã tồn tại trong trung tâm và môn học này` (+ `reactivateEndpoint`)             |
| Trùng `code` skill/level trong cùng môn                  | `409`         | `Mã kỹ năng đã tồn tại` / `Mã cấp độ đã tồn tại` (+ `reactivateEndpoint`)                |

Quy tắc chung cần nhớ:

- **Chọn môn trước, chọn dữ liệu con sau.** Luôn lấy `specializationId` (mục 0) rồi mới gọi các list `?specializationId=…` để đổ dropdown skill/topic/level/exam… đúng môn, tránh 400 đồng-môn.
- **Trình tự publish không đổi:** question `published` → gắn vào exam → exam `published` → gắn vào curriculum → curriculum `published` → mới giao được. Ràng buộc môn chỉ **thêm** một lớp kiểm tra, không thay đổi trình tự này.
- **Không sửa được môn** sau khi tạo; muốn đổi thì tạo bản ghi mới ở môn đích.
- `code` skill/level chỉ unique **trong một môn** — hai môn khác nhau được trùng `code`.

#### Ghi chú

- `Student` **không** gắn môn trực tiếp — suy ra từ lớp đang học.
- Loại câu hỏi cho Toán: hiện dùng `multiple_choice` / `image_choice` / `matching`; kiểu nhập số/biểu thức nằm trong roadmap, chưa triển khai.
