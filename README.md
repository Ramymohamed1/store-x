# Store X

An online store and admin panel for a small Egyptian shop that sells clothing, footwear and electronics. Express 5 and TypeScript on the server, EJS templates rendered on the server, PostgreSQL for data. No client-side framework and no build step for the browser.

Features: category browsing, search, product pages with variants, a database-backed cart, checkout with cash on delivery or an InstaPay transfer reference, order lookup by order number and phone, customer accounts with a saved wish list and buyer-only ratings, and an admin area for orders, stock and products.

![Storefront](docs/screenshots/home.png)

![Admin dashboard](docs/screenshots/admin-dashboard.png)

## State of the design

The storefront is being ported, page by page, to the light theme in `public/css/store.css` (`[data-theme="market"]`): the palette, the header, the footer, the product card and the home page are done. The rest of the storefront keeps its layout and picks up the new palette from the same tokens, which is the point of the token layer.

The admin panel is deliberately **not** ported: every template under `views/admin/` still links `public/css/app.css` and is untouched by this work. Porting it is a separate round.

## Customer accounts

A shopper signs up with an Egyptian mobile number and a password, and the number is
stored in E.164 (`+201012345678`) whatever form they typed. There is no email and no
SMS step yet: a code needs a paid gateway and an approved sender ID, so the account
row carries `phone_verified_at` and the whole sign-in flow goes through
`authenticateCustomer()` and one function that writes the session, which is where a
verification step slots in later.

| Route | Does |
| --- | --- |
| `GET /account/signup`, `POST /account/signup` | create an account and sign in |
| `GET /account/login`, `POST /account/login` | sign in (10 attempts per IP and number per 15 minutes) |
| `POST /account/logout` | end the session |
| `GET /account` | the customer's own orders, with their wish list |

Decisions worth knowing:

- **The wish list belongs to the account.** A visitor can still save a product
  without registering, on the browser session, and those rows are re-owned by the
  account at sign-in rather than copied, so the date they were saved survives. The
  cart is moved to the new session id at sign-in for the same reason: regenerating
  the session would otherwise empty the basket on the way in.
- **Only a buyer can rate a product, once.** The check is `hasBoughtProduct()` in
  `src/models/customer.model.ts`: an order in `pending`, `confirmed`, `shipped` or
  `delivered` that contains the product, matched by account id or, for an order
  placed as a guest, by the phone number on the order. The star control is hidden
  from everyone else and the POST refuses them too. Ratings still go through the
  existing moderation queue, and the public average is visible to everyone.
- **The name on a review is the name on the account.** The form does not supply it.
- Sign-in regenerates the session, as the admin login does, and a wrong password and
  an unknown number get the same message.

## Requirements

Node 20 or newer, npm, and a PostgreSQL 14+ database. `docker compose up -d` starts one that matches `.env.example`.

## Running it

```bash
npm install
docker compose up -d          # PostgreSQL 16 on localhost:5432
cp .env.example .env
npm run db:setup              # applies migrations, seeds if the database is empty
npm run dev                   # http://localhost:3000
```

Admin: http://localhost:3000/admin with `admin@store-x.test` / `storex12345` as configured in `.env`. The seed only creates that account if it does not already exist. That password is a development default: when `NODE_ENV=production` the process refuses to start unless `ADMIN_PASSWORD` is set in the environment.

If Docker is not available, set `DATABASE_URL` to any PostgreSQL instance and run `npm run db:setup` against it.

| Script | Does |
| --- | --- |
| `npm run dev` | runs the app with `tsx watch` |
| `npm run build` / `npm start` | compiles to `dist/` and runs the compiled output |
| `npm run db:setup` | applies `db/migrations/*.sql`, seeds when the product table is empty |
| `npm run db:reset` | drops the schema, migrates, reseeds |
| `npm run db:seed` | reseeds on its own |
| `npm test` | unit tests, no database required |
| `npm run test:db` | adds the PostgreSQL integration and HTTP suites |
| `npm run typecheck` | `tsc --noEmit` |

