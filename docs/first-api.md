# Build your first book API

[Back to Leaf Library](../README.md#learn-the-backend-step-by-step)

In this exercise you will build a small working version of the catalog. You can do it with Node.js and a text editor. You do not need React, MongoDB, email credentials or a Leaf Library account.

**Goal:** Ask a server for a book, select a format and get a clear answer about stock. Then replace the temporary data with a read from the real Leaf Library database.

## 1. Make a separate practice folder

Open PowerShell in the Leaf Library root. These commands create a new project under your temporary directory and print its location. Run this block once.

```powershell
$practice = Join-Path $env:TEMP ("leaf-practice-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $practice
Set-Location $practice
Get-Location
npm init -y
npm install express@5
```

Node.js runs JavaScript on your computer. npm installs reusable code called **packages**. Here, npm creates a `package.json` file that lists Express as a dependency. Open the printed folder in your editor. Create a file named `server.mjs` in that folder. The `.mjs` extension lets Node use `import`.

## 2. Make the server answer one question

Type this into `server.mjs` and save it.

```js
import express from 'express'

const app = express()

app.get('/api/books', (req, res) => {
  res.json({ message: 'The library is open' })
})

app.listen(5055, '127.0.0.1', () => {
  console.log('Open http://127.0.0.1:5055/api/books')
})
```

Run the file in the same terminal.

```powershell
node --watch server.mjs
```

Open [the practice catalog](http://127.0.0.1:5055/api/books). You should see `{"message":"The library is open"}`. Keep the terminal running. Node restarts the process when you save changes. Refresh the browser to see the new result.

| Code | Meaning |
| --- | --- |
| `express()` | Creates an application that can receive web requests |
| `app.get('/api/books', ...)` | Registers the function Express will run for a GET request to this path |
| `req` | The incoming request, including the reader’s search options |
| `res` | The response you send back to the reader |
| `res.json(...)` | Converts a JavaScript value to JSON and sends it |
| `app.listen(...)` | Waits for requests on this computer at port 5055 |

## 3. Return data and accept a search

Keep the import, `const app` and `app.listen` lines. **Replace the entire original `app.get` block** with the code below. Registering two handlers for the same path would leave the first one answering your requests.

```js
const books = [
  {
    title: 'A River of Stars',
    formats: [
      { format: 'Paperback', availableCopies: 0 },
      { format: 'Hardcover', availableCopies: 2 }
    ]
  },
  {
    title: 'After the Rain',
    formats: [{ format: 'Paperback', availableCopies: 4 }]
  }
]

app.get('/api/books', (req, res) => {
  const search = String(req.query.search ?? '').trim().toLowerCase()
  const items = books.filter(book => book.title.toLowerCase().includes(search))
  res.json({ items, total: items.length })
})
```

A pair of square brackets holds a **list**. Each pair of braces inside the list describes one **object**, such as a book. The `filter` function keeps the books whose titles contain the search text. The `?? ''` expression uses an empty string when the reader supplies no search term. Every title contains that empty string, so the full list appears.

Try [both books](http://127.0.0.1:5055/api/books) and [only the river book](http://127.0.0.1:5055/api/books?search=RIVER). The part after `?` is a **query string**. Express exposes `search=RIVER` as `req.query.search`.

## 4. Check the right format

Keep the books array. Replace just the `app.get` block again.

```js
app.get('/api/books', (req, res) => {
  const search = String(req.query.search ?? '').trim().toLowerCase()
  const { format, availability } = req.query

  if (format && !['Hardcover', 'Paperback'].includes(format)) {
    return res.status(400).json({ message: 'Choose Hardcover or Paperback.' })
  }

  const items = books.filter(book => {
    if (!book.title.toLowerCase().includes(search)) return false

    return book.formats.some(edition => {
      const rightFormat = !format || edition.format === format
      const enoughStock = availability !== 'available' || edition.availableCopies > 0
      return rightFormat && enoughStock
    })
  })
  res.json({ items, total: items.length })
})
```

`some` asks whether at least one entry passes the test. The two conditions joined by `&&` must both be true for **the same entry**. In *A River of Stars*, the paperback has the right format but no stock. The hardcover has stock but the wrong format. Neither satisfies a request for an available paperback.

| Try this request | Expected answer |
| --- | --- |
| [River, paperback, all stock levels](http://127.0.0.1:5055/api/books?search=river&format=Paperback) | One title, even though its paperback count is zero |
| [River, available paperbacks](http://127.0.0.1:5055/api/books?search=river&format=Paperback&availability=available) | Zero titles and status 200. The question was valid. |
| [River, available hardcovers](http://127.0.0.1:5055/api/books?search=river&format=Hardcover&availability=available) | One title with two hardcovers |
| [Unknown format](http://127.0.0.1:5055/api/books?format=Poster) | Status 400 and a message explaining the two practice formats |

## 5. Replace temporary data with MongoDB

This part is optional. Complete the [database setup and seed steps](../README.md#run-locally) first. The example reads the local demo database on port 27018. If you use Atlas, skip this step and read the linked project files below. Never paste credentials into source code.

Stop the practice process with **Ctrl+C**. In that same practice folder, run `npm install mongoose@9`. Replace the **entire file** with this version.

```js
import express from 'express'
import mongoose from 'mongoose'

const app = express()
await mongoose.connect('mongodb://127.0.0.1:27018/leaf?replicaSet=leafRS&directConnection=true')

const bookSchema = new mongoose.Schema({
  title: String,
  formats: [{ format: String, availableCopies: Number }]
}, { autoCreate: false, autoIndex: false })
const Book = mongoose.model('Book', bookSchema, 'books')

app.get('/api/books', async (req, res) => {
  const { format, availability } = req.query
  const filter = {}
  const edition = {}

  if (format) {
    if (!['Hardcover', 'Paperback', 'E-Book'].includes(format)) {
      return res.status(400).json({ message: 'Unknown format.' })
    }
    edition.format = format
  }
  if (availability === 'available') edition.availableCopies = { $gt: 0 }
  if (Object.keys(edition).length) filter.formats = { $elemMatch: edition }

  const items = await Book.find(filter).select('title formats').sort({ title: 1 }).lean()
  res.json({ items, total: items.length })
})

app.listen(5055, '127.0.0.1', () => {
  console.log('Open http://127.0.0.1:5055/api/books')
})
```

Run `node --watch server.mjs` again. Open [all books](http://127.0.0.1:5055/api/books) and [available paperbacks](http://127.0.0.1:5055/api/books?format=Paperback&availability=available). A fresh catalog contains 20 titles. *A River of Stars* should be missing from the available paperback results.

- `await` waits for a database operation to finish before continuing. The route uses `async` because it waits for the query.
- `Book.find(filter)` asks MongoDB for matching documents. `$gt: 0` means greater than zero. `$elemMatch` applies the conditions to a single format entry, like the earlier `some` call.
- `select` requests the fields this page needs. `lean` returns plain objects for the response. This version focuses on format and stock. It omits the earlier title search.

## 6. Find the same ideas in Leaf Library

Stop the practice server with **Ctrl+C**. Return to the original project folder. Keep the practice files separate from the submission.

| What you wrote | Where to look next |
| --- | --- |
| Database connection and listening port | [server.js](../server/src/server.js) reads the address from the environment and waits for required database structures. |
| Express app | [app.js](../server/src/app.js) connects groups of routes. The prefix `/api` plus the route `/books` forms `/api/books`. |
| Practice schema | [Book.js](../server/src/models/Book.js) adds author, description, category, cover ID and validation. |
| Search and format checks | [catalog.js](../server/src/routes/catalog.js) supports all three formats, searches three fields, validates input and paginates the matches. |
| Opening a URL in the browser | [request.js](../client/src/api/request.js) makes that request from JavaScript. [Catalog.jsx](../client/src/pages/Catalog.jsx) turns the result into book cards. |

Continue with [the full build sequence](../README.md#build-the-full-project-in-this-order) to add accounts, guest carts, checkout and receipts.
