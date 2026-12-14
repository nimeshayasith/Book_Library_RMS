import { useEffect } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useResource } from '../api/useResource'
import { stock } from '../components/BookCard'

export default function BookDetails() {
  const { id } = useParams()
  const { lines, add, busy, error: cartError } = useCart()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const { data: book, error } = useResource('/books/' + id)
  useEffect(() => { window.scrollTo(0, 0) }, [id])
  const selected = book && (book.formats.find(entry => entry.format === params.get('format')) ||
    book.formats.find(entry => entry.availableCopies > 0) || book.formats[0])

  const inCart = lines.find(line => line.bookId === id && line.format === selected?.format)?.quantity ?? 0
  function addBook() {
    add({ bookId: book._id, title: book.title, unitFee: book.unitFee, ...selected, quantity: 1 })
    navigate('/cart')
  }

  return <>
    <Link to={state?.query ? '/?' + state.query : '/'}>← Back to catalog</Link>
    {error ? <p role="alert">{error}</p> : !book ? <p role="status">Loading book…</p> :
      <article className="detail">
        <img src={'/api/covers/' + book.coverFileId} alt={book.title + ' cover'} />
        <div>
          <small>{book.category}</small>
          <h1>{book.title}</h1>
          <p>By {book.author}</p>
          <p>{book.description}</p>
          {book.formats.length > 1 ?
            <label>Format
              <select value={selected.format} onChange={event => setParams({ format: event.target.value }, { replace: true, state })}>
                {book.formats.map(entry => <option key={entry.format}>{entry.format}</option>)}
              </select>
            </label> : <p>{selected.format}</p>}
          <p role="status" className={selected.availableCopies ? 'available' : 'empty'}>{stock(selected.availableCopies)}</p>
          <p>LKR {book.unitFee} per copy</p>
          <button disabled={busy || !!cartError || inCart >= selected.availableCopies} onClick={addBook}>Add to cart</button>
          {inCart > 0 && <p>{inCart} in your cart</p>}
        </div>
      </article>}
  </>
}
