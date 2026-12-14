# Leaf Library

**Library & Book Rental Management System** · Centrion Junior MERN Stack Developer assignment

Leaf Library is a book rental app built with MongoDB, Express, React and Node.js. Readers can search 20 sample titles, choose a format and fill a rental cart before signing in. After checkout, they can reopen their confirmation and receive a receipt by email.

**Each copy costs LKR 100 for 14 days.** Checkout is a simulation. The app collects no payment details. All dates use Sri Lanka time (`Asia/Colombo`).

[Run locally](#run-locally) · [Architecture](#system-architecture) · [Rental workflow](#complete-rental-workflow) · [Learn the backend](#learn-the-backend-step-by-step) · [Screenshots](#screenshot-walkthrough) · [API](#api) · [Tests](#tests) · [Troubleshooting](#troubleshooting)

**New to backend development?** Start with the [architecture diagram](#system-architecture). Then [write your first book API](docs/first-api.md) or [run the complete app](#run-locally) and watch a request travel from React to MongoDB.

![Leaf Library catalog showing the search box, three filters and the first five illustrated book covers](docs/screenshots/catalog.png)

## System architecture

When you click **View details**, the browser needs a title, a cover and the number of available copies. React draws the page. The backend looks up the book and sends those facts back. The same backend serves every reader, so it also decides who can rent the last copy.

![Leaf Library architecture. The React browser calls Express through Vite. Express reads and writes MongoDB, streams GridFS covers and sends receipts through SMTP. A separate seed script loads books and covers.](docs/diagrams/architecture.png)

[Open the full-size architecture image](docs/diagrams/architecture.png) · [Editable SVG](docs/diagrams/architecture.svg)

### Read the diagram from the browser down

| Part | What it means | What it does here |
| --- | --- | --- |
| **Frontend** | The code running in the reader’s browser | [React](client/src/main.jsx) displays seven pages. React Router chooses a page from the address, such as `/cart`. |
| **Request and response** | A question sent to the server and the answer it returns | [The HTTP client](client/src/api/request.js) calls `fetch`. In development, [Vite](client/vite.config.js) forwards `/api` requests from port 5173 to port 5000. A port identifies which running program should receive the request. |
| **Backend** | The code that every reader’s browser calls | Node.js runs JavaScript on the server. [Express](server/src/app.js) matches a method and path such as `GET /api/books` to a function called a **route handler**. |
| **Middleware** | A function that runs before a route handler | Express reads JSON and cookies. On protected routes, [requireUser](server/src/middleware/auth.js) checks the login and either continues or returns `401`. |
| **Services** | Functions that implement the library’s rules | [Cart validation](server/src/services/cart.js) checks quantities. [Checkout](server/src/services/checkout.js) checks stock again, calculates the total and saves the order. |
| **Database** | Storage shared by all readers that survives a server restart | MongoDB stores records called **documents**. Mongoose lets the server describe and query them using JavaScript. A **schema** defines the fields and rules for each kind of record. |
| **Email** | A separate delivery step | [Nodemailer](server/src/services/receipt.js) submits the saved receipt to a mail server using SMTP, the protocol for sending email. |

### Where the data lives

Each MongoDB document has an `_id`. A field such as `bookId` stores that identifier so another record can point to the same book. A **collection** groups documents of the same kind.

| Location | Contents | Why it lives there |
| --- | --- | --- |
| Browser `localStorage` | Guest cart ID plus book IDs, formats and quantities | A guest can refresh the page before signing in. A different device has its own storage. |
| Browser cookie `session` | A signed token that identifies the account for one hour | The browser sends it automatically. The app can restore a session without saving a password in React. |
| [users](server/src/models/User.js) | Name, normalized email, password hash, saved cart and last merged guest cart ID | A signed-in reader can retrieve the cart on another device. |
| [books](server/src/models/Book.js) | Title, author, description, category, cover ID and a list of formats with stock | A single title can have zero paperbacks and two hardcovers. |
| [GridFS](server/src/services/covers.js) | File information in `covers.files` and the image bytes in `covers.chunks` | A book’s `coverFileId` identifies the image that Express streams to the browser. |
| [orders](server/src/models/Order.js) | Reader ID, book IDs, titles, formats, quantities, fees, dates and email status | Each order keeps the title and price agreed at checkout, even if the catalog changes later. |

**Two paths into the database.** During setup the [seed script](server/seed/seed.js) loads books and cover files. During normal use the Express API handles requests. The browser never needs the MongoDB password, signing secret or email credentials. Those settings stay in `server/.env`.

## Complete rental workflow

The example uses the same books as the screenshots. Start with a fresh catalog and an empty account. A guest rents two hardcover copies of *A River of Stars* and one paperback of *After the Rain*.

![Eight rental steps from choosing a format and saving the guest cart to signing in, merging, checking out, committing the order, sending email and loading the confirmation.](docs/diagrams/workflow.png)

[Open the full-size workflow image](docs/diagrams/workflow.png) · [Editable SVG](docs/diagrams/workflow.svg)

### What changes when the reader confirms?

| Data | Before confirmation | After a successful rental |
| --- | --- | --- |
| *A River of Stars* · Hardcover | 2 available | 0 available |
| *A River of Stars* · Paperback | 0 available | 0 available, unchanged |
| *After the Rain* · Paperback | 4 available | 3 available |
| Signed-in cart | 2 titles, 3 copies | Empty |
| New order | None | 1 order for **LKR 300**, due 14 days later |

**Why checkout needs a transaction.** Imagine that only one paperback remains and another reader rents it while you are reviewing your cart. The server may already have subtracted the two hardcovers when it discovers the shortage. A transaction groups these writes so MongoDB can undo them together. This is called a **rollback**. You keep your cart, no order is created and the app shows which line to edit.

**Why email comes later.** Once the database commits, the order is permanent. If the mail provider is unavailable, the confirmation still shows your order ID. Refreshing that page reads the order again and leaves stock unchanged.

## Run locally

Run the commands in this section from the repository root, the folder containing `client/` and `server/`. The examples use PowerShell. If you downloaded the ZIP, extract it first.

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

## Learn the backend step by step

If this is your first backend, start by observing one request. Then follow the files below in the order you would write them. For a hands-on exercise, [build a small book API from an empty folder](docs/first-api.md). That exercise uses a separate port and sample data so you can experiment without changing this project.

### Watch one request travel through the app

A web **API** is a set of operations the frontend can ask the backend to perform. Each operation has a method and an address. In this project, `GET` reads data, `PUT` replaces the saved cart and `POST` requests an action such as creating an order.

1. Start the app using [Run locally](#run-locally). Open the catalog in Edge or Chrome. Press **F12**, select **Network**, then **Fetch/XHR**.
2. Type `river` in the search box. Select the last request whose name starts with `books?`. Under **Headers**, find the request method, URL and response status. `GET` asks for data and `200` means the request succeeded.
3. Open **Response**. You are looking at **JSON**, a text format that carries named values, lists and objects. Expand `items[0]`, the first matching book. Compare its `title` and `formats` with what React shows.
4. Select **Paperback** and **Available**. With fresh seed data you should get `items: []` and `total: 0`. The empty list means the query worked and found no matching copy.
5. Switch to **Hardcover**. The title returns. Open **View details**. The address `/books/<id>` selects a React page, while `/api/books/<id>` asks Express for that book’s data.

You can repeat the search in PowerShell without opening React. These commands only read the catalog.

```powershell
$api = 'http://127.0.0.1:5000/api'
$result = Invoke-RestMethod "$api/books?search=river&format=Hardcover&availability=available"
$result.total
$result.items[0].title
$result.items[0].formats | Format-Table
```

On fresh data the result is one matching title. Both formats still appear in the book record because the filter selects **titles**. The selected format tells the card which stock count to display.

### Build the full project in this order

Each step has a small check. Get that check working before moving to the next step. The source links open the exact implementation.

#### 1. Start Express and connect MongoDB

[server.js](server/src/server.js) reads configuration, checks it, opens the database connection and starts listening. [app.js](server/src/app.js) creates the Express app, registers middleware, attaches the routes and handles unknown requests. Keeping these jobs separate lets tests call the app with a disposable database.

**Try it.** Open [the session endpoint](http://localhost:5173/api/auth/session) in a private window. A new visitor should see `{"user":null}`. The browser reached Express without needing an account.

#### 2. Create accounts and restore a login

Start with the [User schema](server/src/models/User.js), then read [the account routes](server/src/routes/auth.js) and [session middleware](server/src/middleware/auth.js). Registration trims and lowercases the email. A unique database index prevents two accounts using the same address. bcrypt creates a one-way hash of the password, a value that lets the server check a password without storing the original text. Login checks a typed password against that hash.

The server signs a JSON Web Token (JWT) containing the user ID and an expiry. The browser stores it in an HTTP-only cookie. Browser JavaScript cannot read that cookie. SameSite=Lax limits when the browser sends it across sites, and the Secure flag is enabled for HTTPS origins. On each protected request the server verifies the signature, checks expiry and loads the user. Logout clears the cookie.

**Try it.** Refresh after signing in. The header should still show **Log out**. After logging out, [the protected cart endpoint](http://localhost:5173/api/cart) should return `401`. This is expected for a guest.

#### 3. Load the catalog and serve covers

Read the [Book schema](server/src/models/Book.js) and [sample books](server/seed/books.js). One book contains a list of formats. Each list entry pairs a format with its own number of available copies.

The [seed command](server/seed/run.js) uses [a private upload handler](server/seed/seed.js). Supertest submits each original JPEG cover from [the seed folder](server/seed/covers/) as a form file. The private handler accepts one JPEG or PNG up to 512 KiB. Multer receives the file, Sharp checks it can be decoded, and GridFS stores it. Once the upload finishes, the script saves the file ID on the book. The public API only exposes the download route.

**Try it.** Run the seed command twice. The second run should add zero books. Open the catalog, inspect the **Img** requests in the Network tab and look for `/api/covers/` followed by a file ID.

#### 4. Combine filters and split results into pages

Compare [Catalog.jsx](client/src/pages/Catalog.jsx) with [buildBookFilter](server/src/routes/catalog.js). React keeps filters in the URL. Express searches the title, author **or** description, then applies every selected filter. MongoDB’s `$elemMatch` makes the format and available count refer to the same entry.

For page 2 with a limit of 10, the server skips `(2 - 1) × 10 = 10` titles. It sorts by title and then ID for a consistent order. The total counts every matching title before pagination.

**Try it.** Open page 2, then change the category. The catalog should return to page 1. Refresh to check that the category remains selected.

#### 5. Save and merge the cart

[BookDetails.jsx](client/src/pages/BookDetails.jsx) adds the selected format. [CartContext.jsx](client/src/context/CartContext.jsx) decides where to save it. Before login, look under **Application → Local Storage → http://localhost:5173** for `leaf.guestCart`. After login the client reads the account cart with `GET /api/cart`.

The [merge helper](client/src/context/cartLines.js) uses a JavaScript `Map` to group lines by book ID **and** format. One saved paperback plus two guest paperbacks and one guest hardcover become three paperbacks and one hardcover, if stock allows. React sends the complete result with `PUT /api/cart`.

The [cart route](server/src/routes/cart.js) calls [the cart service](server/src/services/cart.js) to combine duplicates, reject invalid quantities and check stock. A successful save records the guest cart ID and clears local guest data. That ID helps the client recognize a completed merge if the response was lost.

**Try it.** Add a book as a guest, refresh, then sign in. The cart should survive both steps. Logging out should hide the account cart. If a combined quantity exceeds stock, edit it before checkout.

#### 6. Confirm the rental and check the result

Open **Network** before confirming the rental in the [screenshot walkthrough](#screenshot-walkthrough). Look for the following requests in order. In an address, `:id` stands for the saved order’s actual identifier.

| Request | What to look for |
| --- | --- |
| `GET /api/orders/preview` | Estimated rental and due dates |
| `POST /api/orders` | The submitted body is `{}`. The server gets the account from the cookie and reads its saved cart. A successful response has status `201` and a new `_id`. |
| `GET /api/orders/:id` | The confirmation loads the saved order. Refreshing repeats this read. |

Follow [the transaction and email code](#follow-a-checkout-through-the-backend) for the exact sequence. [Rental.jsx](client/src/pages/Rental.jsx) displays the result. The server allows only the order owner to read it.

**Try it.** Compare the cart, remaining stock and receipt with [the before-and-after table](#what-changes-when-the-reader-confirms). For the local database, connect in a second terminal with the command below. The queries only read data. Use them on your own development database.

```powershell
mongosh 'mongodb://127.0.0.1:27018/leaf?replicaSet=leafRS&directConnection=true'
```

At the `mongosh` prompt, run these three queries. Replace the placeholder in the last query with the ID shown on your confirmation.

```js
db.books.findOne({ title: "A River of Stars" }, { _id: 0, formats: 1 })
db.books.findOne({ title: "After the Rain" }, { _id: 0, formats: 1 })
db.orders.findOne({ _id: ObjectId("PASTE_ORDER_ID_HERE") },
  { items: 1, totalFee: 1, orderDate: 1, dueDate: 1, emailStatus: 1 })
```

MongoDB stores dates as instants. The shell may display UTC, while the app formats them in Sri Lanka time. The order keeps the original title and unit fee for each line. An email status of `accepted` means the mail server accepted the message, `failed` means sending was unsuccessful or unconfigured, and `unknown` means there is no recorded outcome yet.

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

The screenshot shows acceptance by a **local SMTP test receiver**. A separate [Gmail test](#verification-results) confirmed inbox delivery. If email fails, the rental remains valid. Do not place the order again to request a receipt.

### Mobile views

| Browse | Edit quantities | Review the order |
| --- | --- | --- |
| ![Two-column catalog with stacked filters on a phone](docs/screenshots/mobile-catalog.png) | ![Phone cart showing quantity controls and total](docs/screenshots/mobile-cart.png) | ![Phone confirmation with the saved order ID and due date](docs/screenshots/mobile-confirmation.png) |

## Source and tests

Use this table to find the implementation and test for each assignment requirement.

| Requirement | Implementation | Verification |
| --- | --- | --- |
| Accounts and authentication | [Registration and login](server/src/routes/auth.js) use bcrypt. [JWT middleware](server/src/middleware/auth.js) verifies protected requests. | [Account tests](server/tests/accounts.test.js) |
| Book catalog | The [seed array](server/seed/books.js) includes a novel, biography, textbook, comic and self-help book. The [seed script](server/seed/seed.js) uploads covers through Multer to GridFS. | [Catalog and cover tests](server/tests/catalog.test.js) |
| Search, filters and pagination | The [catalog API](server/src/routes/catalog.js) combines search with category, format and availability. The [catalog page](client/src/pages/Catalog.jsx) keeps filters and page numbers in the URL. | [Catalog browser checks](server/checks/catalog.js) |
| Rental cart | The [cart page](client/src/pages/Cart.jsx) supports quantity changes and removal. The [cart API](server/src/routes/cart.js) validates and saves each reader’s items. | [Cart tests](server/tests/cart.test.js) |
| Checkout and rental orders | The [checkout service](server/src/services/checkout.js) saves the reader, books, formats, quantities, total and dates in an [order](server/src/models/Order.js). | [Order tests](server/tests/orders.test.js) |
| Confirmation email | [Nodemailer](server/src/services/receipt.js) sends the account email a receipt with the order ID, titles, formats, quantities, total, rental date and due date. | [Receipt and SMTP failure tests](server/tests/orders.test.js) |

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

### Verification results

**14 December 2026**

- Both clean installs and the client production build passed. The [isolated test setup](server/tests/database.js) used MongoDB 8.3.16. Two seed runs added 20 titles and then zero.
- **20 automated tests passed** after the backend review, including checks for malformed session and guest cart IDs, missing token expiry and separate stock counts for two formats of one title.
- Edge passed catalog checks at 1366, 820 and 375 pixels, plus cart and checkout checks at 1366 and 375 pixels. Tests included keyboard focus, long titles, a lost merge response and an unavailable second book.
- A clean-copy demo on ports 5001 and 5174 saved one LKR 200 rental for two hardcovers. The separate screenshot walkthrough saved a three-copy LKR 300 rental. A local SMTP receiver accepted one matching receipt in each run.

**15 December 2026**

All nine requests in the [first API exercise](docs/first-api.md) returned the expected results. The database example used a freshly seeded disposable replica set. The catalog contained 20 titles, including 12 with an available paperback.

Gmail's SMTP server accepted one Nodemailer receipt for a three-copy, LKR 300 test rental in a disposable database. The recipient confirmed that the email arrived in their inbox. The receipt listed both titles, formats, quantities, the order ID, the rental date and the 29 December due date.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Database startup fails | Confirm MongoDB is running, the database URI is correct and the replica set has a writable primary. For Atlas, check network access and database credentials. |
| Catalog is empty | Run the seed command against the same database as the API. Clear any active catalog filters. |
| Browsing works but checkout requires a replica set | Check that the API connects to the initialized replica set. The local example uses port `27018`. |
| A cart cannot be saved | Read the affected title and format, reduce the quantity or remove the line, then retry. |
| The rental is saved but email failed | Check the SMTP settings and sender address. Keep the existing order confirmation. |
| A default port is busy | For API port `5001`, set `PORT=5001` in `server/.env` and `$env:LEAF_API_PORT='5001'` in the client terminal. For web port `5174`, run `npm run dev --prefix client -- --port 5174` and set `CLIENT_ORIGIN=http://localhost:5174` in `server/.env`. Restart both processes. Set the same `CLIENT_ORIGIN` in the catalog check terminal if the web port changed. |
