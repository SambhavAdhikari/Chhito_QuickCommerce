// ─────────────────────────────────────────
//  Chitto Backend v2.0 – server.js
//  Zepto-like: OTP login, location, etc.
// ─────────────────────────────────────────
const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');

const app = express();
const JWT_SECRET = 'chitto_secret_key_nepal_2025';

app.use(cors());
app.use(express.json());

// Serve frontend from ../frontend
app.use(express.static(path.join(__dirname, '../frontend')));
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ── Database ──────────────────────────────
const db = new Database('./chitto.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    password TEXT,
    role TEXT DEFAULT 'customer',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    icon TEXT DEFAULT '📦',
    price INTEGER NOT NULL,
    mrp INTEGER,
    weight TEXT,
    badge TEXT,
    stock INTEGER DEFAULT 100,
    available INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT UNIQUE,
    user_id INTEGER,
    name TEXT,
    phone TEXT,
    city TEXT,
    address TEXT,
    payment_method TEXT,
    subtotal INTEGER,
    delivery_fee INTEGER,
    total INTEGER,
    status TEXT DEFAULT 'placed',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER,
    product_id INTEGER,
    product_name TEXT,
    product_icon TEXT,
    price INTEGER,
    quantity INTEGER,
    FOREIGN KEY(order_id) REFERENCES orders(id)
  );
