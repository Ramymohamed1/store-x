# Store X

Live demo: https://store-x-yegz.onrender.com/ (free tier; first request may take up to a minute to wake).

An online store and admin panel for a small Egyptian shop that sells clothing, footwear and electronics. Express 5 and TypeScript on the server, EJS templates rendered on the server, PostgreSQL for data. No client-side framework and no build step for the browser.

Features: category browsing with a price window, search, product pages with variants, a database-backed cart, discount codes, checkout with cash on delivery or an InstaPay transfer reference, order lookup by order number and phone, customer accounts with a saved wish list, buyer-only ratings and a password reset by email, and an admin area for orders, stock, products, categories, customers and coupons.

![Storefront](docs/screenshots/home.png)

![A listing, filtered by price](docs/screenshots/listing.png)

![A product page](docs/screenshots/product.png)

![The cart](docs/screenshots/cart.png)

![Checkout with a discount code applied](docs/screenshots/checkout.png)

![Signing in to an account](docs/screenshots/account.png)

![Admin dashboard](docs/screenshots/admin-dashboard.png)

![An order in the admin](docs/screenshots/admin-order.png)

![Discount codes in the admin](docs/screenshots/admin-coupons.png)

The screenshots are the live site in Arabic, its default language, at 1280 wide. The account picture is the sign-in screen: the live shop has no customer accounts yet, so the signed-in pages are the one part of the storefront not shown here.

## State of the design

The storefront runs on the dark theme in `public/css/store.css` (`[data-theme="market"]`): the palette, the header, the footer, the product cards, the identity screen, the listings, the product page, the cart, checkout, the account pages and the error pages are all on it. The theme is settled and frozen - a change to colour, spacing or type is a design decision, not a cleanup, so it is not something a bug fix should quietly make.

The admin panel is deliberately **not** on it: every template under `views/admin/` still links `public/css/app.css` and keeps its own light components. Porting it is a separate round.

## Customer accounts

A shopper signs up with an Egyptian mobile number and a password, and the number is
stored in E.164 (`+201012345678`) whatever form they typed. There is no SMS step yet:
a code needs a paid gateway and an approved sender ID, so the account row carries
`phone_verified_at` and the whole sign-in flow goes through `authenticateCustomer()`
and one function that writes the session, which is where a verification step slots in
later.

An email address is optional and lives on the account. It is the only place a
password reset link can go, so an account without one still works but cannot be
reset by mail until the shopper adds one on `/account`.

| Route | Does |
| --- | --- |
| `GET /account/signup`, `POST /account/signup` | create an account and sign in |
| `GET /account/login`, `POST /account/login` | sign in (10 attempts per IP and number per 15 minutes) |
| `POST /account/logout` | end the session |
| `GET /account` | the customer's own orders, with their wish list |
| `POST /account/email` | save or clear the optional address a reset link goes to |
| `GET /account/forgot`, `POST /account/forgot` | ask for a reset link by phone number or address |
| `GET /account/reset/:token`, `POST /account/reset/:token` | choose a new password with that link |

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
- **A reset link works once, for an hour.** The token is 32 random bytes and only its
  sha256 hash is stored, so a database dump cannot be turned into working links.
  Asking again spends the previous link. Changing the password moves the account's
  session epoch, so the sessions opened with the old password are signed out on their
  next request - a stolen session does not survive the act meant to end it.
- **The reset form does not say who shops here.** A number with an account, a number
  without one, and an address nobody owns all get the same answer.

## Requirements

Node 20 or newer, npm, and a PostgreSQL 14+ database. `docker compose up -d` starts one that matches `.env.example`.

## Running it

```bash
npm install
docker compose up -d          # PostgreSQL 16 on localhost:5432
cp .env.example .env          # then fill in SESSION_SECRET and ADMIN_PASSWORD
npm run db:setup              # applies migrations, seeds if the database is empty
npm run dev                   # http://localhost:3000
```

Admin: http://localhost:3000/admin with `admin@store-x.test` and the `ADMIN_PASSWORD` you set in `.env`. There is no default: the process refuses to start without it, and it refuses the value this repository used to publish. The seed only creates that account if it does not already exist.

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

