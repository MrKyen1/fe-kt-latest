export type QuestionType =
  | "multiple_choice"
  | "audio_choice"
  | "audio_fill_blanks"
  | "image_choice"
  | "true_false"
  | "audio_image_choice"
  | "word_ordering"
  | "reading_comprehension"
  | "sentence_rewrite"
  | "hint_rewrite"
  | "error_correction"
  | "matching"
  | "essay"
  | "multiple-choice"
  | "listening"
  | "word-ordering"
  | "true-false"
  | "fill-in-the-blank"
  | "audio-fill-blanks";

export interface ExamMedia {
  type: "image" | "audio" | "video";
  url: string;
  role?: string;
}

export interface ExamOption {
  id?: string;
  label?: string;
  content: string;
  orderIndex?: number;
  mediaId?: string;
  media?: ExamMedia;
  isCorrect?: boolean;
}

export interface ExamQuestion {
  id: string;
  type: QuestionType;
  passage?: string;
  questionContent: string;
  media?: ExamMedia | ExamMedia[];
  options?: Array<string | ExamOption>; // For choice, true/false, word ordering

  leftItems?: Array<string | { id: string; text: string; media?: ExamMedia }>;
  rightItems?: Array<string | { id: string; text: string; media?: ExamMedia }>;

  detail?: Record<string, any>;
  passageText?: string;
  blanks?: Array<{ id: string; acceptedAnswers?: string[] }>;

  correctAnswer?: string | string[] | Record<string, string>;

  explanation?: string;
  explanationMedia?: ExamMedia[];
  explanationAudio?: string | ExamMedia;
  sourceSentence?: string;
  incorrectSentence?: string;
  hintWord?: string;
  questionVersionId?: string;
  selectionMode?: "single" | "multiple";
}

export interface ExamData {
  id: string;
  attemptId?: string;
  examId?: string;
  assignmentStudentId?: string;
  curriculumAssignmentStudentId?: string;
  source?: "assignment" | "curriculum_assignment" | "self_study" | string;
  curriculumId?: string;
  title: string;
  timeLimit: number; // in seconds
  examType?: "practice" | "exam";
  status?: "in_progress" | "submitted";
  score?: string;
  maxScore?: string;
  percentage?: string;
  questions: ExamQuestion[];
  expiresAt?: string | null;
  attemptNumber?: number;
  attemptPhase?: "initial" | "remediation";
  taskStatus?: "in_progress" | "finished" | "mastered" | "remediation_required";
  mastered?: boolean;
  requiresRemediation?: boolean;
  remainingQuestionCount?: number;
  firstAttemptResult?: { score?: string; percentage?: string; displayResult?: string; submittedAt?: string } | null;
  student?: {
    id: string;
    code?: string;
    fullName: string;
  };
  attemptPercentage?: string | number;
  attemptCorrectCount?: number;
  attemptQuestionCount?: number;
  isRedo?: boolean;
}

export interface ExamState {
  currentQuestionIndex: number;
  userAnswers: Record<string, string | string[] | Record<string, string>>;
  isFinished: boolean;
  timeRemaining: number;
  showFeedback: boolean;
}

/* ===================== ADMIN TYPES ===================== */

export interface Student {
  id: string;
  username?: string;
  email?: string;
  fullName: string;
  createdAt?: string;
  status: 'active' | 'inactive';
  birthYear?: number;
  phone?: string;
  address?: string;
  branch?: string;
  class?: string;
  startDate?: string;
  endDate?: string;
  progress?: number;
  totalTimeSpent?: number; // in minutes
  correctAnswers?: number;
  totalExams?: number;
}

export interface Teacher {
  id: string | number;
  name: string;
  subject: string;
  image: string;
  desc: string;
  email?: string;
  experience?: number;
}

export interface Course {
  id: string;
  title: string;
  subCourses: SubCourse[];
}

export interface SubCourse {
  id: string;
  title: string;
  image: string;
}

export interface Exam {
  id: string;
  title: string;
  timeLimit: number;
}

export interface AboutUs {
  mission: string;
  vision: string;
  studentsCount: number;
  coursesCount: number;
}

export * from "./api";
export * from "./auth";
export * from "./backend";
export * from "./learning";
export * from "./vocabulary";
