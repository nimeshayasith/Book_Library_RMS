# Leaf Library

**Library & Book Rental Management System** · Centrion Junior MERN Stack Developer assignment

Leaf Library is a book rental app built with MongoDB, Express, React and Node.js. Readers can search 20 sample titles, choose a format and fill a rental cart before signing in. After checkout, they can reopen their confirmation and receive a receipt by email.

**Each copy costs LKR 100 for 14 days.** Checkout is a simulation. The app collects no payment details. All dates use Sri Lanka time (`Asia/Colombo`).

[Run locally](#run-locally) · [Screenshot walkthrough](#screenshot-walkthrough) · [How it works](#how-it-works) · [API](#api) · [Tests](#tests) · [Troubleshooting](#troubleshooting)

![Leaf Library catalog showing the search box, three filters and the first five illustrated book covers](docs/screenshots/catalog.png)

## Run locally

Use the repository root, the folder containing `client/` and `server/`, for all shell commands. The examples use PowerShell. If you downloaded the ZIP, extract it first.

| Requirement | What you need |
| --- | --- |
| Node.js and npm | Tested with Node.js 22.12.0 and npm 10.9.0 |
| MongoDB | A replica set, either on Atlas or locally. Checkout uses transactions, which a standalone MongoDB server cannot run. |
| SMTP | Optional for browsing and checkout. Required to send receipts to an inbox. |
| Microsoft Edge | Only needed for the included browser checks |

### 1. Choose a database

**Using Atlas**

Use a development cluster that supports transactions. Create a database user with read and write access, allow your machine’s IP address and copy the application connection string. Include the database name, for example `leaf`, before the query string. Continue to step 2.

**Using local MongoDB**

Install MongoDB Server and MongoDB Shell. Make sure `mongod` and `mongosh` are on your PATH. Start a single-member replica set in its own terminal and leave it running.

```powershell
New-Item -ItemType Directory -Force .local-db/replica
mongod --dbpath .local-db/replica --bind_ip 127.0.0.1 --port 27018 --replSet leafRS
```

For a **new** local replica set, open another terminal and connect to it.

```powershell
mongosh 'mongodb://127.0.0.1:27018/?directConnection=true'
```

Run this once at the `mongosh` prompt.

```js
rs.initiate({ _id: "leafRS", members: [{ _id: 0, host: "localhost:27018" }] })
```

Wait until `db.hello().isWritablePrimary` returns `true`, then enter `exit`. On later starts, reuse the same data directory and skip initialization.

### 2. Install dependencies and configure the server

```powershell
npm ci --prefix server
npm ci --prefix client
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated value into `JWT_SECRET` in `server/.env`. Keep that file private. The [example configuration](server/.env.example) already points to the local replica set above.

| Variable | Setting |
| --- | --- |
| `PORT` | Express listens on `5000` by default. |
| `CLIENT_ORIGIN` | Use `http://localhost:5173` without a trailing slash. The API checks the browser origin on writes. |
| `MONGODB_URI` | Keep the local default or replace it with your Atlas connection string. |
| `JWT_SECRET` | A private random value of at least 32 characters used to sign login sessions. |
| `SMTP_HOST`, `SMTP_PORT` | Your mail provider’s SMTP server and port. Port 465 uses implicit TLS. |
| `SMTP_USER`, `SMTP_PASS` | Set both if your mail provider requires authentication. |
| `MAIL_FROM` | A sender address your provider permits. |

For a first run without email, leave the mail settings blank. The order will still be saved and the confirmation will explain that the receipt could not be sent. Restart the API after changing the environment file.

### 3. Load the books

```powershell
npm run seed --prefix server
```

A new database should report `Books added: 20`. A second run should report `Books added: 0`. Seeding skips existing title and author pairs, preserving their stock and covers. Keep development dependencies installed for this step.

### 4. Start the app

Run each command in a **separate terminal** and leave both running.

| Terminal | Command | Address |
| --- | --- | --- |
| API | `npm run dev --prefix server` | [Book list as JSON](http://127.0.0.1:5000/api/books) |
| React client | `npm run dev --prefix client` | [Open Leaf Library](http://localhost:5173/) |

Open the React client to start browsing. Vite forwards requests beginning with `/api` to Express. You can create your own account when you reach checkout.

## Screenshot walkthrough

These screenshots follow one rental in a disposable database. The sample account and order ID belong to that run. Use your own account to repeat the steps.

### 1. Find an available format

Search for **river** in the catalog. Choose **Paperback** and **Available**. On a fresh seed, *A River of Stars* disappears because all its paperbacks are out of stock. Switch to **Hardcover** and open **View details**. Two copies are available.

![A River of Stars with Hardcover selected, two copies available and a fee of LKR 100 per copy](docs/screenshots/book-details.png)

### 2. Build a guest cart

Select **Add to cart**, increase the hardcover quantity to two, then choose **Continue browsing**. Add one paperback of *After the Rain*. Refresh the cart to check that all three copies are still there.

![Guest rental cart with two hardcovers for LKR 200 and one paperback for LKR 100, totaling LKR 300](docs/screenshots/cart.png)

### 3. Sign in without losing the cart

Choose **Proceed to checkout**. Log in or select **Create an account**. Either path merges guest items with the account’s saved cart and returns you to checkout after a successful save.

| Log in | Create an account |
| --- | --- |
| ![Login form with email, password and a link to registration](docs/screenshots/login.png) | ![Registration form with name, email and password](docs/screenshots/register.png) |

### 4. Check the dates and confirm

Check the account email, quantities and estimated dates. Two hardcovers and one paperback cost **3 × LKR 100 = LKR 300**. Select **Edit cart** to make changes or **Confirm rental** to place the order.

![Checkout showing the reader, both book formats, the LKR 300 total and the estimated rental and due dates](docs/screenshots/checkout.png)

### 5. Reopen the saved order

Refresh the confirmation page while signed in. The order ID, items, dates and total come from the saved order. The cart is empty, and the two hardcovers are now out of stock. Keep the confirmation link to revisit the rental.

![Saved rental confirmation showing a 14 December rental, 28 December due date, an empty cart and mail server acceptance](docs/screenshots/confirmation.png)

The screenshot shows acceptance by a **local SMTP test receiver**. Inbox delivery was not tested. If email fails, the rental remains valid. Do not place the order again to request a receipt.

### Mobile views

| Browse | Edit quantities | Review the order |
| --- | --- | --- |
| ![Two-column catalog with stacked filters on a phone](docs/screenshots/mobile-catalog.png) | ![Phone cart showing quantity controls and total](docs/screenshots/mobile-cart.png) | ![Phone confirmation with the saved order ID and due date](docs/screenshots/mobile-confirmation.png) |

## How it works

The [React client](client/src/) uses React Router for seven views and plain CSS for desktop, tablet and phone layouts. The [Express server](server/src/server.js) connects to MongoDB before listening. The following table maps the six assignment requirements to the source code and tests.

| Requirement | Implementation | Verification |
| --- | --- | --- |
| Accounts and authentication | [Registration and login](server/src/routes/auth.js) use bcrypt. [JWT middleware](server/src/middleware/auth.js) verifies protected requests. | [Account tests](server/tests/accounts.test.js) |
| Book catalog | The [seed array](server/seed/books.js) includes a novel, biography, textbook, comic and self-help book. The [seed script](server/seed/seed.js) uploads covers through Multer to GridFS. | [Catalog and cover tests](server/tests/catalog.test.js) |
| Search, filters and pagination | The [catalog API](server/src/routes/catalog.js) combines search with category, format and availability. The [catalog page](client/src/pages/Catalog.jsx) keeps filters and page numbers in the URL. | [Catalog browser checks](server/checks/catalog.js) |
| Rental cart | The [cart page](client/src/pages/Cart.jsx) supports quantity changes and removal. The [cart API](server/src/routes/cart.js) validates and saves each reader’s items. | [Cart tests](server/tests/cart.test.js) |
| Checkout and rental orders | The [checkout service](server/src/services/checkout.js) saves the reader, books, formats, quantities, total and dates in an [order](server/src/models/Order.js). | [Order tests](server/tests/orders.test.js) |
| Confirmation email | [Nodemailer](server/src/services/receipt.js) sends the account email a receipt with the order ID, titles, formats, quantities, total, rental date and due date. | [Receipt and SMTP failure tests](server/tests/orders.test.js) |

**Cover storage.** The project includes 20 fictional titles and original geometric covers. A seed-only Multer handler accepts one JPEG or PNG up to 512 KiB, Sharp validates it and GridFS stores it. The app streams images from MongoDB.

**Accounts.** Registration stores a bcrypt password hash. Login sets a one-hour JWT in an HTTP-only, SameSite=Lax cookie. The cookie uses Secure when the configured client origin is HTTPS. Only the account that created an order can retrieve it.

**Cart merging.** Guests keep book IDs, formats and quantities in localStorage. Signed-in readers keep their carts in MongoDB. The [merge helper](client/src/context/cartLines.js) groups entries by book ID and format. For example, one saved paperback plus two guest paperbacks and one guest hardcover become three paperbacks and one hardcover, subject to stock. A successful save clears guest storage. A failed merge leaves the proposed cart editable and blocks checkout.

### Follow a checkout through the backend

Start with **Confirm rental** in [the checkout page](client/src/pages/Rental.jsx). The browser sends `POST /api/orders` with an empty object. The following files show where each decision is made.

1. [app.js](server/src/app.js) mounts the orders router. [requireUser](server/src/middleware/auth.js) verifies the session and loads the reader. The [orders route](server/src/routes/orders.js) passes the authenticated user ID to `checkout`.
2. [saveRental](server/src/services/checkout.js) opens a transaction and reads the saved cart again. Adding a book to the cart did not reserve stock.
3. In that same file, `rentCopies` checks the format and quantity while decrementing stock. If the second title is unavailable, throwing an error also reverses the first decrement. The cart remains available for editing.
4. [Rental rules](server/src/services/rental.js) supply the fee and dates. The transaction saves the [order](server/src/models/Order.js) and clears the cart together. Each order line keeps the title and fee charged at checkout.
5. After commit, [sendReceipt](server/src/services/receipt.js) builds the email from the saved order. A failed send changes the receipt status and leaves the rental in place.

To see these rules in action, run `npm test --prefix server -- tests/orders.test.js`. The [order tests](server/tests/orders.test.js) cover two formats of one title, rollback, concurrent requests, order ownership and email failure.

**Scope.** The project covers browsing through confirmation. It has no real payments, returns, fines or automatic restocking. The due date is recorded for the reader.

## API

All paths below start with `/api`. Signed-in requests use the session cookie.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /auth/register` | Public | Create an account with name, email and password, then sign in |
| `POST /auth/login` | Public | Sign in with email and password |
| `GET /auth/session` | Public | Restore the current user or return `{"user":null}` for a guest |
| `GET /auth/me` | Signed in | Return the current user’s ID, name and email |
| `POST /auth/logout` | Public | Clear the session cookie |
| `GET /books` | Public | Search, filter and paginate titles |
| `GET /books/:id` | Public | Read the description, formats, stock and fee |
| `GET /covers/:id` | Public | Stream a cover by its GridFS file ID |
| `GET /cart` | Signed in | Read the saved cart |
| `PUT /cart` | Signed in | Replace all saved cart items |
| `GET /orders/preview` | Signed in | Get estimated rental and due dates |
| `POST /orders` | Signed in | Rent the saved cart using server-calculated amounts |
| `GET /orders/:id` | Order owner | Read a saved confirmation and receipt status |

### Catalog query

```http
GET /api/books?search=river&category=Fiction&format=Hardcover&availability=available&page=1&limit=10
```

- `search` matches literal text in the title, author or description, ignoring case.
- `category` accepts `Fiction`, `Non-Fiction`, `Academic` or `Comics`.
- `format` accepts `Hardcover`, `Paperback` or `E-Book`. With `availability=available`, the selected format must have stock. The default `all` includes unavailable titles.
- Results are sorted by title and ID. Page numbering starts at 1. The default is 10 titles per page and the maximum is 50.

### Cart request

For `PUT /api/cart`, replace the placeholder with a book’s `_id` from `GET /api/books`.

```json
{
  "items": [
    { "bookId": "<book ID>", "format": "Hardcover", "quantity": 2 }
  ]
}
```

Send `{"items":[]}` to clear the cart. During a merge, the client includes a `guestCart` UUID so it can recognize a completed save after a lost response. Send `{}` to `POST /api/orders`. The server derives the user, items, fees and dates.

Errors include a JSON `message`. Common responses are `400` for invalid input, `401` for a missing or expired session, `403` for a rejected browser origin, `404` for a missing or inaccessible record and `409` for duplicate registration or a stock conflict.

## Tests

Run these commands from the repository root.

| Command | What it checks |
| --- | --- |
| `npm test --prefix server` | Vitest and Supertest exercise accounts, seeding, cover bytes, search, pagination, cart isolation, checkout, rollback, concurrent requests and receipt contents. |
| `npm run build --prefix client` | Vite creates the production bundle in `client/dist/`. |
| `node server/checks/catalog.js` | Edge checks the running app at desktop, tablet and phone widths. Start both servers with fresh seed data first. |
| `node server/checks/cart.js` | Edge exercises cart merging, retries, stock conflicts and confirmation in an isolated app. Build the client first. |

The API tests and isolated cart check use disposable MongoDB replica sets. They do not use the application database. The first run can download over 900 MB on Windows. To reuse an installed MongoDB binary, run `$env:MONGOMS_SYSTEM_BINARY = (Get-Command mongod).Source` before testing. For request checks without a database, run `npm test --prefix server -- tests/requests.test.js`.

### Verified on 14 December 2026

- Both clean installs and the client production build passed. The [isolated test setup](server/tests/database.js) used MongoDB 8.3.16. Two seed runs added 20 titles and then zero.
- **20 automated tests passed** after the backend review, including checks for malformed session and guest cart IDs, missing token expiry and separate stock counts for two formats of one title.
- Edge passed catalog checks at 1366, 820 and 375 pixels, plus cart and checkout checks at 1366 and 375 pixels. Tests included keyboard focus, long titles, a lost merge response and an unavailable second book.
- A clean-copy demo on ports 5001 and 5174 saved one LKR 200 rental for two hardcovers. The separate screenshot walkthrough saved a three-copy LKR 300 rental. A local SMTP receiver accepted one matching receipt in each run.
- External SMTP and inbox delivery remain unverified. To check them, configure an approved sender and test inbox, restart the API, rent a book and compare the received email with the saved confirmation.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Database startup fails | Confirm MongoDB is running, the database URI is correct and the replica set has a writable primary. For Atlas, check network access and database credentials. |
| Catalog is empty | Run the seed command against the same database as the API. Clear any active catalog filters. |
| Browsing works but checkout requires a replica set | Check that the API connects to the initialized replica set. The local example uses port `27018`. |
| A cart cannot be saved | Read the affected title and format, reduce the quantity or remove the line, then retry. |
| The rental is saved but email failed | Check the SMTP settings and sender address. Keep the existing order confirmation. |
| A default port is busy | For API port `5001`, set `PORT=5001` in `server/.env` and `$env:LEAF_API_PORT='5001'` in the client terminal. For web port `5174`, run `npm run dev --prefix client -- --port 5174` and set `CLIENT_ORIGIN=http://localhost:5174` in `server/.env`. Restart both processes. Set the same `CLIENT_ORIGIN` in the catalog check terminal if the web port changed. |
