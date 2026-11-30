import { useEffect } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import SiteLayout from './components/SiteLayout'
import Home from './pages/Home'
import Clinics from './pages/Clinics'
import Lab from './pages/Lab'
import Radiology from './pages/Radiology'
import About from './pages/About'
import Contact from './pages/Contact'
import Book from './pages/Book'
import Portal from './pages/Portal'
import Staff from './pages/Staff'

export default function App() {
  useEffect(() => {
    document.documentElement.lang = 'ar'
    document.documentElement.dir = 'rtl'
  }, [])

  return (
    <HashRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/clinics" element={<Clinics />} />
          <Route path="/lab" element={<Lab />} />
          <Route path="/radiology" element={<Radiology />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/book" element={<Book />} />
          <Route path="/portal" element={<Portal />} />
        </Route>
        <Route path="/staff" element={<Staff />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
