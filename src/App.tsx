import React from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Layout from './components/ui/Layout'
import SurveyForm from './components/survey/SurveyForm'
import AdminApp from './components/admin/AdminApp'

function App() {
  // 检查管理模式
  const isAdminMode = window.location.pathname.startsWith('/admin')

  if (isAdminMode) {
    return <AdminApp />
  }

  return (
    <Router>
      <Layout showHeader={false}>
        <Routes>
          <Route path="/" element={<SurveyForm />} />
          <Route path="/admin/*" element={<AdminApp />} />
        </Routes>
      </Layout>
    </Router>
  )
}

export default App