## What is implemented

- **Catalogue.** Three categories (clothing, footwear, electronics) and nineteen seeded products with 78 variants. Price and stock live on `product_variants`, so a tee carries five sizes and a phone carries two storage options, each with its own SKU and shelf count. Category pages support sorting (newest, price) and pagination; search matches Arabic and English names.
- **Cart.** Stored in `carts`/`cart_items` against the session id, so it survives a restart. Quantity is capped at the smaller of the shelf count and 10 per line. Sizes and colours are variants, so a cart line always names the exact size or storage.
- **Checkout.** Name, Egyptian mobile, governorate, city, address, optional note. Shipping is quoted per governorate and recalculated on the server when the order is placed. Payment is either cash on delivery or an InstaPay transfer with a reference number.
- **Orders.** One transaction per order, with row locks on the variants (details below). Line items keep a snapshot of the product name, variant label and unit price, so later catalogue edits do not rewrite history.
- **Order lookup.** `/track` takes an order number plus the phone it was placed with. The browser that placed an order can also open it directly.
- **Admin.** Session login, dashboard (orders today, collected revenue, pending confirmations, low stock, best sellers), order list with status filter and search, order detail with only the legal next statuses, and product/variant editing including stock.
- **Bilingual, both directions.** Arabic is the default; `/lang/en` switches the whole interface, admin included, to English with `dir="ltr"`. The layout mirrors rather than flips: CSS uses logical properties (`margin-inline`, `inset-inline`), the admin sidebar and nav reorder with the direction, and direction-dependent glyphs are mirrored. The choice is kept in the session and in a cookie, so it survives a new visit and a sign-out. Product names and descriptions are stored per language in `*_ar` / `*_en` columns and the English copy is written, not translated. Order numbers, SKUs and slugs stay language-neutral.
- **Validation.** Zod schemas per form. Messages are dictionary keys, so a form error is rendered in the current language.

## What is not implemented

- **No customer accounts.** Checkout is guest-only; the cart belongs to the session and the order keeps the customer details. There is no password reset, no order history per user.
- **No card payments.** Cash on delivery and InstaPay only. Adding a card gateway means card data, PCI scope and a merchant account.
- **InstaPay is recorded, not verified.** The customer types the transfer reference; an admin confirms by hand when marking the order confirmed. Nothing checks the transfer automatically.
- **No image upload.** Products reference a path under `public/img`. The seeded product art is generated SVG, not photographs, so a real shop needs its own shots before launch.
- **Rate limiting is in-process.** The login limiter is a `Map`, so it only holds within one process. More than one instance needs Redis or a database-backed counter.
- **No coupons, wishlists, reviews or multi-warehouse stock.**
- **Arabic plurals are simplified.** Counts render as "3 منتج" rather than full plural rules.
- **Shipping rates are sample values.** They are seeded per governorate in one table and should be replaced with real courier rates before the shop takes orders.

## Money

Every amount is an integer number of piastres (1 EGP = 100 piastres), in the database and in the code. Formatting to `1,299.00 ج.م` happens only when rendering, in `src/lib/money.ts`. Nothing multiplies or divides a float amount of money.

## Order status and payment status

These are two separate columns, because with cash on delivery they move independently: an order can be shipped and still unpaid.

`status` moves `pending → confirmed → shipped → delivered`, with `cancelled` from pending or confirmed, and `returned` from shipped or delivered. `payment_status` is `unpaid`, `paid` or `refunded`.

- Marking a cash-on-delivery order `delivered` sets `paid`, because that is when the courier hands over the cash.
- Confirming an InstaPay order sets `paid`, on the assumption that the admin checked the transfer first.
- Cancelling or returning restocks the variants and appends an event.

The legal transitions live in `ALLOWED_TRANSITIONS` in `src/services/order.service.ts`. The admin UI only renders those options, and the service rejects anything else with a 409.

## Placing an order

`placeOrder` in `src/services/order.service.ts` runs inside a single transaction:

