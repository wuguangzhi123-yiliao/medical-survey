export interface PhotoData {
  id: string;
  blob: Blob;
  dataUrl: string;
  timestamp: number;
  questionId?: string;
  entryId?: string; // 用于dynamic-entry类型问题的条目ID
}

export interface DependsOn {
  questionId: string;
  value: string | string[];
  condition?: 'equals' | 'includes' | 'not_equals';
}

export interface BaseQuestion {
  id: string;
  title: string;
  description?: string;
  required: boolean;
  allowPhotos: boolean;
  photos?: PhotoData[];
  dependsOn?: DependsOn;
}

export interface TextQuestion extends BaseQuestion {
  type: 'text';
  placeholder?: string;
  maxLength?: number;
  multiline?: boolean;
  maxPhotos?: number;
  instructions?: string;
  displayOnly?: boolean;
}

export interface MultipleChoiceQuestion extends BaseQuestion {
  type: 'multiple-choice';
  options: Array<{
    id: string;
    label: string;
    value: string;
  }>;
  allowMultiple: boolean;
}

export interface RatingQuestion extends BaseQuestion {
  type: 'rating';
  scale: {
    min: number;
    max: number;
    step: number;
    labels?: {
      min?: string;
      max?: string;
    };
  };
}

export interface PhotoQuestion extends BaseQuestion {
  type: 'photo';
  maxPhotos: number;
  instructions?: string;
}

export interface DynamicEntryItem {
  id: string;
  text: string;
  photos: PhotoData[];
}

export interface DynamicEntryQuestion extends BaseQuestion {
  type: 'dynamic-entry';
  maxEntries?: number;
  maxPhotosPerEntry?: number;
  textPlaceholder?: string;
  textMaxLength?: number;
  instructions?: string;
  entries?: DynamicEntryItem[];
}

export interface TonguePhotoQuestion extends BaseQuestion {
  type: 'tongue-photo';
  maxPhotos?: number;
  instructions?: string;
}

export interface FacePhotoQuestion extends BaseQuestion {
  type: 'face-photo';
  maxPhotos?: number;
  instructions?: string;
}

export type Question = TextQuestion | MultipleChoiceQuestion | RatingQuestion | PhotoQuestion | DynamicEntryQuestion | TonguePhotoQuestion | FacePhotoQuestion;

export interface QuestionGroup {
  id: string;
  title: string;
  description?: string;
  questions: Question[];
}

export interface SurveySection {
  id: string;
  title: string;
  description?: string;
  questionGroups?: QuestionGroup[];
  questions: Question[];
}

export interface Survey {
  id: string;
  title: string;
  description?: string;
  sections: SurveySection[];
  settings: {
    allowNavigation: boolean;
    showProgress: boolean;
    requireAllQuestions: boolean;
  };
}

export interface SurveyResponse {
  surveyId: string;
  responses: Record<string, any>;
  photos: PhotoData[];
  timestamp: number;
  completed: boolean;
}

export interface CameraState {
  isActive: boolean;
  hasPermission: boolean;
  error: string | null;
  stream: MediaStream | null;
}

export interface CameraCapabilities {
  video: boolean;
  audio: boolean;
  facingMode: 'user' | 'environment';
}
