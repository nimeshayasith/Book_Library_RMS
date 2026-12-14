import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import { request } from './api/request'
import AccountForm from './pages/AccountForm'
import Catalog from './pages/Catalog'
import BookDetails from './pages/BookDetails'
import './style.css'

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    request('/auth/session').then(session => setUser(session.user)).catch(() => {
      setError('Could not restore your session. Refresh to retry.')
    }).finally(() => setLoading(false))
  }, [])

  async function logout() {
    try {
      await request('/auth/logout', {})
      setUser(null)
      setError('')
    } catch {
      setError('Could not log out. Please try again.')
    }
  }

  function accountPage(register) {
    return user ? <Navigate to="/" replace /> :
      <AccountForm key={String(register)} register={register} onSuccess={account => {
        setError('')
        setUser(account)
      }} />
  }

  return <>
    <header>
      <Link className="brand" to="/">
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M16 9Q10 5 3 6v18q7-1 13 3 6-4 13-3V6q-7-1-13 3v18" />
        </svg>
        Leaf Library
      </Link>
      {!loading && (user ? <button onClick={logout}>Log out</button> : <Link className="login" to="/login">Log in</Link>)}
    </header>
    <main>
      {error && <p role="alert">{error}</p>}
      {loading ? <p role="status">Loading…</p> :
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/books/:id" element={<BookDetails />} />
          <Route path="/login" element={accountPage(false)} />
          <Route path="/register" element={accountPage(true)} />
        </Routes>}
    </main>
  </>
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>)
