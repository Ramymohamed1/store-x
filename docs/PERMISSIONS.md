# Permissions

Three visitors. Every row is checked on the server for that request; hiding a button protects nothing.

| | Visitor | Staff | Admin |
|---|---|---|---|
| Browse, search, product pages | yes | yes | yes |
| Cart, wish list, checkout, order tracking | yes | yes | yes |
| Sign in to the admin panel | no | yes | yes |
| Read the dashboard, orders, products | no | yes | yes |
| Change an order status | no | no | yes |
| Create or edit a product, variant, price or stock | no | no | yes |

- `requireAdmin` guards the whole `/admin` branch except login. No session gets a redirect to the login page.
- `requireRole('admin')` guards every route that changes the shop. A signed-in staff account gets 403, not a redirect.
- The role comes from the session, written at sign-in from `admin_users.role`. A session cannot claim a role it was not given.
- Tests: `tests/auth.role.test.ts` (anonymous redirected, staff 403, admin allowed) and `tests/http.test.ts` (walks every admin page and write with a session that is not signed in).
