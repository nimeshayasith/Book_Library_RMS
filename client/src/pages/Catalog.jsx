import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useResource } from '../api/useResource'
import BookCard from '../components/BookCard'

export default function Catalog() {
  const [params, setParams] = useSearchParams()
  const query = params.toString()
  const { data, error } = useResource('/books?' + query)
  const [options, setOptions] = useState({ categories: [], formats: [] })
  useEffect(() => {
    if (data) setOptions({ categories: data.categories, formats: data.formats })
  }, [data])

  function update(key, value) {
    const next = new URLSearchParams(params)
    next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key === 'search' })
    if (key === 'page') window.scrollTo(0, 0)
  }

  const format = params.get('format')
  const start = data && (data.page - 1) * data.limit
  const pages = data && Math.ceil(data.total / data.limit)
  return <>
    <h1>Book catalog</h1>
    <div className="filters">
      <input type="search" aria-label="Search books" maxLength={200}
        placeholder="Search by title, author or description"
        value={params.get('search') || ''} onChange={event => update('search', event.target.value)} />
      <select aria-label="Category" value={params.get('category') || ''} onChange={event => update('category', event.target.value)}>
        <option value="">All categories</option>
        {options.categories.map(value => <option key={value}>{value}</option>)}
      </select>
      <select aria-label="Format" value={format || ''} onChange={event => update('format', event.target.value)}>
        <option value="">All formats</option>
        {options.formats.map(value => <option key={value}>{value}</option>)}
      </select>
      <select aria-label="Availability" value={params.get('availability') || ''} onChange={event => update('availability', event.target.value)}>
        <option value="">All availability</option>
        <option value="available">Available</option>
      </select>
    </div>
    <div className="results">
      {error ? <p role="alert">{error}</p> :
        <p role="status">{!data ? 'Loading books…' : !data.items.length ? 'No books found on this page.' :
          'Showing ' + (start + 1) + '–' + (start + data.items.length) + ' of ' + data.total + (data.total === 1 ? ' book' : ' books')}</p>}
      {query && <button className="clear" onClick={() => setParams({})}>Clear filters</button>}
      {error && <button onClick={() => window.location.reload()}>Retry</button>}
    </div>
    {data && <>
      <div className="grid">
        {data.items.map(book => <BookCard key={book._id} book={book} format={format} query={query} />)}
      </div>
      {pages > 1 && data.page <= pages && <nav aria-label="Pagination">
        <button disabled={data.page === 1} onClick={() => update('page', data.page - 1)}>Previous</button>
        <span>Page {data.page} of {pages}</span>
        <button disabled={data.page === pages} onClick={() => update('page', data.page + 1)}>Next</button>
      </nav>}
    </>}
  </>
}
