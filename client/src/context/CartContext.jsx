import { createContext, useContext, useEffect, useState } from 'react'
import { request } from '../api/request'
import { readGuest, storeGuest, plainLines, mergeCartLines, loadDetails } from './cartLines'

const CartContext = createContext(null)
export const useCart = () => useContext(CartContext)

export function CartProvider({ user, children }) {
  const [lines, setLines] = useState([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [guestId, setGuestId] = useState()
  const [confirming, setConfirming] = useState(false)

  async function confirmRental() {
    setConfirming(true)
    try {
      const order = await request('/orders', {})
      setLines([])
      return order
    } catch (err) {
      if (err.status === 409) {
        // Another reader may have rented the last copy since the cart was saved.
        try {
          setLines(await loadDetails(lines))
        } catch {
          setError('Stock changed. Refresh to check availability.')
        }
      }
      throw err
    } finally {
      setConfirming(false)
    }
  }

  async function save(next, mergeId = guestId) {
    setBusy(true)
    setError('')
    // Keep the proposed lines editable on conflict. Retry sends the same replacement.
    setLines(next)
    try {
      if (user) {
        await request('/cart', { items: plainLines(next), guestCart: mergeId }, 'PUT')
        if (mergeId && readGuest().id === mergeId) storeGuest([])
        setGuestId(undefined)
      } else {
        storeGuest(next)
      }
    } catch (err) {
      setError(err.status ? err.message : 'Cart changes could not be saved. Please retry.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    let active = true
    async function restore() {
      const guest = readGuest()
      const saved = user ? await request('/cart') : { items: [] }
      // A previous save may have committed just before a refresh interrupted its response.
      const needsMerge = user && guest.id && guest.id !== saved.lastGuestCart
      let proposed = user ? saved.items : guest.items
      if (needsMerge) proposed = mergeCartLines(saved.items, guest.items)
      const restored = await loadDetails(proposed)
      if (!active) return
      if (needsMerge) {
        setGuestId(guest.id)
        await save(restored, guest.id)
      } else {
        if (user && guest.id && readGuest().id === guest.id) storeGuest([])
        setLines(restored)
        setBusy(false)
      }
    }
    restore().catch(() => {
      if (!active) return
      setLoadFailed(true)
      setBusy(false)
      setError('Could not load the cart. Refresh to retry.')
    })
    return () => { active = false }
  }, [user])

  function change(line, quantity) {
    if (busy || loadFailed) return
    if (quantity === 0) return save(lines.filter(item => item !== line))
    return save(lines.map(item => item === line ? { ...item, quantity } : item))
  }

  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const total = lines.reduce((sum, line) => sum + line.quantity * line.unitFee, 0)
  const blocked = busy || !!error || !count || lines.some(line => line.quantity > line.availableCopies)
  const value = { user, lines, count, total, busy: busy || confirming, error, blocked, loadFailed, change,
    confirmRental, confirming,
    retry: () => save(lines), add: line => save(mergeCartLines(lines, [line])) }
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
