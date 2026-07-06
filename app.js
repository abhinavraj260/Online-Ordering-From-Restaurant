const api = {
  restaurant: "/api/restaurant",
  menu: "/api/menu",
  orders: "/api/orders",
  customerLogin: "/api/customers/login",
  customerSignup: "/api/customers/signup",
  customerMe: "/api/customers/me",
  customerOrders: "/api/customers/orders",
  razorpayOrder: "/api/payments/razorpay/order"
};

let restaurant = null;
let menu = [];
let activeCategory = "all";
const cart = new Map();
let customerToken = localStorage.getItem("teaBenchCustomerToken") || "";
let customer = null;
let customerOrders = [];

const formatRupees = (value) => `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;

const menuGrid = document.querySelector("#menuGrid");
const cartCount = document.querySelector("#cartCount");
const cartItems = document.querySelector("#cartItems");
const cartTotal = document.querySelector("#cartTotal");
const cartDrawer = document.querySelector("#cartDrawer");
const overlay = document.querySelector("#overlay");
const checkoutLink = document.querySelector("#checkoutLink");
const orderMessage = document.querySelector("#orderMessage");
const customerStatus = document.querySelector("#customerStatus");
const customerLoggedOut = document.querySelector("#customerLoggedOut");
const customerLoggedIn = document.querySelector("#customerLoggedIn");
const customerWelcome = document.querySelector("#customerWelcome");
const customerDetails = document.querySelector("#customerDetails");
const customerOrdersList = document.querySelector("#customerOrders");
const customerLoginForm = document.querySelector("#customerLoginForm");
const customerSignupForm = document.querySelector("#customerSignupForm");
const customerLogout = document.querySelector("#customerLogout");
const useLocationButton = document.querySelector("#useLocationButton");

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(customerToken ? { Authorization: `Bearer ${customerToken}` } : {}),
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
  customerStatus.textContent = message;
  customerStatus.dataset.type = type;
}

async function loadData() {
  try {
    [restaurant, menu] = await Promise.all([
      requestJson(api.restaurant),
      requestJson(api.menu)
    ]);

    hydrateRestaurant();
    renderMenu();
    renderCart();
    await loadCustomer();
    setStatus("Menu loaded. You can place an order now.");
  } catch (error) {
    setStatus(`Backend error: ${error.message}`, "error");
  }
}

async function loadCustomer() {
  if (!customerToken) {
    renderCustomerAccount();
    return;
  }

  try {
    const data = await requestJson(api.customerMe);
    customer = data.customer;
    customerOrders = await requestJson(api.customerOrders);
    fillCheckoutFromCustomer();
    renderCustomerAccount();
  } catch {
    customerToken = "";
    customer = null;
    customerOrders = [];
    localStorage.removeItem("teaBenchCustomerToken");
    renderCustomerAccount();
  }
}

function fillCheckoutFromCustomer() {
  if (!customer) return;

  const form = document.querySelector("#checkoutForm");
  form.elements.name.value = customer.name || "";
  form.elements.phone.value = customer.phone || "";
  form.elements.address.value = customer.address || "";
}

function renderCustomerAccount() {
  if (!customer) {
    customerLoggedOut.classList.remove("hidden");
    customerLoggedIn.classList.add("hidden");
    return;
  }

  customerLoggedOut.classList.add("hidden");
  customerLoggedIn.classList.remove("hidden");
  customerWelcome.textContent = `Welcome, ${customer.name}`;
  customerDetails.textContent = `${customer.phone}${customer.email ? ` - ${customer.email}` : ""}`;

  if (!customerOrders.length) {
    customerOrdersList.innerHTML = "<li>No orders yet.</li>";
    return;
  }

  customerOrdersList.innerHTML = customerOrders.map((order) => `
    <li>
      <div>
        <strong>#${order.id} - ${order.status}</strong>
        <span>${order.items.map((item) => `${item.quantity}x ${item.name}`).join(", ")} - ${formatRupees(order.total)}</span>
      </div>
    </li>
  `).join("");
}

function hydrateRestaurant() {
  if (!restaurant) return;

  document.querySelectorAll("[data-restaurant-name]").forEach((element) => {
    element.textContent = restaurant.name;
  });
  document.querySelector("[data-restaurant-tagline]").textContent = restaurant.tagline;
  document.querySelector("[data-restaurant-description]").textContent = `${restaurant.description} Order directly from Tea Bench.`;
  document.querySelector("[data-delivery-minutes]").textContent = `${restaurant.deliveryMinutes} min delivery`;
  document.querySelector("[data-open-until]").textContent = `Open until ${restaurant.openUntil}`;
  document.querySelector("[data-rating]").textContent = `${restaurant.rating} customer rating`;

  const areaSelect = document.querySelector("#area");
  areaSelect.innerHTML = restaurant.areas.map((area) => `<option>${area}</option>`).join("");
}

function renderMenu() {
  const items = menu.filter((item) => item.available && (activeCategory === "all" || item.category === activeCategory));

  if (!items.length) {
    menuGrid.innerHTML = '<p class="empty-state">No menu items available in this category.</p>';
  } else {
    menuGrid.innerHTML = items.map((item) => `
      <article class="menu-card">
        <img src="${item.image}" alt="${item.name}">
        <div class="menu-card-content">
          <h3>${item.name}</h3>
          <p>${item.description}</p>
          <div class="menu-card-footer">
            <span class="price">${formatRupees(item.price)}</span>
            <button type="button" data-add="${item.id}">Add</button>
          </div>
        </div>
      </article>
    `).join("");
  }

  renderFeaturedPromos();
}

function renderFeaturedPromos() {
  const featuredItems = menu.filter((item) => item.featured && item.available).slice(0, 2);
  const promoGrid = document.querySelector("#promoGrid");

  promoGrid.innerHTML = featuredItems.map((item) => `
    <article class="promo">
      <img src="${item.image}" alt="${item.name}">
      <div>
        <h3>${item.name}</h3>
        <p>${item.description}</p>
        <strong>${formatRupees(item.price)}</strong>
      </div>
    </article>
  `).join("");
}

function getCartSummary() {
  return [...cart.entries()].reduce((summary, [id, quantity]) => {
    const item = menu.find((menuItem) => menuItem.id === id);
    if (!item) return summary;
    summary.quantity += quantity;
    summary.subtotal += item.price * quantity;
    return summary;
  }, { quantity: 0, subtotal: 0 });
}

function renderCart() {
  const summary = getCartSummary();
  const orderType = document.querySelector("#orderType").value;
  const deliveryFee = summary.quantity && orderType !== "Pickup" ? 20 : 0;
  cartCount.textContent = summary.quantity;
  cartTotal.textContent = formatRupees(summary.subtotal + deliveryFee);

  if (summary.quantity === 0) {
    cartItems.innerHTML = '<p class="empty-cart">Your cart is empty. Add a Tea Bench item to begin.</p>';
    return;
  }

  cartItems.innerHTML = [...cart.entries()].map(([id, quantity]) => {
    const item = menu.find((menuItem) => menuItem.id === id);
    return `
      <div class="cart-line">
        <div>
          <h3>${item.name}</h3>
          <span>${formatRupees(item.price)} each</span>
        </div>
        <div class="quantity" aria-label="Quantity for ${item.name}">
          <button type="button" data-remove="${id}" aria-label="Remove one ${item.name}">-</button>
          <span>${quantity}</span>
          <button type="button" data-add="${id}" aria-label="Add one ${item.name}">+</button>
        </div>
      </div>
    `;
  }).join("") + `<p class="fee-note">${orderType === "Pickup" ? "Pickup selected. No delivery fee." : "Delivery fee: Rs. 20"}</p>`;
}

function addItem(id) {
  cart.set(id, (cart.get(id) || 0) + 1);
  renderCart();
}

function removeItem(id) {
  const quantity = cart.get(id) || 0;
  if (quantity <= 1) {
    cart.delete(id);
  } else {
    cart.set(id, quantity - 1);
  }
  renderCart();
}

function openCart() {
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  overlay.classList.add("show");
}

function closeCart() {
  cartDrawer.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  overlay.classList.remove("show");
}

document.querySelector("#openCart").addEventListener("click", openCart);
document.querySelector("#closeCart").addEventListener("click", closeCart);
overlay.addEventListener("click", closeCart);
checkoutLink.addEventListener("click", closeCart);
document.querySelector("#orderType").addEventListener("change", renderCart);

document.querySelector(".category-tabs").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-category]");
  if (!button) return;

  activeCategory = button.dataset.category;
  document.querySelectorAll(".category-tabs button").forEach((tab) => {
    tab.classList.toggle("active", tab === button);
  });
  renderMenu();
});

document.body.addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add]");
  const removeButton = event.target.closest("[data-remove]");

  if (addButton) {
    addItem(addButton.dataset.add);
    openCart();
  }

  if (removeButton) {
    removeItem(removeButton.dataset.remove);
  }
});

document.querySelector("#checkoutForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const summary = getCartSummary();

  if (summary.quantity === 0) {
    orderMessage.textContent = "Add at least one item before placing the order.";
    openCart();
    return;
  }

  const formData = new FormData(form);
  const payload = {
    customer: {
      name: formData.get("name").toString(),
      phone: formData.get("phone").toString(),
      address: formData.get("address").toString()
    },
    orderType: document.querySelector("#orderType").value,
    area: document.querySelector("#area").value,
    paymentMode: document.querySelector("#paymentMode").value,
    items: [...cart.entries()].map(([menuItemId, quantity]) => ({ menuItemId, quantity }))
  };

  try {
    const order = payload.paymentMode === "Online payment"
      ? await placeOnlinePaymentOrder(payload)
      : await saveRestaurantOrder(payload);

    orderMessage.textContent = `Order #${order.id} placed. Tea Bench has received your order.`;
    setStatus(`Order #${order.id} placed successfully.`);
    cart.clear();
    form.reset();
    fillCheckoutFromCustomer();
    renderCart();
    await loadCustomer();
  } catch (error) {
    orderMessage.textContent = error.message;
    setStatus(error.message, "error");
  }
});

