import React, { useState, useEffect } from 'react'
import AdminLogin from './AdminLogin'
import SurveyViewer from './SurveyViewer'

const AdminApp: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  // 检查是否已登录
  useEffect(() => {
    const checkAuth = () => {
      const authToken = localStorage.getItem('admin_auth_token')
      const authExpiry = localStorage.getItem('admin_auth_expiry')

      if (authToken && authExpiry) {
        const now = Date.now()
        if (now < parseInt(authExpiry)) {
          setIsAuthenticated(true)
        } else {
          // Token过期，清除
          localStorage.removeItem('admin_auth_token')
          localStorage.removeItem('admin_auth_expiry')
        }
      }

      setIsLoading(false)
    }

    checkAuth()
  }, [])

  const handleLogin = (credentials: { username: string; password: string }) => {
    // 简单的登录验证
    if (credentials.username === 'admin' && credentials.password === 'admin123') {
      const token = btoa(JSON.stringify({ username: credentials.username, timestamp: Date.now() }))
      const expiry = Date.now() + 24 * 60 * 60 * 1000 // 24小时后过期

      localStorage.setItem('admin_auth_token', token)
      localStorage.setItem('admin_auth_expiry', expiry.toString())

      setIsAuthenticated(true)
      return true
    }
    return false
  }

  const handleLogout = () => {
    localStorage.removeItem('admin_auth_token')
    localStorage.removeItem('admin_auth_expiry')
    setIsAuthenticated(false)
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">加载中...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <AdminLogin onLogin={handleLogin} />
  }

  return <SurveyViewer onLogout={handleLogout} />
}

export default AdminApp
