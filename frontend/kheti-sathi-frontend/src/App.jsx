import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import AppLayout from './components/AppLayout.jsx'
import PublicLayout from './components/PublicLayout.jsx'
import About from './pages/About.jsx'
import Assistant from './pages/Assistant.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Diagnosis from './pages/Diagnosis.jsx'
import Home from './pages/Home.jsx'
import Market from './pages/Market.jsx'
import NotFound from './pages/NotFound.jsx'
import Weather from './pages/Weather.jsx'

function ScrollManager() {
  const { pathname, hash, key } = useLocation()
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1))
    if (target) target.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash, key])
  return null
}

export default function App() {
  return (
    <>
      <ScrollManager />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route element={<AppLayout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="diagnosis" element={<Diagnosis />} />
          <Route path="weather" element={<Weather />} />
          <Route path="market" element={<Market />} />
        </Route>
      </Routes>
    </>
  )
}
