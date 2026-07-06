const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mysql = require("mysql2/promise");

const root = __dirname;
loadEnvFile(path.join(root, ".env"));

const port = Number(process.env.PORT || 4180);
const host = process.env.HOST || "127.0.0.1";

const dbConfig = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "restaurant_ordering_system",
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true
};

const pool = mysql.createPool(dbConfig);
const adminUser = process.env.ADMIN_USER || "owner";
const adminPassword = process.env.ADMIN_PASSWORD || "teabench123";
const adminToken = process.env.ADMIN_TOKEN || crypto.randomBytes(24).toString("hex");
const razorpayKeyId = process.env.RAZORPAY_KEY_ID || "";
const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET || "";
const customerTokens = new Map();
const deliveryAreas = [
  "Opp SDM Engg Clg",
  "Dhavalagiri",
  "SDM Engineering College Campus",
  "Sattur",
  "Navalur",
  "Dharwad Railway Station",
  "Dharwad Bus Stand",
  "Jubilee Circle",
  "Malmaddi",
  "Saptapur",
  "Kelgeri",
  "Kalyan Nagar",
  "Gandhi Nagar Dharwad",
  "Line Bazaar",
  "Vidyagiri",
  "Lakamanahalli",
  "Narendra",
  "Karnatak University Area",
  "Dharwad City",
  "Gokul Road Dharwad Side",
  "Toll Naka Dharwad"
];

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) return;

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = value;
  });
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body is too large"));
        request.destroy();
      }
    });
    request.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    request.on("error", reject);
  });
}

function slugify(value) {
  return value
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function hashPassword(password, salt) {
  return crypto.createHash("sha256").update(`${salt}:${password}`).digest("hex");
}

function publicCustomer(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email || "",
    address: row.address || ""
  };
}

function createCustomerToken(customerId) {
  const token = crypto.randomBytes(24).toString("hex");
  customerTokens.set(token, customerId);
  return token;
}

function isRazorpayConfigured() {
  return razorpayKeyId && razorpayKeySecret && !razorpayKeyId.includes("your_") && !razorpayKeySecret.includes("your_");
}

function postRazorpay(pathname, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const request = https.request({
      hostname: "api.razorpay.com",
      path: pathname,
      method: "POST",
      auth: `${razorpayKeyId}:${razorpayKeySecret}`,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body)
      }
    }, (response) => {
      let responseBody = "";
      response.on("data", (chunk) => {
        responseBody += chunk;
      });
      response.on("end", () => {
        let data = {};
        try {
          data = JSON.parse(responseBody);
        } catch {
          data = { error: { description: responseBody || "Invalid Razorpay response" } };
        }

        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(data);
          return;
        }

        const message = data.error?.description || "Razorpay request failed";
        reject(new Error(message));
      });
    });

    request.on("error", reject);
    request.write(body);
    request.end();
  });
}

function mapRestaurant(row, areas) {
  return {
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    phone: row.phone,
    email: row.email,
    address: row.address,
    deliveryMinutes: row.delivery_minutes,
    openUntil: row.open_until,
    rating: Number(row.rating),
    monthlyPlan: Number(row.monthly_plan),
    setupCharge: Number(row.setup_charge),
    commissionRate: Number(row.commission_rate),
    areas
  };
}

function mapMenuItem(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    category: row.category,
    image: row.image,
    available: Boolean(row.available),
    featured: Boolean(row.featured)
  };
}

async function getRestaurant() {
  const [[restaurant]] = await pool.query("SELECT * FROM restaurants WHERE id = 1");
  const [areaRows] = await pool.query("SELECT name FROM delivery_areas WHERE restaurant_id = 1 ORDER BY sort_order, name");

  if (!restaurant) {
    throw new Error("Restaurant seed data missing. Import database/schema.sql first.");
  }

  return mapRestaurant(restaurant, areaRows.map((row) => row.name));
}

async function getMenu() {
  const [rows] = await pool.query("SELECT * FROM menu_items ORDER BY category, name");
  return rows.map(mapMenuItem);
}