- **Catalogue.** Three categories (clothing, footwear, electronics) and thirteen seeded products with their variants. Price and stock live on `product_variants`, so a tee carries five sizes and a phone carries two storage options, each with its own SKU and shelf count. Category pages support sorting (newest, price), a price window and pagination; search matches Arabic and English names. A price window is a condition on the product's variants, so a product shows when any size can be bought inside it, and the count in the heading is taken over the same grouped query.
- **Cart.** Stored in `carts`/`cart_items` against the session id, so it survives a restart. Quantity is capped at the smaller of the shelf count and 10 per line. Sizes and colours are variants, so a cart line always names the exact size or storage.
- **Checkout.** Name, Egyptian mobile, governorate, city, address, optional note. Shipping is quoted per governorate and recalculated on the server when the order is placed. Payment is either cash on delivery or an InstaPay transfer with a reference number.
- **Orders.** One transaction per order, with row locks on the variants (details below). Line items keep a snapshot of the product name, variant label and unit price, so later catalogue edits do not rewrite history.
- **Order lookup.** `/track` takes an order number plus the phone it was placed with. The browser that placed an order can also open it directly.
- **Admin.** Session login, dashboard (orders today, collected revenue, pending confirmations, low stock, best sellers), order list with status filter and search, order detail with only the legal next statuses, product/variant editing including stock, deleting a product, and picture upload.
- **Categories, customers and coupons in the admin.** A shelf can be written down, renamed and removed, and the shop's own navigation reads the same cached list, so a new category appears without a deploy. A category that still holds products is refused rather than emptied. The customer book lists every account with its orders, what it actually spent and when it joined, and searches a phone number in any shape. Discount codes are created, edited and switched on and off, with a percentage or a fixed amount, a minimum basket, a use limit and a window.
- **Coupons at checkout.** The code is checked on every render and again when the order is placed, so an expired or used-up code cannot be carried to the end. The discount is recomputed from the database; the browser only carries the code.
- **Wish list.** Owned by the account once there is one, and by the browser session before that.
- **Reviews.** One rating per buyer per product, from an order that contains it, and the public average is visible to everyone. Every review goes through a moderation queue.
- **Pictures.** An upload is read, checked, cut into the sizes the shop serves and stored behind `src/lib/storage.ts`. With `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` set, the file goes to Cloudinary and is served from there, which is what survives a redeploy; without them it is written to the app's own filesystem, which is the development default. A seeded product still shows its cut-out; once its stored path is anything else, the uploaded picture is what every surface shows.
- **Email.** Behind `src/services/mail/`: a log transport that writes the whole message where it can be read, and a Resend transport over its HTTP API. The order confirmation and the password reset are bilingual, Arabic then English. **No provider is configured in this deployment**, so both go to the log until `RESEND_API_KEY` and `MAIL_FROM` are set.
- **Bilingual, both directions.** Arabic is the default; `/lang/en` switches the whole interface, admin included, to English with `dir="ltr"`. The layout mirrors rather than flips: CSS uses logical properties (`margin-inline`, `inset-inline`), the admin sidebar and nav reorder with the direction, and direction-dependent glyphs are mirrored. The choice is kept in the session and in a cookie, so it survives a new visit and a sign-out. Product names and descriptions are stored per language in `*_ar` / `*_en` columns and the English copy is written, not translated. Order numbers, SKUs and slugs stay language-neutral.
- **Validation.** Zod schemas per form. Messages are dictionary keys, so a form error is rendered in the current language.

## What is not implemented

- **No SMS verification.** The number is the account, and nothing proves it is the
  shopper's until a code is sent. `phone_verified_at` is there for the day a gateway
  and an approved sender ID exist; nothing gates on it yet.
- **No card payments in this deployment.** The Paymob adapter is written and tested
  (`src/services/payments/`), but the three credentials are not set, so `isConfigured`
  is false and the checkout page says the card option is not available here instead of
  offering a button that cannot work. Cash on delivery and InstaPay are what actually
  runs.
- **No email provider in this deployment.** The transport, the two messages and the
  reset flow are built and tested, but with no `RESEND_API_KEY` the messages are
  written to the log. A shopper who forgets their password cannot receive a link until
  that key is set.
- **InstaPay is recorded, not verified.** The customer types the transfer reference; an
  admin confirms by hand when marking the order confirmed. Nothing checks the transfer
  automatically.
- **Shipping rates are sample values.** They are seeded per governorate in one table
  and should be replaced with real courier rates before the shop takes orders.
- **Arabic plurals are simplified.** Counts render as "3 منتج" rather than full plural
  rules.
