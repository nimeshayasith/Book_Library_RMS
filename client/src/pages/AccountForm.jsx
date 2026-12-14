import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { request } from '../api/request'

export default function AccountForm({ register, onSuccess }) {
  const { state } = useLocation()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const action = register ? 'Create account' : 'Log in'

  async function submit(event) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    try {
      onSuccess(await request(register ? '/auth/register' : '/auth/login', fields))
    } catch (err) {
      setError(err.status ? err.message : 'Connection failed. Please try again.')
      setPending(false)
    }
  }

  return <section>
    <h1>{action}</h1>
    <form onSubmit={submit}>
      {register && <label>Name<input name="name" autoComplete="name" maxLength={100} required /></label>}
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" minLength={8}
        autoComplete={register ? 'new-password' : 'current-password'} required /></label>
      {register && <small>Use at least 8 characters.</small>}
      {error && <p role="alert">{error}</p>}
      <button disabled={pending}>{pending ? 'Please wait…' : action}</button>
    </form>
    <p>{register ? <>Already registered? <Link to="/login" state={state}>Log in</Link></> :
      <>New to Leaf Library? <Link to="/register" state={state}>Create an account</Link></>}</p>
  </section>
}
