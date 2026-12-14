# Leaf Library — Codex implementation guide

**Project** · [Book_Library_RMS](https://github.com/nimeshayasith/Book_Library_RMS) · Centrion Junior MERN Stack Developer assignment  
**Submission deadline** · 18 December 2026, 11:59 PM Sri Lanka time (Asia/Colombo)  
**Working target** · Finish the clean-install check and prepare the submission on 17 December.

## 1. How to use this file

Place this file in the repository root before opening a new Codex session. It contains the assignment scope, UI specification, engineering decisions and acceptance checks. The developer can start with this prompt.

> Read AGENTS.md and inspect the current repository. Implement the assignment in the stages below. Keep the code easy to explain in a junior MERN interview. Run the relevant tests after each stage, fix failures and continue through the README and clean-install check. Report what you verified, what remains unverified and why. Do not push or submit anything.

For a smaller task, follow the requested stage only. Preserve existing work. Inspect the current files, Git status, installed runtime and package scripts first. Follow the assignment PDF if a conflict arises. Document any necessary deviation. Never invent test results, credentials or email delivery.

**What success looks like** — A reviewer can clone the project, seed at least 20 books with covers, browse anonymously, add a book, sign in without losing the cart, complete a rental and receive the required email. Prioritize backend correctness. Keep the React interface basic, functional and responsive.

### Scope and assumptions

| Required by the assignment | Chosen implementation |
| --- | --- |
| MongoDB, Express, React and Node.js | JavaScript, npm, Vite, React Router, Mongoose and plain CSS |
| Registration, login, bcrypt and JWT | Short-lived JWT in an HTTP-only cookie, same-origin requests via the Vite development proxy |
| Search, combined filters and pagination | Ten titles per page by default, stable title order and URL query parameters |
| Format-aware rental cart, guest access and per-user persistence | Guest cart in localStorage, signed-in cart embedded in the user document |
| Mock checkout with a flat fee or deposit | LKR 100 per copy, due 14 days after checkout. Both values are project choices |
| Save orders and send a Nodemailer email | Save the order and stock changes together, then send a plain-text receipt |
| Basic UI with a book detail page | Leaf Library is a working name. Seven simple views cover the full flow |

Do not add admin CRUD, a dashboard, returns, fines, reservations, reviews, wishlists, real payments, password reset, OAuth, recommendations, deployment infrastructure or a separate upload UI. Avoid Redux, a component framework and extra services. Do not send the recruitment email or publish the project as part of implementation.

## 2. Build in this order

| Stage | Implement | Check before moving on |
| --- | --- | --- |
| 1. Foundation and accounts | Set up client and server, environment validation, MongoDB connection, registration and login | A valid account can sign in. Duplicate registration and invalid JWTs fail cleanly |
| 2. Catalog | Seed data, Multer and GridFS, list and detail APIs, search and filters, catalog and detail views | A fresh seed produces 20 or more distinct titles with working covers. Combined filters match the right format |
| 3. Cart | Guest storage, signed-in persistence, login flow and cart UI | Guest items survive refresh and sign-in. Two accounts remain isolated |
| 4. Rental | Server-side totals, stock checks, order creation, confirmation and Nodemailer | An order is saved exactly once in the tested flow. The email agrees with the saved order |
| 5. Submission | Finish automated and browser checks, build the client and write the README | Follow the README in a clean copy using a disposable database. Record the actual results |

Build a working path through each stage. Keep changes focused and reviewable. Fix the cause of failing checks instead of removing assertions. If SMTP or a database is unavailable, continue independent work and state exactly which checks still require it.

## 3. UI specification

Use the catalog as the home page. Skip a separate landing page. The visual focus is the covers. Use a warm ivory background, a white header, forest-green actions and dark readable text.

| Element | Specification |
| --- | --- |
| Palette | Primary `#123D2A`, background `#FAF8F3`, surfaces `#FFFFFF`, text `#1C1C1C`, secondary text `#626262` |
| Typography | Georgia with a serif fallback for the wordmark, heading and book titles. System sans-serif for controls and body text |
| Layout | Center content up to about 1280px. Use 16–32px page gutters, 20–24px grid gaps and modest corner radii |
| Header | Small open-book icon and Leaf Library at left linking home. Rental cart with total quantity and Log in or Log out at right. Use Lucide React only if useful |
| Catalog | Book catalog heading, search and three dropdowns, result range, covers and pagination. Five columns on desktop, three on tablets, two on phones. Let controls wrap without horizontal scrolling |
| Cards | Consistent 2:3 cover area, title, author, format, readable stock text and outlined View details button. Align actions even when titles wrap |
| Accessibility | Use semantic links, buttons and labels, visible keyboard focus, meaningful alt text and text for availability. Announce validation and request errors. Do not rely on color alone |

### Pages and interactions

1. **Catalog** `/` — Search by title, author or description. Offer All categories, All formats and an availability control with All and Available. Show an accurate range such as “Showing 1–10 of 20 books”. Provide Previous, page number and Next. Keep filters when changing page. Reset to page 1 when search or filters change. Show loading, request error and no-results states with a way to clear filters.
2. **Book details** `/books/:id` — Cover on the left and title, author, category, description, format, stock, fee and Add to cart on the right. Stack on mobile. Show a selector only for multiple formats. Respect a format selected in the catalog. Update copies when format changes. Disable adding an unavailable format.
3. **Login** `/login` — Centered form with email and password, inline errors and a link to registration. Preserve the intended checkout destination.
4. **Register** `/register` — Name, email and password only. On successful registration, sign in and use the same cart merge flow as login.
5. **Rental cart** `/cart` — Show title, selected format, unit fee, quantity controls, line subtotal, Remove, total and Proceed to checkout. Disable checkout for an empty cart. Guests can edit the cart before signing in. A guest choosing checkout goes to login and returns to checkout after a successful merge.
6. **Checkout** `/checkout` — Require login. Show the account name and email, cart summary, estimated dates, total and Confirm rental. Use no payment fields. Disable repeat clicks while waiting. On stock conflict, show which line needs attention and let the user edit the cart.
7. **Confirmation** `/confirmation/:id` — Require login and load the user's saved order by ID so refresh works. Show order ID, titles, formats, quantities, total, rental date and due date. Link back to the catalog. Never claim delivery when only order creation is known.

On cards with multiple formats, show the selected format and its count when filtered. Otherwise show the available formats and label any summed stock as a total. Do not imply that all copies exist in every format.

## 4. Maintainable code and data structures

Use the smallest structure that keeps the rules clear. The assessment does not require custom classes, named design patterns or advanced algorithms. Demonstrate engineering judgment through the following concrete decisions.

| Decision | Where it earns its place |
| --- | --- |
| Arrays of plain objects | Use for the required seed array, a book's formats, cart lines and saved order lines. They serialize naturally and are easy to render |
| `Map` keyed by book ID and format | Combine guest and saved cart lines in one pass. Convert IDs to strings first. Keep paperback and hardcover separate |
| `find`, `map`, `filter` and `reduce` | Find one format, render rows, remove a line and sum fees. An array scan over at most three formats is sufficient |
| Encapsulation | Keep stock, fee and date rules in named server functions. Expose one checkout operation. Keep SMTP configuration inside the mail module |
| Composition | Reuse BookCard, QuantityControl and OrderSummary where they repeat. Compose small functions and React components without a class hierarchy |
| Middleware | Reuse JWT verification and error handling. Route handlers translate HTTP input and output. Keep checkout rules out of the route |
| Simple dependency injection | Pass a mail transport or send function to the receipt function so tests can capture messages without real SMTP. No dependency injection framework |

### Example worth explaining in the interview

A reader already has one paperback of book A and adds two paperbacks and one hardcover as a guest. The merged cart must contain **three paperbacks and one hardcover** if stock permits. A key containing only the book ID would lose the format distinction.

~~~js
function mergeCartLines(saved, guest) {
  const lines = new Map()
  for (const { bookId, format, quantity } of [...saved, ...guest]) {
    const key = JSON.stringify([String(bookId), format])
    const previous = lines.get(key)?.quantity ?? 0
    lines.set(key, { bookId: String(bookId), format, quantity: previous + quantity })
  }
  return [...lines.values()]
}
~~~

This pure helper assumes validated inputs. Check positive integer quantities and allowed formats before merging. Validate the combined quantity against stock on the server. For n input lines and k distinct pairs, the usual cost is O(n) time and O(k) extra space. A nested search through the accumulated result can grow quadratically.

**OOP in this project** — Use encapsulation and clear responsibility boundaries. A Book model describes data, a checkout function coordinates rental rules, and a mail function handles delivery. A class is useful only if it owns meaningful state and behavior. Skip base controllers, format subclasses, repositories that merely wrap Mongoose and generic factories. Different book formats have the same behavior here.

### Suggested organization

| Location | Responsibility |
| --- | --- |
| `client/src/pages/` | The seven views above |
| `client/src/components/` | Shared header, cards, quantity control and summary |
| `client/src/context/` | Authentication and cart state only. Keep form state local and filters in the URL |
| `client/src/api/` | One small HTTP client using relative `/api` paths. Use fetch or Axios consistently |
| `server/src/app.js` and `server/src/server.js` | Export the Express app separately from database startup and listening, so Supertest can import it |
| `server/src/models/` | User, Book and Order schemas |
| `server/src/routes/` and `server/src/middleware/` | Small feature routes, authentication and one error handler |
| `server/src/services/` | Cart normalization, checkout, cover storage and receipt delivery as needed |
| `server/seed/` and `server/tests/` | Demo objects, local cover files, seed script and tests |

Create files when they have a real responsibility. Keep related code together. Use descriptive names, one consistent module style, lockfiles and short comments explaining non-obvious decisions. Avoid duplicate sources of truth for stock, price, cart totals and order dates.

## 5. Data model and API

### MongoDB documents

- **User** — `name`, normalized unique `email`, `passwordHash`, `cart: [{ bookId, format, quantity }]`. Hash with bcrypt and compare on login. Never return the hash. Handle duplicate email errors from the unique index.
- **Book** — `title`, `author`, `description`, `coverFileId` referencing GridFS, `category` and `formats: [{ format, availableCopies }]`. Require at least one format, no duplicate format names and nonnegative integer stock. A single-format book has one entry.
- **Order** — `userId`, `items: [{ bookId, title, format, quantity, unitFee }]`, `totalFee`, `orderDate`, `dueDate`. Snapshot title and fee so later catalog edits cannot change a receipt. Use integer LKR amounts for the chosen whole-rupee fee.

Allowed categories are **Fiction, Non-Fiction, Academic, Comics**. Allowed formats are **Hardcover, Paperback, E-Book**. Keep spelling consistent across seed data, validation, filters and the UI.

### Minimal HTTP contract

All paths below start with `/api`. These route names are implementation choices. Keep the README synchronized with the actual routes.

| Method and path | Access | Behavior |
| --- | --- | --- |
| `POST /auth/register`, `POST /auth/login` | Public | Validate credentials, establish the JWT cookie and return safe user fields |
| `GET /auth/me`, `POST /auth/logout` | Session | Restore the signed-in user on refresh or clear the cookie |
| `GET /books` | Public | Return items, total matching titles, page and limit |
| `GET /books/:id`, `GET /covers/:fileId` | Public | Return book metadata or stream its stored cover with the correct content type |
| `GET /cart`, `PUT /cart` | Signed in | Read or replace the user's complete normalized cart. An empty array clears it |
| `POST /orders` | Signed in | Check out the saved cart. Derive identity, prices, quantities and dates on the server |
| `GET /orders/:id` | Signed in | Find by both order ID and authenticated user ID. Return 404 if inaccessible |

Use a consistent JSON error shape such as `{ "message": "Only 1 paperback is available." }`. Use 400 for invalid input, 401 for absent or invalid authentication, 404 for missing resources and 409 for duplicate email or stock conflict. Avoid exposing internal errors.

Set the JWT cookie to HTTP-only and SameSite=Lax, with Secure enabled under HTTPS. Use a server-side secret and explicit expiry. Keep frontend and API on the same origin through the proxy. Check the request origin for browser writes. Verify identity on every protected API call, even if the React route is guarded. Never accept an owner ID from the request body.

### Catalog and covers

1. Prepare a JavaScript array of at least 20 distinct titles covering all required categories and formats. Include a novel, biography, textbook, comic and self-help title. Include at least one out-of-stock example and a title with different stock across formats.
2. Include small original or permitted local cover assets in the repository for repeatable seeding. Record attribution when needed. Cover images displayed at runtime must come from MongoDB GridFS. Never persist external image URLs or serve the seed folder as the catalog.
3. Use a seed-only Express handler with Multer `single('cover')`. For a simple local workflow, the seed script can call the handler with Supertest's multipart `attach` using the local files. Keep the handler off the public app. Document that seeding requires development dependencies. This exercises Multer without building an upload screen.
4. Limit the upload to one small JPEG or PNG, validate the file, write it to a GridFS bucket and save its file ID on the book once the stream finishes. Stream downloads by ID. Verify that a second seed run skips existing demo records and avoids duplicate files. Never wipe the database on startup.
5. Example query — `GET /api/books?search=river&category=Fiction&format=Paperback&availability=available&page=1&limit=10`. Treat search as case-insensitive literal text across title **or** author **or** description. Escape regex characters if using a regex. Combine this group with all supplied filters using **AND**.
6. When format and availability are both specified, match them on the **same array entry** using `$elemMatch`. A title with zero paperbacks and two hardcovers must be excluded from “Paperback + Available”. With no format filter, any positive stock qualifies. With All, include zero-stock titles.
7. Validate page and limit as positive integers, cap limit sensibly and apply the same filter to the count and result query. Sort by title then ID before skip and limit. No search engine or custom sorting algorithm is needed.

### Cart and checkout rules

- Keep guest lines in localStorage with no sensitive data. After sign-in, fetch the saved cart, combine it with the guest lines once and send the complete result using PUT. Clear guest storage only after success. Retry a failed request with the same proposed replacement so quantities do not double. On conflict, keep the proposed lines available for editing and block checkout until the save succeeds.
- For signed-in edits, wait for the save before allowing checkout. Clear signed-in state on logout. Never copy the previous user's cart into guest storage. Reject unknown titles, unsupported formats, zero, negative, fractional or excessive quantities. Remove a line explicitly.
- A cart does not reserve stock. On checkout, read the current user's saved cart, reject an empty cart and check each format again. Calculate the total as the sum of quantity times the server's flat fee. The client must never set the final total.
- For reliable multi-book checkout, use one short MongoDB transaction on a transaction-capable deployment such as an Atlas replica set. Document this prerequisite clearly. A standalone MongoDB server cannot run this transaction. Use the same session for the cart read, each stock update, order creation and cart clearing.
- Update each matching format only when it still has enough copies. Check the update result. Abort on any failed line so earlier decrements roll back, no order is saved and the cart remains available. Process the lines sequentially in the transaction. Do not silently bypass this behavior if the database is misconfigured.
- Capture a single order timestamp, add 14 days for the due date and store both as dates. Display dates consistently in Asia/Colombo. Clear the UI cart only after the checkout succeeds.
- **After commit**, send a Nodemailer message to the account email using the saved order. Include order ID, every title, selected format, quantity, total rental fee, rental date and due date. If SMTP fails, keep the successful order, report the email failure clearly and avoid asking the user to check out again. No background queue is necessary.

## 6. Verification plan

Use Vitest for pure logic and Supertest for API tests. Run database checks against a separate disposable transaction-capable test database. Explicitly guard against using the development or live database in test cleanup. Capture outbound email in tests with a fake transport. Separately verify one real Nodemailer send to an approved test inbox when credentials are available.

| Area | Evidence to collect |
| --- | --- |
| Accounts | Register, verify bcrypt hash and absence of plaintext, reject duplicate email and wrong password, reject missing or expired JWT, verify logout |
| Seed and images | At least 20 titles, repeat seed without duplicates, multipart upload through Multer, retrieve matching image bytes from GridFS, reject invalid file and handle missing ID |
| Search | A match unique to each of title, author and description. Combine category, format and availability. Test the zero-paperback case and an empty result |
| Pagination | Default 10 items, second page without overlap, correct filtered count, invalid parameters rejected |
| Cart | Guest refresh, login merge, separate formats, retry without double counting, quantity edits, removal, invalid quantities, persistence across login and isolation between users |
| Rental | Two copies plus one copy total LKR 300. Verify the 14-day due date, stored user and items, exact stock changes, empty cart after success and rejection of an empty checkout |
| Consistency | Force the second line to fail after the first stock update. Verify rollback. Have two users attempt the last copy. Only one rental may succeed |
| Confirmation | Owner can refresh the confirmation. Another user cannot read it. Captured email matches the saved order. SMTP failure leaves one valid order |
| Browser | Complete the guest-to-confirmation flow on desktop and phone widths. Check keyboard navigation, empty states, errors, long titles, disabled actions and absence of console errors |

Automate the important business rules and API cases first. Manual browser checks are sufficient for this small UI. For each verification, record the command or steps and actual outcome. A mocked email test verifies message content only. Distinguish SMTP acceptance from receipt in an inbox.

## 7. README and handoff

Create a separate root `README.md` **during implementation** for the evaluator. This guide is for development. Keep the README short enough to follow from a clean clone.

- Explain the project, technologies, folder layout and business assumptions. State the flat fee, rental period, login requirement for checkout and guest merge behavior.
- Record tested Node.js and npm versions, the MongoDB transaction prerequisite, SMTP setup and the actual ports and URLs. Include a safe `server/.env.example` with placeholders for `PORT`, `MONGODB_URI`, `TEST_MONGODB_URI`, `JWT_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` as applicable. Document any other variables actually used.
- Ignore real environment files, dependencies, build output, coverage and logs. Commit lockfiles and needed seed assets. Keep private keys, database credentials, JWT secrets and email passwords out of Git and frontend bundles.
- Provide exact commands for installation, configuration, seeding, starting both processes, running tests and building the client. List the implemented endpoints, authentication requirements and a short manual demonstration.
- State verified test results and any remaining limitations honestly. Include cover credits if applicable. Avoid claiming unsupported features or deployment readiness.

### Target command sequence

Implement these scripts or update the README to match the actual equivalents. These are planned commands, not evidence that they have run. After cloning and configuring the environment, verify them from the repository root.

~~~sh
npm ci --prefix server
npm ci --prefix client
npm run seed --prefix server
npm run dev --prefix server
# In a second terminal at the repository root
npm run dev --prefix client
# In a third terminal with the isolated test database configured
npm test --prefix server
npm run build --prefix client
~~~

Run any additional lint or test scripts that the project defines. Confirm the README works in a fresh copy without undocumented global tools or private local files. Review the final diff for accidental credentials and unrelated changes.

### Interview demonstration

1. Filter for an available paperback and explain why the format and stock must match on the same entry.
2. Add a book before signing in, refresh and sign in. Explain the composite cart key and why the server validates quantities again.
3. Change the quantity and confirm a rental. Compare the cart total, saved order, remaining stock and email.
4. Show one automated failure test, such as a second unavailable book causing checkout to roll back. Explain why email is outside the transaction.

The final development report should name the implemented features, the checks actually run, any unverified integrations and the exact steps to reproduce the demo. Keep the project small enough to explain directly from its source.

### Implementation references

- [OpenAI — Project instructions with AGENTS.md](https://developers.openai.com/codex/guides/agents-md/)
- [Express — Multer multipart uploads](https://expressjs.com/en/resources/middleware/multer/)
- [MongoDB — GridFS with the Node.js driver](https://www.mongodb.com/docs/drivers/node/current/crud/gridfs/)
- [MongoDB — Transaction deployment requirements](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)
