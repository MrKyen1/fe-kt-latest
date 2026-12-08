import { Col, Form, Input, InputNumber, Row, Switch } from "antd";
import { FileText } from "lucide-react";

/**
 * Form fields specific to `type === "essay"` questions.
 * - maxPoints: required, 1..100, step 0.25
 * - allowImages: optional boolean (default true)
 * - rubric: optional grading criteria (≤ 10,000 chars, hidden from students)
 * - sampleAnswer: optional reference answer for AI (hidden from students)
 */
export function EssayQuestionFields() {
  return (
    <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4 mb-4 space-y-3">
      <div className="flex items-center gap-2 text-indigo-700 font-semibold text-sm">
        <FileText size={16} />
        <span>Cấu hình câu hỏi tự luận (AI chấm trước, giáo viên chấm đè)</span>
      </div>

      <Row gutter={[16, 0]} align="middle">
        <Col xs={24} sm={12}>
          <Form.Item
            name="maxPoints"
            label="Điểm tối đa"
            initialValue={10}
            rules={[
              { required: true, message: "Vui lòng nhập điểm tối đa!" },
              {
                validator: async (_, value) => {
                  if (value === undefined || value === null || value === "") return;
                  const num = Number(value);
                  if (!Number.isFinite(num) || num < 1 || num > 100) {
                    throw new Error("Điểm tối đa phải từ 1 đến 100");
                  }
                  if (Math.abs(Math.round(num * 4) - num * 4) > 1e-6) {
                    throw new Error("Điểm tối đa phải theo bước 0,25 (VD: 5, 7.25, 10)");
                  }
                },
              },
            ]}
            extra="Từ 1 đến 100, bước 0,25 (VD: 5, 7.5, 10)"
          >
            <InputNumber
              min={1}
              max={100}
              step={0.25}
              precision={2}
              className="w-full rounded-xl"
              placeholder="VD: 10"
            />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12}>
          <Form.Item
            name="allowImages"
            label="Cho phép học sinh tải ảnh bài viết tay"
            valuePropName="checked"
            initialValue={true}
            extra="Tắt nếu chỉ cho phép học sinh gõ chữ."
          >
            <Switch checkedChildren="Cho phép ảnh" unCheckedChildren="Chỉ gõ chữ" />
          </Form.Item>
        </Col>
      </Row>

      <Form.Item
        name="rubric"
        label="Tiêu chí chấm điểm (Rubric — tuỳ chọn)"
        rules={[{ max: 10000, message: "Tiêu chí chấm tối đa 10.000 ký tự" }]}
        extra="Tiêu chí chấm càng rõ thì AI chấm càng ổn định. Học sinh không thấy nội dung này."
      >
        <Input.TextArea
          rows={3}
          maxLength={10000}
          showCount
          placeholder="VD: Ngữ pháp 4đ, Từ vựng 3đ, Nội dung & bố cục 3đ..."
          className="rounded-xl"
        />
      </Form.Item>

      <Form.Item
        name="sampleAnswer"
        label="Bài mẫu tham khảo cho AI (tuỳ chọn)"
        extra="Bài mẫu càng rõ giúp AI đối chiếu và chấm nhất quán hơn. Học sinh không thấy nội dung này."
        className="mb-0"
      >
        <Input.TextArea
          rows={3}
          placeholder="Nhập bài mẫu để AI tham khảo..."
          className="rounded-xl"
        />
      </Form.Item>
    </div>
  );
}
