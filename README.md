# Secangkir Cafe & Mart — website

HTML · CSS · JavaScript front end, PHP + MySQL back end, made for XAMPP.

## Run it

1. Put the project folder in `C:\xampp\htdocs\SecangkirCafe`.
2. Copy `api/config.example.php` to `api/config.php` and fill it in (see below).
   `config.php` holds your passwords, so it is kept out of git on purpose.
3. Open the **XAMPP Control Panel** and start **Apache** and **MySQL**.
4. Visit <http://localhost/SecangkirCafe/>. (Opening the .html files by double-clicking will not work, because the menu comes from PHP.)

The first page load creates the `secangkir_cafe` database, its tables and all 45 menu items automatically
from `database/secangkir_cafe.sql`. You can also import that file yourself in phpMyAdmin.

### Database login

Set the login in `api/config.php`. XAMPP's default is user `root` with an empty password.
`DB_PORT` must match the `port=` value in `C:\xampp\mysql\bin\my.ini` (usually 3306). If another MySQL
server (for example a Windows **MySQL80** service) already uses 3306, XAMPP's MySQL is often moved to 3307.
A wrong port makes the site connect to the other server and fail with "Access denied".

## Pages

| Page            | What it does                                                             |
|-----------------|--------------------------------------------------------------------------|
| `index.html`    | Home: hero, about, popular items, category shortcuts                     |
| `products.html` | Full menu with category filters, search and add-to-cart                  |
| `order.html`    | Cart, customer details (dine-in / takeaway / delivery), place order      |
| `contact.html`  | Contact details, opening hours, message form                             |

## Admin page

Open <http://localhost/SecangkirCafe/admin.html> (it is not linked from the public site).
Log in with the password you set as `ADMIN_PASSWORD` in `api/config.php`.
The admin login stays disabled while that setting is empty.

- **Orders**: newest first, filter by status, and change each order's status
  (Pending → Preparing → Ready → Completed, or Cancelled). The page checks for new orders every 30 seconds.
- **Messages**: contact-form messages, with reply-by-email and mark as read/unread.
- **Menu**: change prices, hide or show items, and choose which items appear under “Popular” on the home page.
  Changes save as soon as you make them.

## Where things live

```
api/config.php      DB login, admin password, delivery fee (local only, not in git)
api/config.example.php   template for config.php
api/db.php          connection, auto-install, JSON helpers
api/products.php    GET  menu (categories + products)
api/order.php       POST new order (prices re-checked from the database)
api/contact.php     POST contact message
api/admin.php       admin login, orders, messages, menu edits (needs session)
database/*.sql      tables + menu data (prices in RM)
admin.html + js/admin.js + css/admin.css   the admin page
js/main.js          SITE details (address, phone, hours), cart, shared UI
css/style.css       all styling
image/              menu photos
```

## Common changes

- **Address, phone, email, hours, social links:** edit `SITE` at the top of `js/main.js`.
  The address and phone are set; email and hours are still placeholders.
- **Prices, names, adding or hiding items:** edit the `products` table in phpMyAdmin.
  Set `is_available = 0` to hide an item, or `is_featured = 1` to show it under “Popular” on the home page.
- **Delivery fee:** `DELIVERY_FEE` in `api/config.php`.
- **Orders and messages:** the `orders`, `order_items` and `contact_messages` tables in phpMyAdmin.
