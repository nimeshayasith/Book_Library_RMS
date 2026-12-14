import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useResource } from '../api/useResource'
import { useCart } from '../context/CartContext'

function OrderSummary({ items, total, dates, estimated = false }) {
  return <div className="summary">
    <h2>Rental summary</h2>
    {items.map(item => <div className="summary-row" key={item.bookId + item.format}>
      <div>
        <strong>{item.title}</strong>
        <p>{item.format} · {item.quantity} × LKR {item.unitFee}</p>
      </div>
      <strong>LKR {item.quantity * item.unitFee}</strong>
    </div>)}
    <div className="summary-row"><strong>Total</strong><strong>LKR {total}</strong></div>
    <p>{estimated && 'Estimated dates · '}Sri Lanka time</p>
    <div className="rental-dates">
      <div>Rental date <strong>{dates.rented}</strong></div>
      <div>Due date <strong>{dates.due}</strong></div>
    </div>
  </div>
}

export function Checkout() {
  const { user, busy, blocked, lines, total, confirmRental, confirming } = useCart()
  const { data: dates, error } = useResource('/orders/preview')
  const [failure, setFailure] = useState('')
  const [orderId, setOrderId] = useState('')

  async function confirm() {
    if (busy || blocked || failure) return
    try {
      const order = await confirmRental()
      setOrderId(order._id)
    } catch (err) {
      setFailure(err.status ? err.message : 'Could not verify the rental. Refresh to check your cart before trying again.')
    }
  }

  if (orderId) return <Navigate to={'/confirmation/' + orderId} replace />
  if (busy && !confirming) return <p role="status">Loading cart…</p>
  if (blocked && !failure) return <Navigate to="/cart" replace />
  return <div className="rental">
    <h1>Checkout</h1>
    <p>{user.name} · {user.email}</p>
    {error && <p role="alert">{error}</p>}
    {dates ? <OrderSummary items={lines} total={total} dates={dates} estimated /> :
      !error && <p role="status">Loading dates…</p>}
    {failure && <p role="alert">{failure}</p>}
    <div className="cart-footer">
      {!confirming && <Link to="/cart">Edit cart</Link>}
      <button onClick={confirm} disabled={!dates || busy || blocked || !!failure}>
        {confirming ? 'Confirming…' : 'Confirm rental'}
      </button>
    </div>
  </div>
}

export function Confirmation() {
  const { id } = useParams()
  const { data: order, error } = useResource('/orders/' + id)
  if (error) return <><p role="alert">{error}</p><Link to="/">Back to catalog</Link></>
  if (!order) return <p role="status">Loading order…</p>
  return <div className="rental">
    <h1>Rental confirmed</h1>
    <p>Order ID <strong>{order._id}</strong></p>
    {order.emailStatus === 'accepted' && <p>The mail server accepted your receipt for delivery.</p>}
    {order.emailStatus === 'failed' && <p role="alert">Your rental is saved. We couldn’t send the receipt. Keep this page for your records.</p>}
    {order.emailStatus === 'unknown' && <p>Receipt delivery status is unavailable.</p>}
    <OrderSummary items={order.items} total={order.totalFee} dates={order.dates} />
    <Link to="/">Back to catalog</Link>
  </div>
}
