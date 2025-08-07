import React from 'react'
import { Check } from 'lucide-react'

interface ProgressStep {
  id: string
  title: string
  completed: boolean
  current: boolean
}

interface ProgressIndicatorProps {
  steps: ProgressStep[]
  className?: string
}

const ProgressIndicator: React.FC<ProgressIndicatorProps> = ({
  steps,
  className = '',
}) => {
  return (
    <div className={`${className}`}>
      {/* Mobile progress bar */}
      <div className="sm:hidden">
        <div className="flex justify-between text-sm text-gray-600 mb-2">
          <span>进度</span>
          <span>
            {steps.filter(s => s.completed).length + (steps.find(s => s.current) ? 1 : 0)} / {steps.length}
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-primary-600 h-2 rounded-full transition-all duration-300"
            style={{
              width: `${((steps.filter(s => s.completed).length + (steps.find(s => s.current) ? 1 : 0)) / steps.length) * 100}%`,
            }}
          />
        </div>
      </div>

      {/* Desktop step indicator */}
      <div className="hidden sm:block">
        <nav aria-label="Progress">
          <ol className="flex items-center">
            {steps.map((step, stepIdx) => (
              <li
                key={step.id}
                className={`relative ${
                  stepIdx !== steps.length - 1 ? 'pr-8 sm:pr-20' : ''
                }`}
              >
                {/* Connector line */}
                {stepIdx !== steps.length - 1 && (
                  <div
                    className="absolute inset-0 flex items-center"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-0.5 w-full ${
                        step.completed ? 'bg-primary-600' : 'bg-gray-200'
                      }`}
                    />
                  </div>
                )}

                {/* Step indicator */}
                <div className="relative flex items-center justify-center">
                  {step.completed ? (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600">
                      <Check className="h-5 w-5 text-white" />
                    </div>
                  ) : step.current ? (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-primary-600 bg-white">
                      <div className="h-2.5 w-2.5 rounded-full bg-primary-600" />
                    </div>
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-gray-300 bg-white">
                      <div className="h-2.5 w-2.5 rounded-full bg-transparent" />
                    </div>
                  )}
                </div>

                {/* Step title */}
                <div className="absolute top-10 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
                  <span
                    className={`text-xs font-medium ${
                      step.completed || step.current
                        ? 'text-primary-600'
                        : 'text-gray-500'
                    }`}
                  >
                    {step.title}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </div>
  )
}

export default ProgressIndicator