async function saveRestaurantOrder(payload) {
  return requestJson(api.orders, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

async function placeOnlinePaymentOrder(payload) {
  if (!window.Razorpay) {
    throw new Error("Razorpay Checkout could not load. Check your internet connection.");
  }

  const paymentOrder = await requestJson(api.razorpayOrder, {
    method: "POST",
    body: JSON.stringify(payload)
  });

  const response = await openRazorpayCheckout(paymentOrder, payload);
  return saveRestaurantOrder({
    ...payload,
    payment: response
  });
}

function openRazorpayCheckout(paymentOrder, payload) {
  return new Promise((resolve, reject) => {
    const options = {
      key: paymentOrder.keyId,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency,
      name: "Tea Bench",
      description: "Online food order",
      order_id: paymentOrder.orderId,
      prefill: {
        name: payload.customer.name,
        contact: payload.customer.phone
      },
      notes: {
        address: payload.customer.address
      },
      theme: {
        color: "#d77b18"
      },
      handler: (response) => resolve(response),
      modal: {
        ondismiss: () => reject(new Error("Payment cancelled."))
      }
    };

    const checkout = new window.Razorpay(options);
    checkout.open();
  });
}

customerLoginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);

  try {
    const data = await requestJson(api.customerLogin, {
      method: "POST",
      body: JSON.stringify({
        phone: formData.get("phone").toString(),
        password: formData.get("password").toString()
      })
    });
    customerToken = data.token;
    localStorage.setItem("teaBenchCustomerToken", customerToken);
    customer = data.customer;
    form.reset();
    await loadCustomer();
    setStatus("Customer login successful.");
  } catch (error) {
    setStatus(error.message, "error");
  }
});

customerSignupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);

  try {
    const data = await requestJson(api.customerSignup, {
      method: "POST",
      body: JSON.stringify({
        name: formData.get("name").toString(),
        phone: formData.get("phone").toString(),
        email: formData.get("email").toString(),
        password: formData.get("password").toString(),
        address: formData.get("address").toString()
      })
    });
    customerToken = data.token;
    localStorage.setItem("teaBenchCustomerToken", customerToken);
    customer = data.customer;
    form.reset();
    await loadCustomer();
    setStatus("Customer account created.");
  } catch (error) {
    setStatus(error.message, "error");
  }
});

useLocationButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("Your browser does not support live location.", "error");
    return;
  }

  useLocationButton.textContent = "Fetching location...";
  useLocationButton.disabled = true;

  navigator.geolocation.getCurrentPosition((position) => {
    const latitude = position.coords.latitude.toFixed(6);
    const longitude = position.coords.longitude.toFixed(6);
    const mapsLink = `https://www.google.com/maps?q=${latitude},${longitude}`;
    const addressField = document.querySelector("#checkoutForm").elements.address;
    addressField.value = `Live location: ${mapsLink}`;
    setStatus("Live location added to address.");
    useLocationButton.textContent = "Use current location";
    useLocationButton.disabled = false;
  }, () => {
    setStatus("Location permission denied or unavailable.", "error");
    useLocationButton.textContent = "Use current location";
    useLocationButton.disabled = false;
  }, {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 0
  });
});

customerLogout.addEventListener("click", () => {
  customerToken = "";
  customer = null;
  customerOrders = [];
  localStorage.removeItem("teaBenchCustomerToken");
  renderCustomerAccount();
  setStatus("Customer logged out.");
});

loadData();
