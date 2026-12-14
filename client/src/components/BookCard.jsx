import { Link } from 'react-router-dom'

export function stock(count) {
  if (!count) return 'Out of stock'
  return count + (count === 1 ? ' copy available' : ' copies available')
}

export default function BookCard({ book, format, query }) {
  const editions = book.formats.filter(entry => !format || entry.format === format)
  const count = editions.reduce((sum, entry) => sum + entry.availableCopies, 0)
  const url = '/books/' + book._id + (format ? '?format=' + encodeURIComponent(format) : '')
  return <article className="card">
    <img src={'/api/covers/' + book.coverFileId} alt={book.title + ' cover'} />
    <h2>{book.title}</h2>
    <p>{book.author}</p>
    <div className="availability">
      <p>{editions.map(entry => entry.format).join(' · ')}</p>
      <strong className={count ? 'available' : 'empty'}>
        {stock(count)}{count > 0 && editions.length > 1 && ' in total'}
      </strong>
    </div>
    <Link className="outline" to={url} state={{ query }} aria-label={'View details for ' + book.title}>
      View details
    </Link>
  </article>
}
