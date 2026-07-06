CREATE DATABASE IF NOT EXISTS restaurant_ordering_system
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE restaurant_ordering_system;

DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS menu_items;
DROP TABLE IF EXISTS delivery_areas;
DROP TABLE IF EXISTS restaurants;

CREATE TABLE restaurants (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  tagline VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(120) NOT NULL,
  address VARCHAR(255) NOT NULL,
  delivery_minutes VARCHAR(40) NOT NULL,
  open_until VARCHAR(40) NOT NULL,
  rating DECIMAL(2, 1) NOT NULL DEFAULT 4.8,
  monthly_plan DECIMAL(10, 2) NOT NULL DEFAULT 2499.00,
  setup_charge DECIMAL(10, 2) NOT NULL DEFAULT 14999.00,
  commission_rate DECIMAL(5, 2) NOT NULL DEFAULT 25.00,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE delivery_areas (
  id INT PRIMARY KEY AUTO_INCREMENT,
  restaurant_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
);

CREATE TABLE menu_items (
  id VARCHAR(80) PRIMARY KEY,
  restaurant_id INT NOT NULL,
  name VARCHAR(140) NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'tea-snacks',
  image VARCHAR(500) NOT NULL,
  available TINYINT(1) NOT NULL DEFAULT 1,
  featured TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
);

CREATE TABLE customers (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(40) NOT NULL UNIQUE,
  email VARCHAR(160) UNIQUE,
  password_hash VARCHAR(128) NOT NULL,
  password_salt VARCHAR(64) NOT NULL,
  address VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE orders (
  id INT PRIMARY KEY AUTO_INCREMENT,
  customer_id INT,
  restaurant_id INT NOT NULL,
  customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(40) NOT NULL,
  customer_address VARCHAR(255),
  order_type ENUM('Delivery', 'Pickup') NOT NULL DEFAULT 'Delivery',
  area VARCHAR(120) NOT NULL,
  payment_mode VARCHAR(80) NOT NULL,
  subtotal DECIMAL(10, 2) NOT NULL,
  delivery_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total DECIMAL(10, 2) NOT NULL,
  status ENUM('New order', 'Accepted', 'Preparing', 'Out for delivery', 'Ready for pickup', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'New order',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
);

CREATE TABLE order_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  order_id INT NOT NULL,
  menu_item_id VARCHAR(80) NOT NULL,
  item_name VARCHAR(140) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  quantity INT NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
);

INSERT INTO restaurants (
  id, name, tagline, description, phone, email, address,
  delivery_minutes, open_until, rating, monthly_plan, setup_charge, commission_rate
) VALUES (
  1,
  'Tea Bench',
  'Chai, bun maska, snacks and quick bites',
  'Tea Bench serves chai-time favourites, bun maska, pasta, maggi, ramen, soups, fries, and egg specials near SDM Engineering College, Dharwad.',
  '+91 81234 24413',
  'orders@teabench.example',
  'Opp SDM Engg Clg, Dharwad',
  '20-30',
  '10:30 PM',
  4.8,
  2499.00,
  14999.00,
  25.00
);

INSERT INTO delivery_areas (restaurant_id, name, sort_order) VALUES
  (1, 'Opp SDM Engg Clg', 1),
  (1, 'Dhavalagiri', 2),
  (1, 'SDM Engineering College Campus', 3),
  (1, 'Sattur', 4),
  (1, 'Navalur', 5),
  (1, 'Dharwad Railway Station', 6),
  (1, 'Dharwad Bus Stand', 7),
  (1, 'Jubilee Circle', 8),
  (1, 'Malmaddi', 9),
  (1, 'Saptapur', 10),
  (1, 'Kelgeri', 11),
  (1, 'Kalyan Nagar', 12),
  (1, 'Gandhi Nagar Dharwad', 13),
  (1, 'Line Bazaar', 14),
  (1, 'Vidyagiri', 15),
  (1, 'Lakamanahalli', 16),
  (1, 'Narendra', 17),
  (1, 'Karnatak University Area', 18),
  (1, 'Dharwad City', 19),
  (1, 'Gokul Road Dharwad Side', 20),
  (1, 'Toll Naka Dharwad', 21);

INSERT INTO menu_items (id, restaurant_id, name, description, price, category, image, available, featured) VALUES
  ('bun-maska', 1, 'Bun Maska', 'Soft bun with a buttery maska spread, perfect with tea.', 15.00, 'bun-maska', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80', 1, 1),
  ('chocolate-bun-maska', 1, 'Chocolate Bun Maska', 'Bun maska with a sweet chocolate filling.', 20.00, 'bun-maska', 'https://images.unsplash.com/photo-1608198093002-ad4e005484ec?auto=format&fit=crop&w=800&q=80', 1, 1),
  ('bun-maska-jam', 1, 'Bun Maska Jam', 'Buttered bun with a layer of sweet fruit jam.', 20.00, 'bun-maska', 'https://images.unsplash.com/photo-1486887396153-fa416526c108?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('bun-maska-tea', 1, 'Bun Maska + Tea', 'Classic bun maska served with a hot glass of tea.', 25.00, 'bun-maska', 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=800&q=80', 1, 1),
  ('bread-butter-jam', 1, 'Bread Butter N Jam', 'Bread slices layered with butter and jam.', 20.00, 'bun-maska', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('chocolate-bun', 1, 'Chocolate Bun', 'Soft bun filled with chocolate spread.', 20.00, 'bun-maska', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('chocolate-bread', 1, 'Chocolate Bread', 'Bread slices with a chocolate spread filling.', 20.00, 'bun-maska', 'https://images.unsplash.com/photo-1598373182133-52452f7691ef?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('peanut-butter-jam', 1, 'Peanut Butter N Jam', 'Bread with peanut butter and jam.', 30.00, 'bun-maska', 'https://images.unsplash.com/photo-1554998171-706e730d721d?auto=format&fit=crop&w=800&q=80', 1, 0),

  ('tricolor-masala-pasta', 1, 'Tricolor Masala Pasta', 'Saucy tricolor pasta tossed with Indian masala.', 60.00, 'pasta', 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=80', 1, 1),
  ('masala-pasta', 1, 'Masala Pasta', 'Pasta cooked in a spicy masala sauce.', 60.00, 'pasta', 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('cheese-pasta', 1, 'Cheese Pasta', 'Creamy cheese pasta with a rich sauce.', 60.00, 'pasta', 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('tomato-cheese-pasta', 1, 'Tomato Cheese Pasta', 'Tomato pasta finished with cheese.', 60.00, 'pasta', 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=800&q=80', 1, 0),

  ('plain-maggi', 1, 'Plain Maggi', 'Simple hot Maggi noodles.', 30.00, 'maggi', 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=800&q=80', 1, 1),
  ('veg-masala-maggi', 1, 'Veg Masala Maggi', 'Maggi noodles with vegetables and masala.', 40.00, 'maggi', 'https://images.unsplash.com/photo-1631452180539-96aca7d48617?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('cheese-maggi', 1, 'Cheese Maggi', 'Masala Maggi topped with cheese.', 50.00, 'maggi', 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('egg-maggi', 1, 'Egg Maggi', 'Maggi noodles cooked with egg.', 60.00, 'maggi', 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('parcel-extra', 1, 'Parcel Extra', 'Extra parcel packing charge.', 5.00, 'maggi', 'https://images.unsplash.com/photo-1580674684081-7617fbf3d745?auto=format&fit=crop&w=800&q=80', 1, 0),

  ('hot-spicy-veg-ramen', 1, 'Hot n Spicy Veg Ramen', 'Spicy vegetarian Korean-style ramen.', 80.00, 'ramen', 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80', 1, 1),
  ('hot-spicy-egg-ramen', 1, 'Hot n Spicy Egg Ramen', 'Spicy ramen topped with egg.', 100.00, 'ramen', 'https://images.unsplash.com/photo-1617093727343-374698b1b08d?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('hot-spicy-kimchi-veg', 1, 'Hot n Spicy Kimchi Veg', 'Vegetarian kimchi ramen with spicy broth.', 80.00, 'ramen', 'https://images.unsplash.com/photo-1591814468924-caf88d1232e1?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('hot-spicy-kimchi-egg', 1, 'Hot n Spicy Kimchi Egg', 'Kimchi ramen with egg and spicy broth.', 100.00, 'ramen', 'https://images.unsplash.com/photo-1637024696628-02cb19cc1829?auto=format&fit=crop&w=800&q=80', 1, 0),

  ('classic-salted-fries', 1, 'Classic Salted Fries', 'Air fried classic salted french fries.', 65.00, 'fries', 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80', 1, 1),
  ('chat-masala-fries', 1, 'Chat Masala Fries', 'Air fried fries tossed with chat masala.', 70.00, 'fries', 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('peri-peri-fries', 1, 'Peri-Peri Masala Fries', 'Air fried fries with peri-peri masala.', 75.00, 'fries', 'https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=800&q=80', 1, 0),

  ('manchow-soup', 1, 'Manchow Soup', 'Hot manchow soup with savoury spices.', 20.00, 'soup', 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('mix-vegetable-soup', 1, 'Mix Vegetable Soup', 'Warm vegetable soup with mixed vegetables.', 20.00, 'soup', 'https://images.unsplash.com/photo-1604152135912-04a022e23696?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('sweet-corn-veg-soup', 1, 'Sweet Corn Veg Soup', 'Sweet corn vegetable soup.', 20.00, 'soup', 'https://images.unsplash.com/photo-1625944525533-473f1a3d54e7?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('tomato-soup', 1, 'Tomato Soup', 'Classic tomato soup served hot.', 20.00, 'soup', 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80', 1, 0),

  ('half-fry', 1, 'Half Fry', 'Simple half-fried egg.', 20.00, 'eggs', 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('full-fry', 1, 'Full Fry', 'Full-fried egg snack.', 30.00, 'eggs', 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('single-egg-omelette', 1, 'Single Egg Omelette', 'One-egg omelette with light masala.', 40.00, 'eggs', 'https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&w=800&q=80', 1, 1),
  ('double-egg-omelette', 1, 'Double Egg Omelette', 'Two-egg omelette with light masala.', 50.00, 'eggs', 'https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('single-egg-bread-omelette', 1, 'Single Egg Bread Omelette', 'Single egg omelette with 2 pieces of bread.', 50.00, 'eggs', 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('double-egg-bread-omelette', 1, 'Double Egg Bread Omelette', 'Double egg omelette with 4 pieces of bread.', 60.00, 'eggs', 'https://images.unsplash.com/photo-1550507992-eb63ffee0847?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('single-egg-bun-omelette', 1, 'Single Egg Bun Omelette', 'Single egg omelette served with 1 bun.', 50.00, 'eggs', 'https://images.unsplash.com/photo-1550507992-eb63ffee0847?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('double-egg-bun-omelette', 1, 'Double Egg Bun Omelette', 'Double egg omelette served with 2 buns.', 60.00, 'eggs', 'https://images.unsplash.com/photo-1550507992-eb63ffee0847?auto=format&fit=crop&w=800&q=80', 1, 0),

  ('egg-half-fry-sandwich', 1, 'Egg Half-Fry Sandwich', 'Sandwich with half-fried egg filling.', 30.00, 'sandwich', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('egg-scrambled-sandwich', 1, 'Egg Scrambled Sandwich', 'Sandwich filled with scrambled egg.', 40.00, 'sandwich', 'https://images.unsplash.com/photo-1553909489-cd47e0907980?auto=format&fit=crop&w=800&q=80', 1, 0),
  ('egg-cheese-sandwich', 1, 'Egg Cheese Sandwich', 'Egg sandwich with cheese.', 50.00, 'sandwich', 'https://images.unsplash.com/photo-1528736235302-52922df5c122?auto=format&fit=crop&w=800&q=80', 1, 1),
  ('egg-grilled-sandwich', 1, 'Egg Grilled Sandwich', 'Grilled egg sandwich with crisp bread.', 60.00, 'sandwich', 'https://images.unsplash.com/photo-1481070555726-e2fe8357725c?auto=format&fit=crop&w=800&q=80', 1, 0);

INSERT INTO orders (
  id, customer_id, restaurant_id, customer_name, customer_phone, customer_address,
  order_type, area, payment_mode, subtotal, delivery_fee, total, status,
  created_at
) VALUES
  (
    1037,
    NULL,
    1,
    'Nikhil Kumar',
    '+91 90000 10037',
    'Opp SDM Engg Clg, Dharwad',
    'Delivery',
    'Opp SDM Engg Clg',
    'Cash on delivery',
    105.00,
    20.00,
    125.00,
    'Out for delivery',
    NOW() - INTERVAL 82 MINUTE
  ),
  (
    1038,
    NULL,
    1,
    'Riya Patil',
    '+91 90000 10038',
    'Dharwad',
    'Pickup',
    'Dharwad',
    'UPI on delivery',
    85.00,
    0.00,
    85.00,
    'Preparing',
    NOW() - INTERVAL 48 MINUTE
  );

INSERT INTO order_items (order_id, menu_item_id, item_name, price, quantity) VALUES
  (1037, 'bun-maska-tea', 'Bun Maska + Tea', 25.00, 1),
  (1037, 'classic-salted-fries', 'Classic Salted Fries', 65.00, 1),
  (1037, 'bun-maska', 'Bun Maska', 15.00, 1),
  (1038, 'cheese-maggi', 'Cheese Maggi', 50.00, 1),
  (1038, 'tomato-soup', 'Tomato Soup', 20.00, 1),
  (1038, 'bun-maska', 'Bun Maska', 15.00, 1);

ALTER TABLE orders AUTO_INCREMENT = 1039;