`);

// ── Seed ─────────────────────────────────
const existing = db.prepare('SELECT COUNT(*) as count FROM products').get();
if (existing.count === 0) {
  const ins = db.prepare(`INSERT INTO products (name,category,icon,price,mrp,weight,badge) VALUES (?,?,?,?,?,?,?)`);
  [
    ['Fresh Apples','fruits','🍎',280,320,'1 kg','SALE'],
    ['Bananas','fruits','🍌',80,null,'Dozen','FRESH'],
    ['Watermelon','fruits','🍉',120,null,'1.5 kg',null],
    ['Oranges','fruits','🍊',150,180,'6 pcs',null],
    ['Grapes','fruits','🍇',180,null,'500 g',null],
    ['Tomatoes','vegetables','🍅',60,null,'500 g','FRESH'],
    ['Onions','vegetables','🧅',55,null,'1 kg',null],
    ['Potatoes','vegetables','🥔',45,null,'1 kg',null],
    ['Cauliflower','vegetables','🥦',70,null,'1 pc','LOCAL'],
    ['Spinach (Palak)','vegetables','🌿',35,null,'250 g',null],
    ['Milk (Seto Gunas)','dairy','🥛',90,null,'1 L','FRESH'],
    ['Chhurpi Cheese','dairy','🧀',180,null,'200 g',null],
    ['Dahi (Yogurt)','dairy','🫙',85,null,'400 g',null],
    ['Butter','dairy','🧈',120,140,'100 g',null],
    ['Farm Fresh Eggs','dairy','🥚',200,null,'12 pcs','FRESH'],
    ['Wai Wai Noodles','snacks','🍜',100,null,'75g × 5','Popular'],
    ["Lay's Chips",'snacks','🍟',30,null,'26 g',null],
    ['Kurkure Masala','snacks','🌽',40,null,'60 g',null],
    ['Assorted Biscuits','snacks','🍪',120,140,'350 g',null],
    ['Sel Roti Mix','snacks','🍩',150,null,'500 g','NEPALI'],
    ['Coca-Cola','drinks','🥤',80,null,'600 ml',null],
    ['Mineral Water','drinks','💧',30,null,'1 L',null],
    ['Mango Juice','drinks','🥭',90,110,'500 ml',null],
    ['Red Bull','drinks','⚡',250,null,'250 ml','Popular'],
    ['Sandwich Bread','bakery','🍞',75,null,'400 g','FRESH'],
    ['Croissant','bakery','🥐',120,null,'2 pcs',null],
    ['Chocolate Muffin','bakery','🧁',90,110,'1 pc',null],
    ['Rara Noodles','instant','🍝',25,null,'100 g','NEPALI'],
    ['Maggi Noodles','instant','🍜',120,null,'80g × 4',null],
    ['Chow Chow Veg','instant','🥣',22,null,'75 g',null],
    ['Soap (Lux)','personal','🧼',60,null,'100 g',null],
    ['Shampoo Sachets','personal','🧴',50,null,'10 pcs',null],
    ['Colgate Toothpaste','personal','🪥',120,null,'100 g',null],
    ['Dishwash Liquid','household','🫧',110,null,'500 ml',null],
    ['Toilet Paper','household','🧻',200,null,'6 rolls',null],
    ['Floor Cleaner','household','🧹',150,null,'1 L',null],
  ].forEach(p => ins.run(...p));
  console.log('✅ Products seeded');

  // Admin user
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare(`INSERT OR IGNORE INTO users (name,phone,password,role) VALUES (?,?,?,?)`)
    .run('Admin', '9800000000', hash, 'admin');
  console.log('✅ Admin: 9800000000 / admin123');
}

// ── Auth Middleware ───────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Not logged in' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid token' }); }
}
function adminMiddleware(req, res, next) {
  authMiddleware(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    next();
  });
}

// ══════════════════════════════════════════
//  AUTH ROUTES
// ══════════════════════════════════════════

// Traditional register (password)
app.post('/api/register', (req, res) => {
  const { name, phone, password } = req.body;
  if (!name || !phone || !password) return res.status(400).json({ error: 'All fields required' });
  if (!/^9[0-9]{9}$/.test(phone)) return res.status(400).json({ error: 'Invalid Nepal phone number' });
  try {
    const hash = bcrypt.hashSync(password, 10);
    const user = db.prepare(`INSERT INTO users (name,phone,password) VALUES (?,?,?)`).run(name, phone, hash);
    const token = jwt.sign({ id: user.lastInsertRowid, name, phone, role: 'customer' }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { id: user.lastInsertRowid, name, phone, role: 'customer' } });
  } catch {
    res.status(400).json({ error: 'Phone already registered' });
  }
});

// Traditional login (password)
app.post('/api/login', (req, res) => {
  const { phone, password } = req.body;
  const user = db.prepare(`SELECT * FROM users WHERE phone=?`).get(phone);
  if (!user || (user.password && !bcrypt.compareSync(password, user.password)))
    return res.status(401).json({ error: 'Wrong phone or password' });
  const token = jwt.sign({ id: user.id, name: user.name, phone: user.phone, role: user.role }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, user: { id: user.id, name: user.name, phone: user.phone, role: user.role } });
});

// OTP Login – check if phone exists (returns isNew flag)
app.post('/api/login-otp', (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: 'Phone required' });
  const user = db.prepare(`SELECT * FROM users WHERE phone=?`).get(phone);
  if (!user) {
    return res.status(404).json({ isNew: true });
  }
  const token = jwt.sign({ id: user.id, name: user.name, phone: user.phone, role: user.role }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, user: { id: user.id, name: user.name, phone: user.phone, role: user.role }, isNew: false });
});

// OTP Register – create new user
app.post('/api/register-otp', (req, res) => {
  const { name, phone } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone required' });
  try {
    const result = db.prepare(`INSERT INTO users (name,phone) VALUES (?,?)`).run(name, phone);
    const token = jwt.sign({ id: result.lastInsertRowid, name, phone, role: 'customer' }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { id: result.lastInsertRowid, name, phone, role: 'customer' } });
  } catch {
    // Already exists – just login
    const user = db.prepare(`SELECT * FROM users WHERE phone=?`).get(phone);
    if (user) {
      const token = jwt.sign({ id: user.id, name: user.name, phone: user.phone, role: user.role }, JWT_SECRET, { expiresIn: '30d' });
      return res.json({ token, user: { id: user.id, name: user.name, phone: user.phone, role: user.role } });
    }
    res.status(400).json({ error: 'Registration failed' });
  }
});

// ══════════════════════════════════════════
//  PRODUCT ROUTES
// ══════════════════════════════════════════

app.get('/api/products', (req, res) => {
  const { category, search } = req.query;
  let query = `SELECT * FROM products WHERE available=1`;
  const params = [];
  if (category && category !== 'all') { query += ` AND category=?`; params.push(category); }
  if (search) { query += ` AND name LIKE ?`; params.push(`%${search}%`); }
  res.json(db.prepare(query).all(...params));
});

app.post('/api/products', adminMiddleware, (req, res) => {
  const { name, category, icon, price, mrp, weight, badge, stock } = req.body;
  const result = db.prepare(`INSERT INTO products (name,category,icon,price,mrp,weight,badge,stock) VALUES (?,?,?,?,?,?,?,?)`)
    .run(name, category, icon||'📦', price, mrp||null, weight||'', badge||null, stock||100);
  res.json({ id: result.lastInsertRowid, ...req.body });
});

app.put('/api/products/:id', adminMiddleware, (req, res) => {
  const { name, price, mrp, stock, available } = req.body;
  db.prepare(`UPDATE products SET name=?,price=?,mrp=?,stock=?,available=? WHERE id=?`)
    .run(name, price, mrp||null, stock, available, req.params.id);
  res.json({ success: true });
});

app.delete('/api/products/:id', adminMiddleware, (req, res) => {
  db.prepare(`DELETE FROM products WHERE id=?`).run(req.params.id);
  res.json({ success: true });
});

// ══════════════════════════════════════════
//  ORDER ROUTES
// ══════════════════════════════════════════

app.post('/api/orders', (req, res) => {
  const { name, phone, city, address, payment_method, items } = req.body;
  if (!items || !items.length) return res.status(400).json({ error: 'Cart is empty' });

  let subtotal = 0;
  const enriched = [];
  for (const item of items) {
    const product = db.prepare(`SELECT * FROM products WHERE id=?`).get(item.id);
    if (!product) return res.status(400).json({ error: 'Product not found' });
    subtotal += product.price * item.qty;
    enriched.push({ ...product, qty: item.qty });
  }

  const delivery_fee = subtotal >= 500 ? 0 : 49;
  const total = subtotal + delivery_fee + 5;
  const order_code = 'CT-' + Math.floor(100000 + Math.random() * 900000);

  const order = db.prepare(`INSERT INTO orders (order_code,name,phone,city,address,payment_method,subtotal,delivery_fee,total) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(order_code, name, phone, city, address, payment_method, subtotal, delivery_fee, total);

  const insItem = db.prepare(`INSERT INTO order_items (order_id,product_id,product_name,product_icon,price,quantity) VALUES (?,?,?,?,?,?)`);
  enriched.forEach(p => insItem.run(order.lastInsertRowid, p.id, p.name, p.icon, p.price, p.qty));

  res.json({ success: true, order_code, total });
});

