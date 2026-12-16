# Permissions

Three kinds of visitor. Nothing here is enforced by hiding a button: every row below is checked on the server for that request, before the controller runs.

| | Visitor (no account) | Staff (signed in) | Admin (signed in) |
|---|---|---|---|
| Browse the catalogue, categories and search | yes | yes | yes |
| Open a product page and read stock | yes | yes | yes |
| Add to cart, change quantity, remove | yes | yes | yes |
| Keep a wish list across reloads | yes | yes | yes |
| Check out with cash on delivery or an InstaPay reference | yes | yes | yes |
| Track an order by number and phone | yes | yes | yes |
| Sign in to the admin panel | no | yes | yes |
| See the dashboard, the order list and an order's history | no | yes | yes |
| Change an order's status | no | no | yes |
| Create or edit a product | no | no | yes |
| Add or edit a variant, price or stock | no | no | yes |

## How it is enforced

- **Customer and visitor routes** are open by design. The cart and the wish list belong to the browser session, not to an account, so there is no customer login to protect.
- **`requireAdmin`** runs on the whole `/admin` branch except the login page. A session without an admin gets a redirect to the login page, with a message, rather than a 403: they are not signed in at all.
- **`requireRole('admin')`** runs on the routes that change the shop rather than read it: order status changes, product creation and edits, variant creation and edits. A signed-in **staff** account that reaches one of those gets a 403 page, not a redirect, because it is authenticated and simply not allowed.
- The guard reads the role from the session, which was written at sign-in from the `admin_users.role` column. A session cannot claim a role it was not given.
- Templates render what the role may do, but that is presentation. Removing the button, editing the form in devtools, or posting the request by hand still hits the same guard.

## Tests

- `tests/auth.role.test.ts` covers the guard directly: anonymous is redirected, staff gets 403, admin and staff pass the routes they are allowed.
- `tests/http.test.ts` walks every admin page with a session that is not signed in and asserts each one redirects to the login page, then walks every admin write and asserts it is refused.