1. Load the governorate and check that cash on delivery is available for it.
2. Read the cart items, then `SELECT ... FOR UPDATE OF v` on every variant in the cart, ordered by id. Locking in a consistent order is what keeps two simultaneous checkouts from deadlocking.
3. Compare each quantity against the locked stock. If anything is short, roll back and re-render the cart with the affected lines marked.
4. Recalculate the totals from the locked prices. The request body cannot set a price.
5. Insert the order, the line items, the first `order_events` row, decrement stock and clear the cart.
6. Commit.

The order number (`SX-261216-7QK4`) has a unique constraint. If it collides, the whole placement is retried with a new number rather than failing the request.

`tests/order.integration.test.ts` exercises the concurrency case: two carts, one unit in stock, both checkouts started at once. One order is created, the other gets a `STOCK` error, and stock ends at zero.

## Layout

```
db/migrations/          schema: tables, constraints, indexes
src/config/             environment parsing, business constants
src/db/                 pool, transaction helper, migration runner, seed
src/models/             all SQL in the app
src/services/           pricing, cart, order placement, admin auth
src/controllers/        request handling, no SQL
src/routes/             URL to controller
src/validators/         Zod schemas
src/middleware/         session, CSRF, flash, view locals, auth, rate limit, errors
src/lib/                money, phone numbers, i18n, pagination, order numbers
views/                  EJS templates
public/                 CSS, one small JS file, SVG product art
tests/                  unit and integration tests
```

A request goes `routes` → `controllers` → `validators` → `services` → `models`, and the response is a rendered template. SQL appears only in `src/models`.

## Tests

| File | Covers |
| --- | --- |
| `tests/money.test.ts` | piastre conversion, rounding, both currency formats |
| `tests/phone.test.ts` | every live mobile prefix, `+20`/`0020`/spaced input, rejections |
| `tests/pricing.test.ts` | governorate rates, the free-shipping boundary, empty cart |
| `tests/checkout.validator.test.ts` | form rules, InstaPay reference, message keys |
| `tests/order.integration.test.ts` | concurrent checkout, price snapshot, restock on cancel, illegal transition |
| `tests/http.test.ts` | page rendering, RTL/LTR switch, admin gate, CSRF rejection, add to cart |

`npm test` runs the four unit files (18 assertions) with no database. `npm run test:db` adds the two that need PostgreSQL and writes to it, so point `DATABASE_URL` at a development database.

## Security

- CSRF: per-session token in every form, checked on every non-GET request (`src/middleware/csrf.ts`). `csurf` is deprecated, so this is a small synchroniser-token implementation.
- SQL: parameterised queries throughout.
- Passwords: `scrypt` with a per-user salt, compared with `timingSafeEqual`. An unknown email still runs a hash so the response time does not reveal whether the account exists.
- Sessions: stored in PostgreSQL, regenerated on admin login, `httpOnly`, `SameSite=Lax`, `Secure` when `NODE_ENV=production`.
- Headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and a CSP with no inline script or style (`src/middleware/security.ts`).
- Order pages: readable by the session that placed the order, or with the order number and phone together.

## Deployment

Single Node process plus a PostgreSQL URL. On Render: a web service from the repository (`npm install && npm run build`, start `npm start`), `DATABASE_URL` from a managed PostgreSQL instance, `SESSION_SECRET` and `ADMIN_PASSWORD` set in the environment, then `npm run db:setup` once from a shell. Set `NODE_ENV=production` so cookies are marked `Secure`. TLS for managed databases is handled in `src/db/pool.ts`.

## Rough edges

- Error pages are plain and there is no structured logging or metrics.
- The admin product list paginates but has no bulk actions.
- `src/services/cart.service.ts` reads the cart twice when adding an item (once to find the line, once to cap the quantity); it is correct but not the cheapest possible query.
- The seeded sample orders are inserted directly rather than through `placeOrder`, so they are history, not a record of a checkout.

## License

MIT.
