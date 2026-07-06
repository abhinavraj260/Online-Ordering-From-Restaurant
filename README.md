# Tea Bench Online Ordering System

This project has two separate working panels:

- Customer website: `http://127.0.0.1:4180/`
- Restaurant owner panel: `http://127.0.0.1:4180/admin`

The customer can place orders. The restaurant owner logs in separately to manage orders and menu items.
Customers can also create an account, log in, auto-fill checkout details, and view their own order history.

## Technologies

- HTML
- CSS
- JavaScript
- Node.js
- MySQL

## Project Structure

```text
tea-bench-ordering-system/
  assets/
    tea-bench-logo.jpg
    menu-bun-maska.jpeg
    menu-pasta-maggi-ramen.jpeg
    menu-appetizers.jpeg
    menu-eggs.jpeg
  database/
    schema.sql
  index.html
  app.js
  admin.html
  admin.js
  styles.css
  server.js
  package.json
  .env.example
  README.md
```

## Step 1: Open Project Folder

```powershell
cd "C:\Users\rjabh\Documents\Codex\2026-05-12\i-have-the-idea-of-developing"
```

## Step 2: Install Packages

If PowerShell blocks `npm`, use `npm.cmd`.

```powershell
npm.cmd install
```

## Step 3: Create MySQL Database

Open MySQL:

```powershell
mysql -u root -p
```

Run:

```sql
SOURCE C:/Users/rjabh/Documents/Codex/2026-05-12/i-have-the-idea-of-developing/database/schema.sql;
```

Then create the project user:

```sql
CREATE USER IF NOT EXISTS 'teabench_user'@'localhost' IDENTIFIED BY 'teabench123';
CREATE USER IF NOT EXISTS 'teabench_user'@'127.0.0.1' IDENTIFIED BY 'teabench123';

GRANT ALL PRIVILEGES ON restaurant_ordering_system.* TO 'teabench_user'@'localhost';
GRANT ALL PRIVILEGES ON restaurant_ordering_system.* TO 'teabench_user'@'127.0.0.1';

FLUSH PRIVILEGES;
exit;
```

## Step 4: Create `.env`

```powershell
copy .env.example .env
```

Set it like this:

```text
PORT=4180
HOST=127.0.0.1

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=teabench_user
DB_PASSWORD=teabench123
DB_NAME=restaurant_ordering_system

ADMIN_USER=owner
ADMIN_PASSWORD=teabench123
```

## Step 5: Start Server

```powershell
node server.js
```

## Step 6: Use Customer Website

Open:

```text
http://127.0.0.1:4180/
```

Customer can:

- View Tea Bench menu
- Create customer account
- Login as customer
- View own order history
- Add items to cart
- Select delivery or pickup
- Place order

Customer cannot:

- Change order status
- Add menu items
- Hide menu items

Customer account:

```text
Open http://127.0.0.1:4180/
Go to Customer login
Create account with name, phone, password, and address
Login with phone and password
```

If you see this message:

```text
Customer account already exists with this phone or email
```

Use the login form instead of creating a new account, or create a new account with a different phone/email.

Delivery areas are seeded for nearby places around Tea Bench / SDM Engineering College within roughly a 10 km service radius, including Dhavalagiri, Sattur, Navalur, Dharwad Railway Station, Dharwad Bus Stand, Jubilee Circle, Malmaddi, Saptapur, Kelgeri, Kalyan Nagar, Line Bazaar, Vidyagiri, Lakamanahalli, Narendra, and nearby Dharwad city areas.

## Step 7: Use Restaurant Owner Panel

Open:

```text
http://127.0.0.1:4180/admin
```

Login:

```text
Username: owner
Password: teabench123
```

Owner can:

- View latest orders
- Change order status
- Add menu item
- Mark items available/unavailable
- View sales and commission-saved metrics

## API Routes

Customer/public:

```text
GET  /api/health
GET  /api/restaurant
GET  /api/menu
POST /api/orders
POST /api/payments/razorpay/order
```

Admin/protected:

```text
POST  /api/admin/login
GET   /api/admin/orders
GET   /api/admin/metrics
GET   /api/admin/menu
POST  /api/admin/menu
PATCH /api/admin/menu/:id
PATCH /api/admin/orders/:id/status
```

Customer account:

```text
POST /api/customers/signup
POST /api/customers/login
GET  /api/customers/me
GET  /api/customers/orders
```

## If You Change `.env`

Always restart server:

```powershell
taskkill /F /IM node.exe
node server.js
```

## Razorpay Payment Gateway

Create Razorpay API keys from your Razorpay Dashboard and set them in `.env`:

```text
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

Flow:

1. Customer selects `Online payment`.
2. Backend creates a Razorpay Order.
3. Browser opens Razorpay Checkout.
4. Razorpay returns payment id, order id, and signature.
5. Backend verifies the signature.
6. Tea Bench order is saved only after successful verification.

For testing, use Razorpay test mode keys. Cash on delivery and UPI on delivery do not require Razorpay.
