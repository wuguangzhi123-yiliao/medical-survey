import React, { useState } from 'react'
import { Camera, Info, CheckCircle, AlertCircle, X } from 'lucide-react'

interface FacePhotoGuideProps {
  onStartCapture: () => void
  onClose: () => void
  isVisible: boolean
}

const FacePhotoGuide: React.FC<FacePhotoGuideProps> = ({
  onStartCapture,
  onClose,
  isVisible
}) => {
  const [currentStep, setCurrentStep] = useState(0)

  const guideSteps = [
    {
      title: "拍摄准备",
      icon: <Info className="w-6 h-6" />,
      content: [
        "确保光线充足且均匀，避免强烈阴影",
        "保持手机稳定，建议使用前置摄像头",
        "清洁面部，去除化妆品或遮挡物"
      ]
    },
    {
      title: "拍摄姿势",
      icon: <Camera className="w-6 h-6" />,
      content: [
        "面部正对镜头，保持自然表情",
        "眼睛平视镜头，不要低头或仰头",
        "面部完整显示在拍摄框架内"
      ]
    },
    {
      title: "拍摄要求",
      icon: <CheckCircle className="w-6 h-6" />,
      content: [
        "面部特征清晰可见，无模糊现象",
        "肤色真实，无过度曝光或偏色",
        "背景简洁，避免复杂背景干扰"
      ]
    }
  ]

  const handleNext = () => {
    if (currentStep < guideSteps.length - 1) {
      setCurrentStep(currentStep + 1)

      // 自动滚动到页面顶部
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      })
    } else {
      onStartCapture()
    }
  }

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)

      // 自动滚动到页面顶部
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      })
    }
  }

  if (!isVisible) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full mx-4 overflow-hidden">
        {/* Header */}
        <div className="bg-green-600 text-white p-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">面象拍摄指导</h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-green-700 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Step indicator */}
          <div className="flex items-center justify-center mb-6">
            {guideSteps.map((_, index) => (
              <div key={index} className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    index <= currentStep
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {index + 1}
                </div>
                {index < guideSteps.length - 1 && (
                  <div
                    className={`w-8 h-1 mx-2 ${
                      index < currentStep ? 'bg-green-600' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Current step content */}
          <div className="text-center mb-6">
            <div className="flex items-center justify-center mb-4">
              <div className="p-3 bg-green-100 rounded-full text-green-600">
                {guideSteps[currentStep].icon}
              </div>
            </div>
            <h4 className="text-xl font-semibold mb-4 text-gray-800">
              {guideSteps[currentStep].title}
            </h4>
            <ul className="space-y-3 text-left">
              {guideSteps[currentStep].content.map((item, index) => (
                <li key={index} className="flex items-start space-x-3">
                  <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                  <span className="text-gray-700">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Sample image placeholder */}
          <div className="mb-6">
            <div className="bg-gray-100 rounded-lg p-4 text-center">
              <div className="w-full h-32 bg-gray-200 rounded-lg flex items-center justify-center mb-2">
                <Camera className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-sm text-gray-600">
                {currentStep === 0 && "准备好拍摄环境和光线"}
                {currentStep === 1 && "正确的面部拍摄姿势"}
                {currentStep === 2 && "标准的面象照片示例"}
              </p>
            </div>
          </div>

          {/* Navigation buttons */}
          <div className="flex justify-between">
            <button
              onClick={handlePrev}
              disabled={currentStep === 0}
              className="px-4 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              上一步
            </button>
            <button
              onClick={handleNext}
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
            >
              <span>
                {currentStep === guideSteps.length - 1 ? '开始拍摄' : '下一步'}
              </span>
              {currentStep === guideSteps.length - 1 && (
                <Camera className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Tips */}
        <div className="bg-yellow-50 border-t border-yellow-200 p-4">
          <div className="flex items-start space-x-2">
            <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-yellow-800">
              <p className="font-medium mb-1">温馨提示：</p>
              <p>拍摄多张照片可以提高诊断准确性，建议从正面和侧面角度拍摄2-3张清晰的面象照片。</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default FacePhotoGuide
