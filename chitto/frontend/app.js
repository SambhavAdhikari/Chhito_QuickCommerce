// app.js – Chitto Shared Utilities

// ── CART ──────────────────────────────────
function getCart() {
  return JSON.parse(localStorage.getItem('chitto_cart') || '{}');
}
function saveCart(cart) {
  localStorage.setItem('chitto_cart', JSON.stringify(cart));
}
function getCartQty(id) {
  return getCart()[id]?.qty || 0;
}
function addToCart(product) {
  if (typeof product === 'string') product = JSON.parse(product.replace(/'/g, '"'));
  const cart = getCart();
  if (cart[product.id]) {
    cart[product.id].qty++;
  } else {
    cart[product.id] = { ...product, qty: 1 };
  }
  saveCart(cart);
  updateCartCount();
  showToast(product.icon + ' Added to cart');
  if (typeof renderProducts === 'function' && typeof allProducts !== 'undefined') {
    renderProducts(allProducts.filter(p => activeCategory === 'all' || p.category === activeCategory));
  }
}
function removeFromCart(id) {
  const cart = getCart();
  if (!cart[id]) return;
  if (cart[id].qty > 1) cart[id].qty--;
  else delete cart[id];
  saveCart(cart);
  updateCartCount();
  if (typeof renderProducts === 'function' && typeof allProducts !== 'undefined') {
    renderProducts(allProducts.filter(p => activeCategory === 'all' || p.category === activeCategory));
  }
  if (typeof renderCart === 'function') renderCart();
}
function deleteFromCart(id) {
  const cart = getCart();
  delete cart[id];
  saveCart(cart);
  updateCartCount();
  if (typeof renderCart === 'function') renderCart();
}
function clearCart() {
  localStorage.removeItem('chitto_cart');
  updateCartCount();
}
function getCartTotals() {
  const cart = getCart();
  const items = Object.values(cart);
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const delivery = subtotal >= 500 ? 0 : (items.length ? 49 : 0);
  const handling = items.length ? 5 : 0;
  const total = subtotal + delivery + handling;
  const count = items.reduce((s, i) => s + i.qty, 0);
  return { items, subtotal, delivery, handling, total, count };
}
function updateCartCount() {
  const count = getCartTotals().count;
  document.querySelectorAll('.cart-count').forEach(el => el.textContent = count);
  // also update cart btn price if it exists
  document.querySelectorAll('.cart-btn-price').forEach(el => {
    const { total } = getCartTotals();
    el.textContent = count > 0 ? `Rs.${total}` : '';
  });
}

// ── AUTH ──────────────────────────────────
function getToken() {
  return localStorage.getItem('chitto_token');
}
function getUser() {
  try { return JSON.parse(localStorage.getItem('chitto_user')); } catch { return null; }
}
function requireAuth(redirect = 'login.html') {
  if (!getUser()) {
    sessionStorage.setItem('chitto_redirect', window.location.href);
    window.location.href = redirect;
    return false;
  }
  return true;
}
function logout() {
  localStorage.removeItem('chitto_token');
  localStorage.removeItem('chitto_user');
  window.location.href = 'index.html';
}
function updateAuthUI() {
  const user = getUser();
  const authLinks = document.getElementById('authLinks');
  const userInfo = document.getElementById('userInfo');
  const userName = document.getElementById('userName');
  if (user) {
    if (authLinks) authLinks.style.display = 'none';
    if (userInfo) { userInfo.style.display = 'flex'; }
    if (userName) userName.textContent = user.name.split(' ')[0];
    if (user.role === 'admin') {
      const existing = document.getElementById('adminNavLink');
      if (!existing && userInfo) {
        const a = document.createElement('a');
        a.href = 'admin.html'; a.className = 'btn-ghost';
        a.id = 'adminNavLink'; a.textContent = '⚙️ Admin';
        userInfo.insertBefore(a, userInfo.firstChild);
      }
    }
  } else {
    if (authLinks) authLinks.style.display = 'flex';
    if (userInfo) userInfo.style.display = 'none';
  }
}

// ── SOCIAL AUTH (Google / Facebook) ──────
// These are SIMULATED flows. In production:
//   Google: use Google Identity Services (GIS) library
//   Facebook: use Facebook Login SDK
// For demo, we create a mock user session.

function signInWithGoogle() {
  // In production: call google.accounts.id.prompt() or use OAuth popup
  // For now, simulate with a name picker
  _triggerSocialAuth('google');
}

function signInWithFacebook() {
  // In production: FB.login() with Facebook SDK
  _triggerSocialAuth('facebook');
}

function _triggerSocialAuth(provider) {
  const modal = document.getElementById('loginModal');
  if (!modal) return;

  // Show social loading state
  const btn = document.querySelector(`.social-btn[data-provider="${provider}"]`);
  const origText = btn ? btn.innerHTML : '';
  if (btn) btn.innerHTML = `<span style="font-size:13px">Connecting to ${provider === 'google' ? 'Google' : 'Facebook'}…</span>`;

  // Simulate OAuth callback delay (in production this would be a redirect/popup)
  setTimeout(async () => {
    // Demo: create/find a local user with a fake social profile
    const demoProfiles = {
      google: { name: 'Demo User', email: 'demo@gmail.com', phone: '9800000001', avatar: 'D', provider: 'google' },
      facebook: { name: 'Demo User', email: 'demo@fb.com', phone: '9800000002', avatar: 'D', provider: 'facebook' }
    };

    const profile = demoProfiles[provider];

    // Try to register/login via backend
    const data = await safePost('/api/social-login', { ...profile, provider });

    let user;
    if (data && !data._down && !data._err) {
      // Backend handled it
      localStorage.setItem('chitto_token', data.token);
      user = data.user;
    } else {
      // Offline/demo mode
      user = { id: Date.now(), name: profile.name, phone: profile.phone, email: profile.email, role: 'customer', provider };
      localStorage.setItem('chitto_token', 'demo_' + btoa(JSON.stringify(user)));
    }

    localStorage.setItem('chitto_user', JSON.stringify(user));
    closeModal('loginModal');
    if (typeof updateAuthUI === 'function') updateAuthUI();
    showToast('✅ Welcome, ' + user.name.split(' ')[0] + '!');

    const r = sessionStorage.getItem('chitto_redirect');
    if (r) { sessionStorage.removeItem('chitto_redirect'); location.href = r; }
  }, 1200);
}

// ── LOCATION ─────────────────────────────
function getDeliveryLocation() {
  try { return JSON.parse(localStorage.getItem('chitto_location') || 'null'); } catch { return null; }
}
function saveDeliveryLocation(loc) {
  localStorage.setItem('chitto_location', JSON.stringify(loc));
}
function updateLocationBar() {
  const loc = getDeliveryLocation();
  const el = document.querySelector('.loc-name');
  if (el) el.textContent = loc ? (loc.name || loc.address || 'Location set') : 'Select location';
  const el2 = document.getElementById('locDisplay');
  if (el2) el2.textContent = loc ? (loc.name || 'Location set') : 'Select location';
}

// ── TOAST ─────────────────────────────────
let _toastTimer;
function showToast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast'; el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

// ── API HELPER ────────────────────────────
async function apiCall(url, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  const token = getToken();
  if (token && !token.startsWith('demo_')) opts.headers['Authorization'] = 'Bearer ' + token;
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const text = await res.text();
  if (!text || text.trim().startsWith('<')) throw new Error('Server not running. Start the backend server.');
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid server response'); }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function safePost(url, body) {
  try {
    const t = getToken();
    const h = { 'Content-Type': 'application/json' };
    if (t && !t.startsWith('demo_')) h['Authorization'] = 'Bearer ' + t;
    const res = await fetch(url, { method: 'POST', headers: h, body: JSON.stringify(body) });
    const text = await res.text();
    if (!text || text.trim()[0] === '<') return { _down: true };
    const d = JSON.parse(text);
    return res.ok ? d : { _err: d.error || 'Failed' };
  } catch { return { _down: true }; }
}

// ── MODAL HELPERS ─────────────────────────
function openModal(id) {
  const m = document.getElementById(id);
  if (m) { m.style.display = 'flex'; document.body.style.overflow = 'hidden'; }
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) { m.style.display = 'none'; document.body.style.overflow = ''; }
}

// ── LOCATION MODAL ────────────────────────
let _map = null;
function openLocationModal() {
  openModal('locationModal');
  setTimeout(initLeaflet, 80);
}
function initLeaflet() {
  if (_map) { _map.invalidateSize(); return; }
  const load = () => {
    const saved = getDeliveryLocation();
    const lat = saved?.lat || 27.7172, lng = saved?.lng || 85.3240;
    _map = L.map('mapEl', { zoomControl: true }).setView([lat, lng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(_map);
    _map.on('click', e => reverseGeocode(e.latlng.lat, e.latlng.lng));
  };
  if (window.L) { load(); return; }
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(css);
  const js = document.createElement('script'); js.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; js.onload = load; document.head.appendChild(js);
}
async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`);
    const d = await r.json();
    const addr = (d.display_name || '').split(',').slice(0, 3).join(', ');
    const locSearch = document.getElementById('locSearch');
    if (locSearch) locSearch.value = addr;
    saveDeliveryLocation({ lat, lng, address: addr, name: addr.split(',')[0] });
    updateLocationBar();
    if (_map) _map.setView([lat, lng], 15);
  } catch {}
}
async function handleLocSearch() {
  const q = document.getElementById('locSearch').value.trim();
  const box = document.getElementById('suggestBox');
  if (q.length < 3) { box.style.display = 'none'; return; }
  clearTimeout(window._lt);
  window._lt = setTimeout(async () => {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q + ' Nepal')}&format=json&limit=5`);
      const items = await r.json();
      if (!items.length) { box.style.display = 'none'; return; }
      box.innerHTML = items.map(x => {
        const nm = x.display_name.split(',').slice(0, 2).join(', ');
        const sub = x.display_name.split(',').slice(2, 4).join(', ');
        return `<div class="sug-item" onclick="pickLocation(${x.lat},${x.lon},'${nm.replace(/'/g, '')}')">`
          + `<div class="sug-name">${nm}</div><div class="sug-sub">${sub}</div></div>`;
      }).join('');
      box.style.display = 'block';
    } catch {}
  }, 360);
}
function pickLocation(lat, lng, name) {
  const ls = document.getElementById('locSearch');
  if (ls) ls.value = name;
  const sb = document.getElementById('suggestBox');
  if (sb) sb.style.display = 'none';
  saveDeliveryLocation({ lat: +lat, lng: +lng, address: name, name: name.split(',')[0] });
  updateLocationBar();
  if (_map) _map.setView([+lat, +lng], 15);
}
function detectGPS() {
  if (!navigator.geolocation) { showToast('GPS not supported'); return; }
  showToast('📍 Detecting location…');
  navigator.geolocation.getCurrentPosition(
    p => reverseGeocode(p.coords.latitude, p.coords.longitude),
    () => showToast('Could not get GPS location')
  );
}
function confirmLocation() {
  const loc = getDeliveryLocation();
  if (!loc) { showToast('Please select a location first'); return; }
  closeModal('locationModal');
  showToast('📍 Delivering to ' + (loc.name || 'your location'));
}