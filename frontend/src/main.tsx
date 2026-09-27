import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AppShell, RequireAuth } from './components/Shell'
import { AuthProvider } from './lib/auth'
import { Login, Signup } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import NewIdea from './pages/NewIdea'
import Report from './pages/Report'
import './index.css'

function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-24 sm:px-8">
      <h1 className="text-[3.4rem] font-extrabold">This page doesn’t exist.</h1>
      <p className="mt-3 text-ink-2">The link may be old, or the evaluation may have been deleted.</p>
      <Link to="/" className="btn btn-primary mt-8">
        Go to the home page
      </Link>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route
            path="/app"
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="new" element={<NewIdea />} />
            <Route path="ideas/:id" element={<Report />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
