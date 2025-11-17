import React from 'react'
import { UseFormRegister, UseFormWatch, FieldError, FieldErrors } from 'react-hook-form'
import { TextQuestion as TextQuestionType, PhotoData } from '../../types/survey'
import QuestionWrapper from './QuestionWrapper'

interface VisitInfoGroupProps {
  question: TextQuestionType
  register: UseFormRegister<any>
  watch: UseFormWatch<any>
  errors: FieldErrors<any>
  photos?: Record<string, PhotoData[]>
}

const VisitInfoGroup: React.FC<VisitInfoGroupProps> = ({
  question,
  register,
  watch,
  errors,
}) => {
  const allValues = watch()
  const outpatientValue = (allValues?.['outpatient-number'] as string) || ''
  const examValue = (allValues?.['exam-category'] as string) || ''
  const barcodeValue = (allValues?.['barcode-id'] as string) || ''
  // Detect dynamically created extra fields by OCR (e.g., barcode-id-2, exam-category-2 ...)
  const extraBarcodeFieldIds = Object.keys(allValues || {})
    .filter((k) => /^barcode-id-\d+$/.test(k))
    .sort((a, b) => {
      const ai = parseInt(a.split('-').pop() || '0', 10)
      const bi = parseInt(b.split('-').pop() || '0', 10)
      return ai - bi
    })
  const extraExamCategoryFieldIds = Object.keys(allValues || {})
    .filter((k) => /^exam-category-\d+$/.test(k))
    .sort((a, b) => {
      const ai = parseInt(a.split('-').pop() || '0', 10)
      const bi = parseInt(b.split('-').pop() || '0', 10)
      return ai - bi
    })

  return (
    <QuestionWrapper
      question={question}
      error={undefined}
    >
      <div className="space-y-6">
        <div className="form-group">
          <label className="block text-sm font-medium text-gray-700 mb-2">门诊号 / 病人号</label>
          <input
            type="text"
            {...register('outpatient-number')}
            placeholder="请输入门诊号或病人号"
            maxLength={50}
            className="input"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>选填项</span>
            <span>{outpatientValue.length || 0} / 50 字符</span>
          </div>
        </div>

        <div className="form-group">
          <label className="block text-sm font-medium text-gray-700 mb-2">检查类别</label>
          <input
            type="text"
            {...register('exam-category')}
            placeholder="例如：无痛肠镜"
            maxLength={50}
            className="input"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>选填项</span>
            <span>{examValue.length || 0} / 50 字符</span>
          </div>
        </div>

        <div className="form-group">
          <label className="block text-sm font-medium text-gray-700 mb-2">条码编号</label>
          <input
            type="text"
            {...register('barcode-id')}
            placeholder="请输入条码编号"
            maxLength={50}
            className="input"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>选填项</span>
            <span>{barcodeValue.length || 0} / 50 字符</span>
          </div>
        </div>

        {/* Dynamically recognized extra exam categories */}
        {extraExamCategoryFieldIds.map((fieldId, idx) => {
          const val = (allValues?.[fieldId] as string) || ''
          const index = parseInt(fieldId.split('-').pop() || '2', 10)
          return (
            <div key={fieldId} className="form-group">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                检查类别（{index}）
              </label>
              <input
                type="text"
                {...register(fieldId)}
                placeholder="例如：无痛肠镜"
                maxLength={50}
                className="input"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>选填项</span>
                <span>{val.length || 0} / 50 字符</span>
              </div>
            </div>
          )
        })}

        {/* Dynamically recognized extra barcodes */}
        {extraBarcodeFieldIds.map((fieldId) => {
          const val = (allValues?.[fieldId] as string) || ''
          const index = parseInt(fieldId.split('-').pop() || '2', 10)
          return (
            <div key={fieldId} className="form-group">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                条码编号（{index}）
              </label>
              <input
                type="text"
                {...register(fieldId)}
                placeholder="请输入条码编号"
                maxLength={50}
                className="input"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>选填项</span>
                <span>{val.length || 0} / 50 字符</span>
              </div>
            </div>
          )
        })}
      </div>
    </QuestionWrapper>
  )
}

export default VisitInfoGroup

