import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { CartProvider, useCart } from './context/CartContext'
import Cart from './pages/Cart'
import { Checkout, Confirmation } from './pages/Rental'
import { request } from './api/request'
import AccountForm from './pages/AccountForm'
import Catalog from './pages/Catalog'
import BookDetails from './pages/BookDetails'
import './style.css'

function AccountLinks({ logout }) {
  const { user, count, busy, error } = useCart()
  return <div className="account-links">
    <Link to="/cart">Rental cart ({count}){error && ' ⚠'}</Link>
    {user ? <button disabled={busy} onClick={logout}>Log out</button> : <Link className="login" to="/login">Log in</Link>}
  </div>
}

function CartNotice() {
  const { error } = useCart()
  const { pathname } = useLocation()
  if (!error || pathname === '/cart') return null
  return <p role="alert">{error} <Link to="/cart">Review cart</Link></p>
}

function App() {
  const location = useLocation()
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
    const from = location.state?.from
    const destination = from === '/checkout' || /^\/confirmation\/[a-f0-9]{24}$/i.test(from) ? from : '/'
    return user ? <Navigate to={destination} replace /> :
      <AccountForm key={String(register)} register={register} onSuccess={account => {
        setError('')
        setUser(account)
      }} />
  }

  function protectedPage(page) {
    return user ? page : <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (loading) return <main role="status">Loading…</main>
  if (error && !user) return <main role="alert">{error}</main>
  return <CartProvider user={user} key={user?.id ?? 'guest'}>
    <header>
      <Link className="brand" to="/">
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M16 9Q10 5 3 6v18q7-1 13 3 6-4 13-3V6q-7-1-13 3v18" />
        </svg>
        Leaf Library
      </Link>
      <AccountLinks logout={logout} />
    </header>
    <main>
      {error && <p role="alert">{error}</p>}
      <CartNotice />
      <Routes>
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={protectedPage(<Checkout />)} />
        <Route path="/confirmation/:id" element={protectedPage(<Confirmation />)} />
        <Route path="/" element={<Catalog />} />
        <Route path="/books/:id" element={<BookDetails />} />
        <Route path="/login" element={accountPage(false)} />
        <Route path="/register" element={accountPage(true)} />
      </Routes>
    </main>
  </CartProvider>
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>)