async function getOrderItems(orderIds) {
  if (!orderIds.length) return new Map();

  const [rows] = await pool.query(
    `SELECT order_id, menu_item_id, item_name, price, quantity
     FROM order_items
     WHERE order_id IN (:orderIds)
     ORDER BY id`,
    { orderIds }
  );

  return rows.reduce((itemsByOrder, row) => {
    if (!itemsByOrder.has(row.order_id)) itemsByOrder.set(row.order_id, []);
    itemsByOrder.get(row.order_id).push({
      menuItemId: row.menu_item_id,
      name: row.item_name,
      price: Number(row.price),
      quantity: Number(row.quantity)
    });
    return itemsByOrder;
  }, new Map());
}

async function getOrders(whereSql = "", params = {}) {
  const [rows] = await pool.query(
    `SELECT * FROM orders
     ${whereSql}
     ORDER BY created_at DESC, id DESC
     LIMIT 50`,
    params
  );
  const itemsByOrder = await getOrderItems(rows.map((row) => row.id));

  return rows.map((row) => ({
    id: String(row.id),
    customer: {
      name: row.customer_name,
      phone: row.customer_phone,
      address: row.customer_address || ""
    },
    orderType: row.order_type,
    area: row.area,
    paymentMode: row.payment_mode,
    items: itemsByOrder.get(row.id) || [],
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.delivery_fee),
    total: Number(row.total),
    status: row.status,
    createdAt: row.created_at.toISOString()
  }));
}

async function createCustomer(payload) {
  const name = (payload.name || "").trim();
  const phone = (payload.phone || "").trim();
  const email = (payload.email || "").trim() || null;
  const password = (payload.password || "").trim();
  const address = (payload.address || "").trim() || null;

  if (name.length < 2) {
    const error = new Error("Customer name is required");
    error.statusCode = 400;
    throw error;
  }
  if (phone.length < 8) {
    const error = new Error("Valid phone number is required");
    error.statusCode = 400;
    throw error;
  }
  if (password.length < 6) {
    const error = new Error("Password must be at least 6 characters");
    error.statusCode = 400;
    throw error;
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(password, salt);

  try {
    const [result] = await pool.query(
      `INSERT INTO customers (name, phone, email, password_hash, password_salt, address)
       VALUES (:name, :phone, :email, :passwordHash, :salt, :address)`,
      { name, phone, email, passwordHash, salt, address }
    );
    const [[customer]] = await pool.query("SELECT * FROM customers WHERE id = :id", { id: result.insertId });
    return { token: createCustomerToken(customer.id), customer: publicCustomer(customer) };
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      error.message = "A customer account already exists with this phone or email";
      error.statusCode = 400;
    }
    throw error;
  }
}

async function loginCustomer(payload) {
  const phone = (payload.phone || "").trim();
  const password = (payload.password || "").trim();
  const [[customer]] = await pool.query("SELECT * FROM customers WHERE phone = :phone", { phone });

  if (!customer || hashPassword(password, customer.password_salt) !== customer.password_hash) {
    const error = new Error("Invalid customer login");
    error.statusCode = 401;
    throw error;
  }

  return { token: createCustomerToken(customer.id), customer: publicCustomer(customer) };
}

async function requireCustomer(request) {
  const authorization = request.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const customerId = customerTokens.get(token);

  if (!customerId) {
    const error = new Error("Customer login required");
    error.statusCode = 401;
    throw error;
  }

  const [[customer]] = await pool.query("SELECT * FROM customers WHERE id = :id", { id: customerId });
  if (!customer) {
    const error = new Error("Customer not found");
    error.statusCode = 401;
    throw error;
  }

  return customer;
}

function getOptionalCustomerId(request) {
  const authorization = request.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  return customerTokens.get(token) || null;
}

async function getMetrics() {
  const restaurant = await getRestaurant();
  const [[totals]] = await pool.query(
    `SELECT
      COUNT(*) AS totalOrderCount,
      COALESCE(SUM(total), 0) AS totalRevenue,
      COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END), 0) AS todaysOrderCount,
      COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() THEN total ELSE 0 END), 0) AS todaysRevenue
     FROM orders`
  );

  const totalRevenue = Number(totals.totalRevenue);
  return {
    todaysOrderCount: Number(totals.todaysOrderCount),
    todaysRevenue: Number(totals.todaysRevenue),
    totalOrderCount: Number(totals.totalOrderCount),
    totalRevenue,
    commissionSaved: Math.round(totalRevenue * (restaurant.commissionRate / 100)),
    monthlyPlan: restaurant.monthlyPlan,
    setupCharge: restaurant.setupCharge
  };
}

