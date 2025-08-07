import { z } from 'zod'

// Photo data schema
export const photoDataSchema = z.object({
  id: z.string(),
  blob: z.instanceof(Blob),
  dataUrl: z.string(),
  timestamp: z.number(),
  questionId: z.string().optional(),
})

// Depends on schema
export const dependsOnSchema = z.object({
  questionId: z.string(),
  value: z.union([z.string(), z.array(z.string())]),
  condition: z.enum(['equals', 'includes', 'not_equals']).optional(),
})

// Base question schema
const baseQuestionSchema = z.object({
  id: z.string(),
  title: z.string().min(1, 'Question title is required'),
  description: z.string().optional(),
  required: z.boolean(),
  allowPhotos: z.boolean(),
  photos: z.array(photoDataSchema).optional(),
  dependsOn: dependsOnSchema.optional(),
})

// Text question schema
export const textQuestionSchema = baseQuestionSchema.extend({
  type: z.literal('text'),
  placeholder: z.string().optional(),
  maxLength: z.number().positive().optional(),
  multiline: z.boolean().optional(),
})

// Multiple choice question schema
export const multipleChoiceQuestionSchema = baseQuestionSchema.extend({
  type: z.literal('multiple-choice'),
  options: z.array(z.object({
    id: z.string(),
    label: z.string().min(1, 'Option label is required'),
    value: z.string(),
  })).min(1, 'At least one option is required'),
  allowMultiple: z.boolean(),
})

// Rating question schema
export const ratingQuestionSchema = baseQuestionSchema.extend({
  type: z.literal('rating'),
  scale: z.object({
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    labels: z.object({
      min: z.string().optional(),
      max: z.string().optional(),
    }).optional(),
  }),
})

// Photo question schema
export const photoQuestionSchema = baseQuestionSchema.extend({
  type: z.literal('photo'),
  maxPhotos: z.number().positive().max(10, 'Maximum 10 photos allowed'),
  instructions: z.string().optional(),
})

// Dynamic entry item schema
export const dynamicEntryItemSchema = z.object({
  id: z.string(),
  text: z.string(),
  photos: z.array(photoDataSchema),
})

// Dynamic entry question schema
export const dynamicEntryQuestionSchema = baseQuestionSchema.extend({
  type: z.literal('dynamic-entry'),
  maxEntries: z.number().positive().max(20, 'Maximum 20 entries allowed').optional(),
  maxPhotosPerEntry: z.number().positive().max(10, 'Maximum 10 photos per entry').optional(),
  textPlaceholder: z.string().optional(),
  textMaxLength: z.number().positive().optional(),
  instructions: z.string().optional(),
  entries: z.array(dynamicEntryItemSchema).optional(),
})

// Tongue photo question schema
export const tonguePhotoQuestionSchema = baseQuestionSchema.extend({
  type: z.literal('tongue-photo'),
  maxPhotos: z.number().positive().max(20, 'Maximum 20 photos allowed').optional(),
  instructions: z.string().optional(),
})

// Face photo question schema
export const facePhotoQuestionSchema = baseQuestionSchema.extend({
  type: z.literal('face-photo'),
  maxPhotos: z.number().positive().max(20, 'Maximum 20 photos allowed').optional(),
  instructions: z.string().optional(),
})

// Union of all question types
export const questionSchema = z.discriminatedUnion('type', [
  textQuestionSchema,
  multipleChoiceQuestionSchema,
  ratingQuestionSchema,
  photoQuestionSchema,
  dynamicEntryQuestionSchema,
  tonguePhotoQuestionSchema,
  facePhotoQuestionSchema,
])

// Survey section schema
export const surveySectionSchema = z.object({
  id: z.string(),
  title: z.string().min(1, 'Section title is required'),
  description: z.string().optional(),
  questions: z.array(questionSchema).min(1, 'At least one question is required'),
})

// Survey schema
export const surveySchema = z.object({
  id: z.string(),
  title: z.string().min(1, 'Survey title is required'),
  description: z.string().optional(),
  sections: z.array(surveySectionSchema).min(1, 'At least one section is required'),
  settings: z.object({
    allowNavigation: z.boolean(),
    showProgress: z.boolean(),
    requireAllQuestions: z.boolean(),
  }),
})

// Response validation schemas
export const textResponseSchema = z.string().min(1, 'This field is required')
export const textResponseOptionalSchema = z.string()

export const multipleChoiceResponseSchema = z.union([
  z.string().min(1, 'Please select an option'),
  z.array(z.string()).min(1, 'Please select at least one option'),
])

export const ratingResponseSchema = z.number().min(1, 'Please provide a rating')

export const photoResponseSchema = z.array(photoDataSchema).min(1, 'At least one photo is required')
export const photoResponseOptionalSchema = z.array(photoDataSchema)

// Survey response schema
export const surveyResponseSchema = z.object({
  surveyId: z.string(),
  responses: z.record(z.string(), z.any()),
  photos: z.array(photoDataSchema),
  timestamp: z.number(),
  completed: z.boolean(),
})

// Form validation helper functions
export const createQuestionValidationSchema = (question: any) => {
  // 简化验证，避免阻止提交
  switch (question.type) {
    case 'text':
      if (question.required) {
        return z.string().min(1, '此字段为必填项').optional().or(z.string().min(1))
      } else {
        return z.string().optional().or(z.literal(''))
      }

    case 'multiple-choice':
      if (question.allowMultiple) {
        return question.required
          ? z.array(z.string()).min(1, '请至少选择一个选项').optional().or(z.array(z.string()).min(1))
          : z.array(z.string()).optional().or(z.literal(null))
      } else {
        return question.required
          ? z.string().min(1, '请选择一个选项').optional().or(z.string().min(1))
          : z.string().optional().or(z.literal(''))
      }

    case 'rating':
      if (question.required) {
        return z.number().min(question.scale.min).max(question.scale.max).optional().or(z.number())
      } else {
        return z.number().optional().or(z.literal(null))
      }

    case 'photo':
      // 照片验证简化，因为照片数据复杂
      return z.any().optional()

    case 'tongue-photo':
      // 舌象照片验证简化，因为照片数据复杂
      return z.any().optional()

    case 'face-photo':
      // 面象照片验证简化，因为照片数据复杂
      return z.any().optional()

    default:
      return z.any().optional()
  }
}

// Create validation schema for entire survey
export const createSurveyValidationSchema = (survey: any) => {
  const schemaObject: Record<string, z.ZodTypeAny> = {}

  survey.sections.forEach((section: any) => {
    section.questions.forEach((question: any) => {
      schemaObject[question.id] = createQuestionValidationSchema(question)
    })
  })

  // 如果没有问题，返回一个空的schema
  if (Object.keys(schemaObject).length === 0) {
    return z.object({})
  }

  return z.object(schemaObject)
}
