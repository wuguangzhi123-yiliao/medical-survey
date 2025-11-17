import React from 'react'
import { UseFormRegister, FieldError, UseFormSetValue, UseFormWatch, FieldErrors } from 'react-hook-form'
import { Question, PhotoData, DependsOn } from '../../types/survey'
import TextQuestion from './TextQuestion'
import MultipleChoiceQuestion from './MultipleChoiceQuestion'
import RatingQuestion from './RatingQuestion'
import PhotoQuestion from './PhotoQuestion'
import DynamicEntryQuestion from './DynamicEntryQuestion'
import TonguePhotoQuestion from './TonguePhotoQuestion'
import FacePhotoQuestion from './FacePhotoQuestion'
import VisitInfoGroup from './VisitInfoGroup'

interface QuestionRendererProps {
  question: Question
  register: UseFormRegister<any>
  setValue: UseFormSetValue<any>
  watch: UseFormWatch<any>
  errors: FieldErrors<any>
  photos: Record<string, PhotoData[]>
  onPhotosChange: (questionId: string, photos: PhotoData[]) => void
}

const QuestionRenderer: React.FC<QuestionRendererProps> = ({
  question,
  register,
  setValue,
  watch,
  errors,
  photos,
  onPhotosChange,
}) => {
  const value = watch(question.id)
  const error = (errors as any)[question.id] as FieldError | undefined
  const questionPhotos = photos[question.id] || []

  const handlePhotosChange = (newPhotos: PhotoData[]) => {
    onPhotosChange(question.id, newPhotos)
  }

  // Check if question should be shown based on dependencies
  const shouldShowQuestion = (dependsOn: DependsOn): boolean => {
    const dependentValue = watch(dependsOn.questionId)
    const condition = dependsOn.condition || 'equals'

    if (!dependentValue) return false

    switch (condition) {
      case 'equals':
        if (Array.isArray(dependsOn.value)) {
          return dependsOn.value.includes(dependentValue)
        }
        return dependentValue === dependsOn.value

      case 'includes':
        if (Array.isArray(dependentValue)) {
          if (Array.isArray(dependsOn.value)) {
            return dependsOn.value.some(val => dependentValue.includes(val))
          }
          return dependentValue.includes(dependsOn.value)
        }
        return false

      case 'not_equals':
        if (Array.isArray(dependsOn.value)) {
          return !dependsOn.value.includes(dependentValue)
        }
        return dependentValue !== dependsOn.value

      default:
        return false
    }
  }

  // Don't render if question has dependencies that aren't met
  if (question.dependsOn && !shouldShowQuestion(question.dependsOn)) {
    return null
  }

  // Special grouping: merge outpatient-number + exam-category + barcode-id into one card
  if (question.id === 'outpatient-number') {
    return (
      <VisitInfoGroup
        question={question as any}
        register={register}
        watch={watch}
        errors={errors as any}
      />
    )
  }
  if (question.id === 'exam-category' || question.id === 'barcode-id') {
    // These are rendered inside VisitInfoGroup; skip standalone card
    return null
  }

  switch (question.type) {
    case 'text':
      return (
        <TextQuestion
          question={question}
          register={register}
          error={error}
          value={value}
          photos={questionPhotos}
          onPhotosChange={handlePhotosChange}
        />
      )

    case 'multiple-choice':
      return (
        <MultipleChoiceQuestion
          question={question}
          register={register}
          error={error}
          value={value}
          photos={questionPhotos}
          onPhotosChange={handlePhotosChange}
        />
      )

    case 'rating':
      return (
        <RatingQuestion
          question={question}
          register={register}
          setValue={setValue}
          error={error}
          value={value}
          photos={questionPhotos}
          onPhotosChange={handlePhotosChange}
        />
      )

    case 'photo':
      return (
        <PhotoQuestion
          question={question}
          register={register}
          setValue={setValue}
          error={error}
          value={questionPhotos}
          photos={questionPhotos}
          onPhotosChange={handlePhotosChange}
        />
      )

    case 'dynamic-entry':
      return (
        <DynamicEntryQuestion
          question={question}
          register={register}
          setValue={setValue}
          error={error}
          value={value}
          photos={questionPhotos}
          onPhotosChange={handlePhotosChange}
        />
      )

    case 'tongue-photo':
      return (
        <TonguePhotoQuestion
          question={question}
          register={register}
          setValue={setValue}
          error={error}
          value={questionPhotos}
          photos={questionPhotos}
          onPhotosChange={handlePhotosChange}
        />
      )

    case 'face-photo':
      return (
        <FacePhotoQuestion
          question={question}
          register={register}
          setValue={setValue}
          error={error}
          value={questionPhotos}
          photos={questionPhotos}
          onPhotosChange={handlePhotosChange}
        />
      )

    default:
      return (
        <div className="card">
          <p className="text-red-600">
            Unsupported question type: {(question as any).type}
          </p>
        </div>
      )
  }
}

export default QuestionRenderer
