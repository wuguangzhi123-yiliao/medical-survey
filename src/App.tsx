import React from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Layout from './components/ui/Layout'
import SurveyForm from './components/survey/SurveyForm'

function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<SurveyForm />} />
        </Routes>
      </Layout>
    </Router>
  )
}

export default App
