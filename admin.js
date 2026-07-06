const adminApi = {
  login: "/api/admin/login",
  menu: "/api/admin/menu",
  orders: "/api/admin/orders",
  metrics: "/api/admin/metrics"
};

const categoryLabels = {
  "bun-maska": "Bun Maska",
  pasta: "Pasta",
  maggi: "Maggi",
  ramen: "Ramen",
  fries: "Fries",
  soup: "Soup",
  eggs: "Eggs",
  sandwich: "Sandwich"
};

let adminToken = localStorage.getItem("teaBenchAdminToken") || "";
let menu = [];
let orders = [];
let metrics = null;

const loginSection = document.querySelector("#loginSection");
const adminPanel = document.querySelector("#adminPanel");
const loginForm = document.querySelector("#loginForm");
const loginMessage = document.querySelector("#loginMessage");
const logoutButton = document.querySelector("#logoutButton");
const apiStatus = document.querySelector("#apiStatus");
const orderFeed = document.querySelector("#orderFeed");
const todayOrders = document.querySelector("#todayOrders");
const todayRevenue = document.querySelector("#todayRevenue");
const commissionSaved = document.querySelector("#commissionSaved");
const monthlyPlan = document.querySelector("#monthlyPlan");
const menuAdminList = document.querySelector("#menuAdminList");
const addItemForm = document.querySelector("#addItemForm");

const formatRupees = (value) => `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });
  const data = await response.json();

  if (!response.ok) {
    const message = data.error || (data.errors || []).join(", ") || "Request failed";
    throw new Error(message);
  }

  return data;
}

function setStatus(message, type = "success") {
  apiStatus.textContent = message;
  apiStatus.dataset.type = type;
}

function showLoggedIn() {
  loginSection.classList.add("hidden");
  adminPanel.classList.remove("hidden");
  logoutButton.classList.remove("hidden");
}

function showLoggedOut(message = "") {
  adminToken = "";
  localStorage.removeItem("teaBenchAdminToken");
  loginSection.classList.remove("hidden");
  adminPanel.classList.add("hidden");
  logoutButton.classList.add("hidden");
  loginMessage.textContent = message;
}

async function loadAdminData() {
  try {
    [menu, orders, metrics] = await Promise.all([
      requestJson(adminApi.menu),
      requestJson(adminApi.orders),
      requestJson(adminApi.metrics)
    ]);
    showLoggedIn();
    renderDashboard();
    renderMenuAdmin();
    setStatus("Owner panel connected. Orders and menu are live.");
  } catch (error) {
    showLoggedOut(error.message === "Unauthorized" ? "Please login again." : error.message);
  }
}

function renderDashboard() {
  todayOrders.textContent = `${metrics.todaysOrderCount} orders`;
  todayRevenue.textContent = `${formatRupees(metrics.todaysRevenue)} revenue retained by restaurant`;
  commissionSaved.textContent = formatRupees(metrics.commissionSaved);
  monthlyPlan.textContent = formatRupees(metrics.monthlyPlan);

  orderFeed.innerHTML = orders.slice(0, 12).map((order) => `
    <li>
      <strong>#${order.id}</strong>
      <span>${order.customer.name} - ${order.items.map((item) => `${item.quantity}x ${item.name}`).join(", ")}</span>
      <label>
        <span class="sr-only">Status</span>
        <select data-order-status="${order.id}">
          ${["New order", "Accepted", "Preparing", "Out for delivery", "Ready for pickup", "Delivered", "Cancelled"].map((status) => `
            <option ${order.status === status ? "selected" : ""}>${status}</option>
          `).join("")}
        </select>
      </label>
    </li>
  `).join("");
}

function renderMenuAdmin() {
  menuAdminList.innerHTML = menu.map((item) => `
    <li>
      <div>
        <strong>${item.name}</strong>
        <span>${formatRupees(item.price)} - ${categoryLabels[item.category] || item.category}</span>
      </div>
      <label class="switch-row">
        <input type="checkbox" data-menu-available="${item.id}" ${item.available ? "checked" : ""}>
        Available
      </label>
    </li>
  `).join("");
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);

  try {
    const result = await requestJson(adminApi.login, {
      method: "POST",
      body: JSON.stringify({
        username: formData.get("username").toString(),
        password: formData.get("password").toString()
      })
    });
    adminToken = result.token;
    localStorage.setItem("teaBenchAdminToken", adminToken);
    loginMessage.textContent = "";
    await loadAdminData();
  } catch (error) {
    loginMessage.textContent = error.message;
  }
});

logoutButton.addEventListener("click", () => {
  showLoggedOut("Logged out.");
});

document.body.addEventListener("change", async (event) => {
  const statusSelect = event.target.closest("[data-order-status]");
  const availabilityInput = event.target.closest("[data-menu-available]");

  try {
    if (statusSelect) {
      const updatedOrder = await requestJson(`/api/admin/orders/${statusSelect.dataset.orderStatus}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: statusSelect.value })
      });
      orders = orders.map((order) => order.id === updatedOrder.id ? updatedOrder : order);
      setStatus(`Order #${updatedOrder.id} status updated to ${updatedOrder.status}.`);
    }

    if (availabilityInput) {
      const updatedItem = await requestJson(`/api/admin/menu/${availabilityInput.dataset.menuAvailable}`, {
        method: "PATCH",
        body: JSON.stringify({ available: availabilityInput.checked })
      });
      menu = menu.map((item) => item.id === updatedItem.id ? updatedItem : item);
      renderMenuAdmin();
      setStatus(`${updatedItem.name} is now ${updatedItem.available ? "available" : "hidden from customers"}.`);
    }
  } catch (error) {
    setStatus(error.message, "error");
    await loadAdminData();
  }
});

addItemForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const payload = {
    name: formData.get("name").toString(),
    price: Number(formData.get("price")),
    category: formData.get("category").toString(),
    description: formData.get("description").toString(),
    image: formData.get("image").toString(),
    available: true
  };

  try {
    const item = await requestJson(adminApi.menu, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    menu.push(item);
    renderMenuAdmin();
    form.reset();
    setStatus(`${item.name} added to the live menu.`);
  } catch (error) {
    setStatus(error.message, "error");
  }
});

if (adminToken) {
  loadAdminData();
}