app.get('/api/orders/my', authMiddleware, (req, res) => {
  const orders = db.prepare(`SELECT * FROM orders WHERE phone=? ORDER BY created_at DESC`).all(req.user.phone);
  orders.forEach(o => { o.items = db.prepare(`SELECT * FROM order_items WHERE order_id=?`).all(o.id); });
  res.json(orders);
});

app.get('/api/orders', adminMiddleware, (req, res) => {
  const orders = db.prepare(`SELECT * FROM orders ORDER BY created_at DESC`).all();
  orders.forEach(o => { o.items = db.prepare(`SELECT * FROM order_items WHERE order_id=?`).all(o.id); });
  res.json(orders);
});

app.put('/api/orders/:id/status', adminMiddleware, (req, res) => {
  db.prepare(`UPDATE orders SET status=? WHERE id=?`).run(req.body.status, req.params.id);
  res.json({ success: true });
});

// ══════════════════════════════════════════
//  ADMIN STATS
// ══════════════════════════════════════════
app.get('/api/admin/stats', adminMiddleware, (req, res) => {
  res.json({
    totalOrders:   db.prepare(`SELECT COUNT(*) as c FROM orders`).get().c,
    totalRevenue:  db.prepare(`SELECT SUM(total) as s FROM orders`).get().s || 0,
    totalUsers:    db.prepare(`SELECT COUNT(*) as c FROM users WHERE role='customer'`).get().c,
    totalProducts: db.prepare(`SELECT COUNT(*) as c FROM products`).get().c,
    pending:       db.prepare(`SELECT COUNT(*) as c FROM orders WHERE status IN ('placed','confirmed','packing')`).get().c,
  });
});

// ── Check if phone exists (for login flow) ─
app.post('/api/check-phone', (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: 'Phone required' });
  const user = db.prepare(`SELECT id FROM users WHERE phone=?`).get(phone);
  res.json({ exists: !!user });
});

// ── Social Login (Google / Facebook) ──────
// In production: verify the OAuth token server-side.
// For demo: create/find user by email or phone.
app.post('/api/social-login', (req, res) => {
  const { name, email, phone, provider } = req.body;
  if (!name || !provider) return res.status(400).json({ error: 'Name and provider required' });

  // Try to find by phone or email
  let user = phone ? db.prepare(`SELECT * FROM users WHERE phone=?`).get(phone) : null;
  if (!user && email) {
    // Check by name+provider as fallback (simplified demo)
    user = db.prepare(`SELECT * FROM users WHERE name=? AND phone LIKE '98%'`).get(name);
  }

  if (!user) {
    // Create new social user (no password required)
    const ph = phone || ('999' + Math.floor(1000000 + Math.random() * 9000000)); // fake phone if none
    try {
      const result = db.prepare(`INSERT INTO users (name,phone) VALUES (?,?)`).run(name, ph);
      user = { id: result.lastInsertRowid, name, phone: ph, role: 'customer' };
    } catch {
      // Phone already exists, find them
      user = db.prepare(`SELECT * FROM users WHERE phone=?`).get(ph);
      if (!user) return res.status(400).json({ error: 'Social login failed' });
    }
  }

  const token = jwt.sign({ id: user.id, name: user.name, phone: user.phone, role: user.role }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, user: { id: user.id, name: user.name, phone: user.phone, role: user.role } });
});

// ── Start ────────────────────────────────
app.listen(3000, () => {
  console.log('\n🚀 Chitto v2.0 running!');
  console.log('👉 http://localhost:3000');
  console.log('👤 Admin: 9800000000 / admin123\n');
});