async function validateOrder(payload) {
  const errors = [];
  const customer = payload.customer || {};
  const requestedItems = Array.isArray(payload.items) ? payload.items : [];

  if (!customer.name || customer.name.trim().length < 2) errors.push("Customer name is required");
  if (!customer.phone || customer.phone.trim().length < 8) errors.push("Valid phone number is required");
  if (payload.orderType !== "Pickup" && (!customer.address || customer.address.trim().length < 5)) {
    errors.push("Delivery address is required");
  }
  if (!requestedItems.length) errors.push("At least one item is required");

  const items = [];
  for (const requestedItem of requestedItems) {
    const quantity = Number(requestedItem.quantity);
    const [[menuItem]] = await pool.query(
      "SELECT * FROM menu_items WHERE id = :id AND available = 1",
      { id: requestedItem.menuItemId }
    );

    if (!menuItem || !Number.isInteger(quantity) || quantity < 1) {
      errors.push("Invalid menu item or quantity");
      continue;
    }

    items.push({
      menuItemId: menuItem.id,
      name: menuItem.name,
      price: Number(menuItem.price),
      quantity
    });
  }

  return { errors, items };
}

async function getOrderPricing(payload) {
  const { errors, items } = await validateOrder(payload);

  if (errors.length) {
    const error = new Error(errors.join(", "));
    error.statusCode = 400;
    throw error;
  }

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = payload.orderType === "Pickup" ? 0 : 20;
  return { items, subtotal, deliveryFee, total: subtotal + deliveryFee };
}

async function createRazorpayOrder(payload) {
  if (!isRazorpayConfigured()) {
    const error = new Error("Razorpay keys are not configured in .env");
    error.statusCode = 400;
    throw error;
  }

  const pricing = await getOrderPricing(payload);
  const receipt = `tb_${Date.now()}`;
  const razorpayOrder = await postRazorpay("/v1/orders", {
    amount: Math.round(pricing.total * 100),
    currency: "INR",
    receipt,
    notes: {
      restaurant: "Tea Bench",
      order_type: payload.orderType === "Pickup" ? "Pickup" : "Delivery"
    }
  });

  return {
    keyId: razorpayKeyId,
    orderId: razorpayOrder.id,
    amount: razorpayOrder.amount,
    currency: razorpayOrder.currency,
    receipt,
    total: pricing.total
  };
}

function verifyRazorpayPayment(payment) {
  if (!isRazorpayConfigured()) {
    const error = new Error("Razorpay keys are not configured in .env");
    error.statusCode = 400;
    throw error;
  }

  if (!payment?.razorpay_order_id || !payment?.razorpay_payment_id || !payment?.razorpay_signature) {
    const error = new Error("Payment verification details are missing");
    error.statusCode = 400;
    throw error;
  }

  const expectedSignature = crypto
    .createHmac("sha256", razorpayKeySecret)
    .update(`${payment.razorpay_order_id}|${payment.razorpay_payment_id}`)
    .digest("hex");

  if (expectedSignature !== payment.razorpay_signature) {
    const error = new Error("Payment verification failed");
    error.statusCode = 400;
    throw error;
  }
}

