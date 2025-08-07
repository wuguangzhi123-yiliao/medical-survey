import React from 'react'
import { Camera, FileText } from 'lucide-react'

interface HeaderProps {
  title?: string
  subtitle?: string
  showLogo?: boolean
}

const Header: React.FC<HeaderProps> = ({
  title = '问卷拍照应用',
  subtitle = '用照片记录反馈',
  showLogo = true,
}) => {
  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo and title */}
          <div className="flex items-center space-x-3">
            {showLogo && (
              <div className="flex items-center space-x-2">
                <div className="relative">
                  <Camera className="w-8 h-8 text-primary-600" />
                  <FileText className="w-4 h-4 text-primary-400 absolute -bottom-1 -right-1" />
                </div>
              </div>
            )}
            <div>
              <h1 className="text-lg font-semibold text-gray-900 sm:text-xl">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-gray-500 hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>


        </div>
      </div>
    </header>
  )
}

export default Header
