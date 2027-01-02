import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './AuthContext'
import AuthPage from './AuthPage'
import Dashboard from './Dashboard'
import Home from './Home'
import { Explore, PublicStory, TravelerPage } from './PublicStories'
import TripDetails from './TripDetails'
import './styles.css'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/forgot-password" element={<AuthPage key="forgot" mode="forgot" />} />
          <Route path="/reset-password" element={<AuthPage key="reset" mode="reset" />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/travelers/:travelerId" element={<TravelerPage />} />
          <Route path="/stories/:tripId" element={<PublicStory />} />
          <Route path="/trips/:tripId" element={<TripDetails />} />
          <Route
            path="*"
            element={
              <main className="closing">
                <p className="eyebrow">Page not found</p>
                <h1 className="serif">This path doesn't lead anywhere.</h1>
                <Link className="button" to="/">Return home <span aria-hidden="true">→</span></Link>
              </main>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
