export async function request(path, data, method = 'POST') {
  const response = await fetch('/api' + path, data === undefined ? {} : {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (response.status === 204) return
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) {
    const error = new Error(body?.message || 'Unable to reach the library. Please try again.')
    error.status = response.status
    throw error
  }
  return body
}