async function createOrder(payload, customerId = null) {
  const restaurant = await getRestaurant();
  if (payload.paymentMode === "Online payment") {
    verifyRazorpayPayment(payload.payment);
  }
  const { items, subtotal, deliveryFee, total } = await getOrderPricing(payload);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const [result] = await connection.query(
      `INSERT INTO orders
        (customer_id, restaurant_id, customer_name, customer_phone, customer_address, order_type, area, payment_mode, subtotal, delivery_fee, total, status)
       VALUES
        (:customerId, 1, :name, :phone, :address, :orderType, :area, :paymentMode, :subtotal, :deliveryFee, :total, 'New order')`,
      {
        customerId,
        name: payload.customer.name.trim(),
        phone: payload.customer.phone.trim(),
        address: (payload.customer.address || "").trim(),
        orderType: payload.orderType === "Pickup" ? "Pickup" : "Delivery",
        area: payload.area || restaurant.areas[0],
        paymentMode: payload.paymentMode || "Cash on delivery",
        subtotal,
        deliveryFee,
        total
      }
    );

    for (const item of items) {
      await connection.query(
        `INSERT INTO order_items (order_id, menu_item_id, item_name, price, quantity)
         VALUES (:orderId, :menuItemId, :name, :price, :quantity)`,
        {
          orderId: result.insertId,
          menuItemId: item.menuItemId,
          name: item.name,
          price: item.price,
          quantity: item.quantity
        }
      );
    }

    await connection.commit();
    const [orders] = await pool.query("SELECT * FROM orders WHERE id = :id", { id: result.insertId });
    const itemsByOrder = await getOrderItems([result.insertId]);
    const row = orders[0];

    return {
      id: String(row.id),
      customer: {
        name: row.customer_name,
        phone: row.customer_phone,
        address: row.customer_address || ""
      },
      orderType: row.order_type,
      area: row.area,
      paymentMode: row.payment_mode,
      items: itemsByOrder.get(row.id) || [],
      subtotal: Number(row.subtotal),
      deliveryFee: Number(row.delivery_fee),
      total: Number(row.total),
      status: row.status,
      createdAt: row.created_at.toISOString()
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function updateOrderStatus(orderId, status) {
  const allowedStatuses = ["New order", "Accepted", "Preparing", "Out for delivery", "Ready for pickup", "Delivered", "Cancelled"];
  if (!allowedStatuses.includes(status)) {
    const error = new Error("Invalid order status");
    error.statusCode = 400;
    throw error;
  }

  const [result] = await pool.query(
    "UPDATE orders SET status = :status WHERE id = :id",
    { status, id: orderId }
  );

  if (!result.affectedRows) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  const orders = await getOrders();
  return orders.find((order) => order.id === String(orderId));
}

async function createMenuItem(payload) {
  const name = (payload.name || "").trim();
  const price = Number(payload.price);

  if (!name || !Number.isFinite(price) || price < 1) {
    const error = new Error("Menu item name and valid price are required");
    error.statusCode = 400;
    throw error;
  }

  const item = {
    id: `${slugify(name)}-${crypto.randomBytes(3).toString("hex")}`,
    name,
    description: (payload.description || "").trim(),
    price: Math.round(price),
    category: payload.category || "bun-maska",
    image: payload.image || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
    available: payload.available !== false,
    featured: payload.featured === true
  };

  await pool.query(
    `INSERT INTO menu_items
      (id, restaurant_id, name, description, price, category, image, available, featured)
     VALUES
      (:id, 1, :name, :description, :price, :category, :image, :available, :featured)`,
    item
  );

  return item;
}

async function updateMenuItem(itemId, payload) {
  const [[existingItem]] = await pool.query("SELECT * FROM menu_items WHERE id = :id", { id: itemId });
  if (!existingItem) {
    const error = new Error("Menu item not found");
    error.statusCode = 404;
    throw error;
  }

  const nextItem = mapMenuItem(existingItem);
  ["name", "description", "category", "image"].forEach((field) => {
    if (typeof payload[field] === "string") nextItem[field] = payload[field].trim();
  });
  if (payload.price !== undefined && Number.isFinite(Number(payload.price))) {
    nextItem.price = Math.round(Number(payload.price));
  }
  if (payload.available !== undefined) nextItem.available = Boolean(payload.available);
  if (payload.featured !== undefined) nextItem.featured = Boolean(payload.featured);

  await pool.query(
    `UPDATE menu_items
     SET name = :name,
         description = :description,
         price = :price,
         category = :category,
         image = :image,
         available = :available,
         featured = :featured
     WHERE id = :id`,
    nextItem
  );

  return nextItem;
}

async function handleApi(request, response, pathname) {
  if (request.method === "GET" && pathname === "/api/health") {
    await pool.query("SELECT 1");
    sendJson(response, 200, { ok: true, database: dbConfig.database });
    return;
  }

  if (request.method === "GET" && pathname === "/api/restaurant") {
    sendJson(response, 200, await getRestaurant());
    return;
  }

  if (request.method === "GET" && pathname === "/api/menu") {
    sendJson(response, 200, await getMenu());
    return;
  }

  if (request.method === "POST" && pathname === "/api/orders") {
    sendJson(response, 201, await createOrder(await readBody(request), getOptionalCustomerId(request)));
    return;
  }

  if (request.method === "POST" && pathname === "/api/payments/razorpay/order") {
    sendJson(response, 201, await createRazorpayOrder(await readBody(request)));
    return;
  }

  if (request.method === "POST" && pathname === "/api/customers/signup") {
    sendJson(response, 201, await createCustomer(await readBody(request)));
    return;
  }

  if (request.method === "POST" && pathname === "/api/customers/login") {
    sendJson(response, 200, await loginCustomer(await readBody(request)));
    return;
  }

  if (request.method === "GET" && pathname === "/api/customers/me") {
    const customer = await requireCustomer(request);
    sendJson(response, 200, { customer: publicCustomer(customer) });
    return;
  }

  if (request.method === "GET" && pathname === "/api/customers/orders") {
    const customer = await requireCustomer(request);
    sendJson(response, 200, await getOrders("WHERE customer_id = :customerId", { customerId: customer.id }));
    return;
  }

  if (request.method === "POST" && pathname === "/api/admin/login") {
    const payload = await readBody(request);
    if (payload.username === adminUser && payload.password === adminPassword) {
      sendJson(response, 200, { token: adminToken, username: adminUser });
      return;
    }
    sendJson(response, 401, { error: "Invalid admin login" });
    return;
  }

  if (pathname.startsWith("/api/admin/")) {
    requireAdmin(request);
  }

  if (request.method === "GET" && pathname === "/api/admin/orders") {
    sendJson(response, 200, await getOrders());
    return;
  }

  if (request.method === "GET" && pathname === "/api/admin/metrics") {
    sendJson(response, 200, await getMetrics());
    return;
  }

  if (request.method === "GET" && pathname === "/api/admin/menu") {
    sendJson(response, 200, await getMenu());
    return;
  }

  const statusMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
  if (request.method === "PATCH" && statusMatch) {
    const payload = await readBody(request);
    sendJson(response, 200, await updateOrderStatus(statusMatch[1], payload.status));
    return;
  }

  if (request.method === "POST" && pathname === "/api/admin/menu") {
    sendJson(response, 201, await createMenuItem(await readBody(request)));
    return;
  }

  const menuMatch = pathname.match(/^\/api\/admin\/menu\/([^/]+)$/);
  if (request.method === "PATCH" && menuMatch) {
    sendJson(response, 200, await updateMenuItem(menuMatch[1], await readBody(request)));
    return;
  }

  sendJson(response, 404, { error: "API route not found" });
}

function requireAdmin(request) {
  const authorization = request.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (token !== adminToken) {
    const error = new Error("Unauthorized");
    error.statusCode = 401;
    throw error;
  }
}

async function ensureRuntimeSchema() {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS customers (
      id INT PRIMARY KEY AUTO_INCREMENT,
      name VARCHAR(120) NOT NULL,
      phone VARCHAR(40) NOT NULL UNIQUE,
      email VARCHAR(160) UNIQUE,
      password_hash VARCHAR(128) NOT NULL,
      password_salt VARCHAR(64) NOT NULL,
      address VARCHAR(255),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`
  );

  const [columns] = await pool.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = :databaseName
       AND TABLE_NAME = 'orders'
       AND COLUMN_NAME = 'customer_id'`,
    { databaseName: dbConfig.database }
  );

  if (!columns.length) {
    await pool.query("ALTER TABLE orders ADD COLUMN customer_id INT NULL AFTER id");
  }

  await pool.query("DELETE FROM delivery_areas WHERE restaurant_id = 1");
  for (const [index, area] of deliveryAreas.entries()) {
    await pool.query(
      "INSERT INTO delivery_areas (restaurant_id, name, sort_order) VALUES (1, :name, :sortOrder)",
      { name: area, sortOrder: index + 1 }
    );
  }
}

function serveStatic(response, pathname) {
  const requestPath = pathname === "/" ? "/index.html" : pathname === "/admin" ? "/admin.html" : pathname;
  const filePath = path.normalize(path.join(root, decodeURIComponent(requestPath)));

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream"
    });
    response.end(data);
  });
}

ensureRuntimeSchema().then(() => {
  http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, `http://${request.headers.host}`);
      if (url.pathname.startsWith("/api/")) {
        await handleApi(request, response, url.pathname);
        return;
      }

      serveStatic(response, url.pathname);
    } catch (error) {
      sendJson(response, error.statusCode || 500, { error: error.message || "Server error" });
    }
  }).listen(port, host, () => {
    console.log(`Restaurant ordering system running at http://${host}:${port}`);
    console.log(`Using MySQL database '${dbConfig.database}' at ${dbConfig.host}:${dbConfig.port}`);
  });
}).catch((error) => {
  console.error(`Failed to initialize database: ${error.message}`);
  process.exit(1);
});