- **One warehouse.** Stock is a number on the variant; there is no per-location stock.
- **The admin does not delete a coupon or a customer.** Codes are switched off rather
  than removed, and the customer book is read-only.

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
public/                 CSS, one small JS file, product photographs and cut-outs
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
| `tests/coupon.test.ts` | percentage and fixed discounts, minimums, windows, use limits |
| `tests/i18n.test.ts` | every dictionary key in both languages, and the placeholder syntax |
| `tests/image-sources.test.ts` | the four picture URLs, Cloudinary transforms, the cut-out rule |
| `tests/mail.test.ts` | the log transport, both messages, both languages |
| `tests/paymob.test.ts` | the callback signature, and that an unconfigured gateway offers nothing |
| `tests/cache.test.ts` | the versioned catalogue key, memory and fallback behaviour |
| `tests/design.test.ts` | no hardcoded colours or inline styles in the views, Latin digits |
| `tests/order.integration.test.ts` | concurrent checkout, price snapshot, restock on cancel, illegal transition |
| `tests/customer.integration.test.ts` | signup, sign-in, the wish list following the account, buyer-only ratings |
| `tests/password-reset.integration.test.ts` | the optional email, the hashed single-use token, sessions ending |
| `tests/security-fixes.integration.test.ts` | the login ceilings, the early error page, the coupon ceiling, the language switch |
| `tests/upload-limit.integration.test.ts` | an oversized upload answering 413 with the shop's own page |
| `tests/admin-categories.integration.test.ts` | create, rename, the refused delete, the navigation following |
| `tests/admin-customers.integration.test.ts` | the figures, both phone shapes, the empty result |
| `tests/price-filter.integration.test.ts` | the window, its count, a backwards window, nonsense input |
| `tests/uploaded-image.integration.test.ts` | an uploaded picture reaching the card, the product page and the home page |
| `tests/http.test.ts` | page rendering, RTL/LTR switch, admin gate, CSRF rejection, add to cart |

`npm test` runs the ones that need no database; `npm run test:db` adds the integration
suites, which write to the database they are pointed at, so point `DATABASE_URL` at a
development database. At the last full run, `npm run test:db` was 193 tests across 36
files.

The count above is from the last run. The commands are the source: whatever they print
is the truth about this commit, and this line only saves you the run.

## Security

- CSRF: per-session token in every form, checked on every non-GET request (`src/middleware/csrf.ts`). `csurf` is deprecated, so this is a small synchroniser-token implementation.
- SQL: parameterised queries throughout.
- Passwords: `bcrypt` at twelve rounds (`src/services/auth.service.ts`). Hashes written by the first version, which used `scrypt` with a per-user salt, are still verified with `timingSafeEqual` and replaced with a bcrypt hash the next time that account signs in. An unknown email still runs a hash so the response time does not reveal whether the account exists.
- Sessions: stored in PostgreSQL (or Redis when `REDIS_URL` is set), regenerated on sign-in, `httpOnly`, `SameSite=Lax`, `Secure` when `NODE_ENV=production`.
- Rate limiting: the counters live in the same shared cache, so two instances cannot be played against each other. Sign-in is counted per address and per account separately - 5 attempts per address and email per quarter of an hour for the admin, 10 per address and number for a shopper - and a verdict from either counter stands. Discount codes are counted per address, and every order number looked up is counted too. Without `REDIS_URL` the counters are per process, which is weaker across instances but never fails a request.
- Headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and a CSP with no inline script or style (`src/middleware/security.ts`).
- Order pages: readable by the session that placed the order, or with the order number and phone together.
- CSRF: a signed double-submit cookie, not a session token, so an anonymous read writes no session row. The token is httpOnly and signed with `SESSION_SECRET`; a form carries the same value and the request is accepted only when the two agree and the signature holds.

### Two values this repository published

Until 18 December the repository carried a development `SESSION_SECRET` in
`.env.example` and an admin password in the README. Both were placeholders for running
the shop on a laptop, and both are still in the git history. Neither was ever valid on
the live admin: `src/config/env.ts` refuses either value at boot in every environment,
and the live login was tested against the published password and refused it.

The history was not rewritten, because rewriting published commits means a force-push
and every clone of the repository would disagree with it. The risk that remains is a
copy checked out at an older commit and run somewhere else: if you are deploying this
from a commit before 18 December, set your own values first. Nothing in the current
tree contains either.

## Deployment

Single Node process plus a PostgreSQL URL. On Render: a web service from the repository (`npm install && npm run build`, start `npm start`), `DATABASE_URL` from a managed PostgreSQL instance, `SESSION_SECRET` and `ADMIN_PASSWORD` set in the environment, then `npm run db:setup` once from a shell. Set `NODE_ENV=production` so cookies are marked `Secure`. TLS for managed databases is handled in `src/db/pool.ts`.

Two integrations are optional and off until their credentials exist: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` for durable picture storage, and `RESEND_API_KEY` plus `MAIL_FROM` for email. Without them the shop still runs - pictures go to the app's filesystem and messages go to the log - and the admin says so rather than pretending otherwise.

## Rough edges

- There is no structured logging or metrics: the log is one line per request and one per failure.
- The admin product list paginates but has no bulk actions.
- `src/services/cart.service.ts` reads the cart twice when adding an item (once to find the line, once to cap the quantity); it is correct but not the cheapest possible query.
- The seeded sample orders are inserted directly rather than through `placeOrder`, so they are history, not a record of a checkout.

## License

MIT.
