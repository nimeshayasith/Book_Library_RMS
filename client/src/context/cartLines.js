import { request } from '../api/request'

const key = 'leaf.guestCart'

export function readGuest() {
  const raw = localStorage.getItem(key)
  if (!raw) return { items: [] }
  const cart = JSON.parse(raw)
  if (!Array.isArray(cart?.items) || typeof cart.id !== 'string' ||
      !cart.items.every(line => typeof line?.bookId === 'string' && /^[a-f0-9]{24}$/.test(line.bookId) &&
        typeof line.format === 'string' && Number.isSafeInteger(line.quantity) && line.quantity > 0)) {
    throw Error('Invalid guest cart.')
  }
  return cart
}

export function plainLines(lines) {
  return lines.map(({ bookId, format, quantity }) => ({ bookId, format, quantity }))
}

export function storeGuest(lines) {
  if (!lines.length) localStorage.removeItem(key)
  else localStorage.setItem(key, JSON.stringify({ id: crypto.randomUUID(), items: plainLines(lines) }))
}

export function mergeCartLines(saved, guest) {
  const lines = new Map()
  for (const line of [...saved, ...guest]) {
    const key = JSON.stringify([String(line.bookId), line.format])
    const quantity = (lines.get(key)?.quantity ?? 0) + line.quantity
    lines.set(key, { ...line, quantity })
  }
  return [...lines.values()]
}

// Keep only IDs, formats and quantities in storage. Refresh catalog facts on load.
export async function loadDetails(lines) {
  const ids = [...new Set(lines.map(line => line.bookId))]
  const books = new Map(await Promise.all(ids.map(async id => {
    try {
      return [id, await request('/books/' + id)]
    } catch (error) {
      if (error.status === 404) return [id, null]
      throw error
    }
  })))
  return lines.map(line => {
    const book = books.get(line.bookId)
    const edition = book?.formats.find(entry => entry.format === line.format)
    return { ...line, title: book?.title ?? 'Unavailable book', unitFee: book?.unitFee ?? 0,
      availableCopies: edition?.availableCopies ?? 0 }
  })
}
