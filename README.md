# Leaf Library

Leaf Library supports accounts, public catalog browsing and book details.
Cart and rental checkout are planned for later stages.
The React client in `client/` uses Vite and React Router.
The Express API in `server/` stores users in MongoDB through Mongoose, hashes
passwords with bcrypt and issues a one-hour HTTP-only JWT cookie.

## Local setup

Use Node.js 22.12.0 and npm 10.9.0. Start MongoDB locally or use a dedicated
Atlas development database. Choose a replica set for the planned rental transactions.

From the project root in PowerShell, run

```powershell
npm ci --prefix server
npm ci --prefix client
Copy-Item server/.env.example server/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set `JWT_SECRET` in `server/.env` to the generated value. Adjust `MONGODB_URI`
if needed. Leave SMTP fields blank for this stage. Keep the default ports and
`CLIENT_ORIGIN` for the Vite proxy.

Run `npm run seed --prefix server` from the root. Keep development dependencies
installed for the seed-only Multer, Sharp and Supertest workflow. This adds 20
fictional titles with original geometric covers from `server/seed/covers/`.
Repeat runs skip existing titles by the same author and preserve their stock.
The app streams the uploaded JPEGs from MongoDB GridFS.

Start each process in a separate terminal from the root.

```powershell
npm run dev --prefix server
npm run dev --prefix client
```

Open the [catalog](http://localhost:5173/). Search for “river”, select Paperback,
then Available. The title disappears because only hardcovers are in stock.
Switch to Hardcover and open the details to see two copies at LKR 100 each.
Open [registration](http://localhost:5173/register), create an account,
refresh the catalog, log out and sign back in. The API listens on port
5000. Vite forwards `/api` requests. Public endpoints are `POST /api/auth/register`,
`POST /api/auth/login` and `POST /api/auth/logout`. The session cookie is required
for `GET /api/auth/me`.
The client checks `GET /api/auth/session` on startup. Guests receive `{"user":null}`.

Public catalog routes are `GET /api/books`, `GET /api/books/:id` and
`GET /api/covers/:id`. The list accepts `search`, `category`, `format`,
`availability` (all or available), `page` and `limit` (default 10, maximum 50).

## Checks

```powershell
npm test --prefix server
npm run build --prefix client
```

Vitest and Supertest use an isolated temporary MongoDB replica set. No application
database is accessed. The first test run downloads MongoDB unless you set
`MONGOMS_SYSTEM_BINARY` to the absolute path of an installed mongod executable.
On Windows the download can exceed 900 MB. Run `npm test --prefix server -- tests/requests.test.js`
for just the checks that need no database.

With Microsoft Edge installed, both processes running and the original seed data,
run `node server/checks/catalog.js` for the optional browser check.

On 14 December 2026, all ten server tests passed using a local MongoDB 8.3.16
binary via `MONGOMS_SYSTEM_BINARY`. The client production build passed.
Two seed runs added 20 and then zero titles. Edge catalog checks passed at
1366, 820 and 375 pixels. A full clean install is pending.
