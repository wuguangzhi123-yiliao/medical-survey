import React from 'react'
import Header from './Header'

interface LayoutProps {
  children: React.ReactNode
  title?: string
  subtitle?: string
  showHeader?: boolean
  className?: string
}

const Layout: React.FC<LayoutProps> = ({
  children,
  title,
  subtitle,
  showHeader = true,
  className = '',
}) => {
  return (
    <div className="min-h-screen bg-gray-50">
      {showHeader && (
        <Header title={title} subtitle={subtitle} />
      )}
      
      <main className={`${className}`}>
        {children}
      </main>
    </div>
  )
}

export default Layout
