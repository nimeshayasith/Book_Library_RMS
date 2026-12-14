import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'

function QuantityControl({ line }) {
  const { change, busy } = useCart()
  const label = line.title + ' ' + line.format
  return <div className="quantity">
    <button aria-label={'Decrease ' + label} disabled={busy || line.quantity <= 1}
      onClick={() => change(line, line.quantity - 1)}>−</button>
    <span>{line.quantity}</span>
    <button aria-label={'Increase ' + label} disabled={busy || line.quantity >= line.availableCopies}
      onClick={() => change(line, line.quantity + 1)}>+</button>
  </div>
}

export default function Cart() {
  const { user, lines, total, busy, error, blocked, loadFailed, change, retry } = useCart()
  const navigate = useNavigate()
  function checkout() {
    if (user) navigate('/checkout')
    else navigate('/login', { state: { from: '/checkout' } })
  }
  return <>
    <h1>Rental cart</h1>
    {busy && <p role="status">Updating cart…</p>}
    {error && <div role="alert">{error} {!loadFailed &&
      <button disabled={busy} onClick={retry}>Retry save</button>}</div>}
    {!lines.length && !busy && !error && <p>Your cart is empty.</p>}
    {lines.map(line => <article className="cart-line" key={line.bookId + line.format}>
      <div>
        <h2>{line.title}</h2>
        <p>{line.format} · LKR {line.unitFee} per copy</p>
        {line.quantity > line.availableCopies && <p role="alert">{line.availableCopies} available. Reduce quantity or remove.</p>}
      </div>
      <QuantityControl line={line} />
      <strong>LKR {line.quantity * line.unitFee}</strong>
      <button className="clear" disabled={busy} onClick={() => change(line, 0)}>Remove</button>
    </article>)}
    <div className="cart-footer">
      <Link to="/">Continue browsing</Link>
      <strong>Total LKR {total}</strong>
      <button disabled={blocked} onClick={checkout}>Proceed to checkout</button>
    </div>
  </>
}

