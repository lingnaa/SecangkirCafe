/* =========================================================
   Secangkir Cafe & Mart — shared script (loaded on every page)
   - SITE: contact details & opening hours (edit here once)
   - Cart: stored in localStorage as { productId: qty }
   - loadMenu(): menu from api/products.php (MySQL)
   - header, footer, product cards, toasts, form errors
   ========================================================= */

const SITE = {
  name: 'Secangkir Cafe & Mart',
  address: 'Secangkir Coopitiam Cafe, Lot 111, Jalan Universiti 5, Taman Universiti, 86400 Parit Raja, Johor',
  phone: '018-767 8788',
  whatsapp: '60187678788',            // same number in international format (no +), used for wa.me link
  // TODO: email and hours below are still placeholders.
  email: 'hello@secangkircafe.com',
  hours: [                            // days: 0 = Sunday … 6 = Saturday
    { label: 'Mon – Fri', days: [1, 2, 3, 4, 5], time: '8:00 AM – 10:00 PM' },
    { label: 'Sat – Sun', days: [0, 6], time: '9:00 AM – 11:00 PM' },
  ],
  social: {
    instagram: '#',
    facebook: '#',
    tiktok: '#',
  },
};

const DRINK_CATEGORIES = ['coffee', 'non-coffee', 'frappe'];
const MAX_QTY = 50;

/* ---------- Icons (inline SVG, stroke style) ---------- */
const ICONS = {
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  coffee: '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v2M10 2v2M14 2v2"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M10 20v-6h4v6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
  facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
  tiktok: '<path d="M9 12a4 4 0 1 0 4 4V2c.5 2.5 2.5 4.5 5 5"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
}

/* ---------- Small helpers ---------- */
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function money(amount) {
  return 'RM ' + Number(amount || 0).toFixed(2);
}

function imgSrc(path) {
  return esc(encodeURI(path));
}

// Cut-out PNGs sit inside the frame; photos fill it.
function fitClass(path) {
  return /\.png$/i.test(path) ? 'fit-contain' : '';
}

function todayHours() {
  const day = new Date().getDay();
  return SITE.hours.find((h) => h.days.includes(day));
}

/* ---------- Cart (localStorage) ---------- */
const Cart = {
  KEY: 'secangkir_cart_v1',

  read() {
    try {
      const data = JSON.parse(localStorage.getItem(this.KEY));
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch {
      return {};
    }
  },

  write(items) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(items));
    } catch {
      /* storage full or blocked: cart lives for this page only */
    }
    document.dispatchEvent(new CustomEvent('cart:change'));
  },

  qty(id) {
    return Number(this.read()[id]) || 0;
  },

  set(id, qty) {
    const items = this.read();
    const n = Math.max(0, Math.min(MAX_QTY, Math.floor(Number(qty) || 0)));
    if (n > 0) items[id] = n;
    else delete items[id];
    this.write(items);
  },

  add(id, n = 1) {
    this.set(id, this.qty(id) + n);
  },

  remove(id) {
    this.set(id, 0);
  },

  clear() {
    this.write({});
  },

  entries() {
    return Object.entries(this.read())
      .map(([id, qty]) => [Number(id), Number(qty)])
      .filter(([id, qty]) => id > 0 && qty > 0);
  },

  count() {
    return this.entries().reduce((sum, [, qty]) => sum + qty, 0);
  },
};

// Keep several open tabs in sync.
window.addEventListener('storage', (e) => {
  if (e.key === Cart.KEY) document.dispatchEvent(new CustomEvent('cart:change'));
});

/* ---------- API ---------- */
let menuRequest = null;

function connectionHelp() {
  return location.protocol === 'file:'
    ? 'Open the site through http://localhost/SecangkirCafe/ with Apache running in XAMPP (not by double-clicking the file).'
    : 'Make sure Apache and MySQL are running in the XAMPP Control Panel, then refresh.';
}

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function loadMenu() {
  if (!menuRequest) {
    menuRequest = fetch('api/products.php', { headers: { Accept: 'application/json' } })
      .then(async (res) => {
        const data = await readJson(res);
        if (!res.ok || !data || !data.success) {
          throw new Error((data && data.message) || 'The menu could not be loaded. ' + connectionHelp());
        }
        data.byId = new Map(data.products.map((p) => [p.id, p]));
        data.categoryName = Object.fromEntries(data.categories.map((c) => [c.slug, c.name]));
        return data;
      })
      .catch((err) => {
        menuRequest = null; // allow a retry
        if (err instanceof TypeError) throw new Error('Cannot reach the server. ' + connectionHelp());
        throw err;
      });
  }
  return menuRequest;
}

async function postJson(url, body) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, data: { message: 'Cannot reach the server. ' + connectionHelp() } };
  }
  const data = await readJson(res);
  return {
    ok: res.ok && data && data.success,
    status: res.status,
    data: data || { message: 'Unexpected response from the server. Please try again.' },
  };
}

/* ---------- Product cards ---------- */
function cartControlHTML(product) {
  const qty = Cart.qty(product.id);
  if (!qty) {
    return `<button type="button" class="add-btn" data-action="add" aria-label="Add ${esc(product.name)} to cart">${icon('plus')}Add</button>`;
  }
  return `
    <div class="qty" role="group" aria-label="Quantity of ${esc(product.name)}">
      <button type="button" data-action="dec" aria-label="Remove one ${esc(product.name)}">${icon('minus')}</button>
      <output aria-live="polite">${qty}</output>
      <button type="button" data-action="inc" aria-label="Add one more ${esc(product.name)}">${icon('plus')}</button>
    </div>`;
}

function productCardHTML(product, { categoryName = '', showPopular = true } = {}) {
  const [whole, cents] = Number(product.price).toFixed(2).split('.');
  return `
    <article class="product-card">
      <div class="product-media">
        <img src="${imgSrc(product.image)}" alt="${esc(product.name)}" class="${fitClass(product.image)}" loading="lazy" width="400" height="400">
        ${categoryName ? `<span class="product-tag">${esc(categoryName)}</span>` : ''}
        ${showPopular && product.featured ? '<span class="product-tag star">★ Popular</span>' : ''}
      </div>
      <div class="product-body">
        <h3>${esc(product.name)}</h3>
        <p>${esc(product.description)}</p>
        <div class="product-foot">
          <span class="price"><small>RM</small>${whole}.${cents}</span>
          <div class="cart-control" data-id="${product.id}" data-name="${esc(product.name)}">${cartControlHTML(product)}</div>
        </div>
      </div>
    </article>`;
}

function skeletonCards(n) {
  return Array.from({ length: n }, () => `
    <div class="product-card skeleton" aria-hidden="true">
      <div class="product-media"></div>
      <div class="product-body"><div class="sk-line w60"></div><div class="sk-line"></div><div class="sk-line"></div><div class="sk-line w40"></div></div>
    </div>`).join('');
}

function noticeHTML({ title, message, error = false, action = '' }) {
  return `
    <div class="notice${error ? ' error' : ''}" role="${error ? 'alert' : 'status'}">
      ${icon(error ? 'alert' : 'search')}
      <h3>${esc(title)}</h3>
      <p>${esc(message)}</p>
      ${action}
    </div>`;
}

const RETRY_BUTTON = '<button type="button" class="btn btn-dark btn-sm" data-retry>Try again</button>';
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-retry]')) location.reload();
});

function refreshCartControls() {
  document.querySelectorAll('.cart-control').forEach((el) => {
    const product = { id: Number(el.dataset.id), name: el.dataset.name };
    const focused = el.contains(document.activeElement) ? document.activeElement.dataset.action : null;
    el.innerHTML = cartControlHTML(product);
    if (focused) {
      // Keep keyboard focus where the user was working.
      const target = el.querySelector(`[data-action="${focused}"]`) || el.querySelector('[data-action="inc"]') || el.querySelector('button');
      if (target) target.focus();
    }
  });
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('.cart-control [data-action]');
  if (!btn) return;
  const control = btn.closest('.cart-control');
  const id = Number(control.dataset.id);
  const action = btn.dataset.action;

  if (action === 'add') {
    Cart.add(id);
    toast(`${control.dataset.name} added to your cart`);
  } else if (action === 'inc') {
    if (Cart.qty(id) >= MAX_QTY) return toast(`Maximum ${MAX_QTY} per item`);
    Cart.add(id);
  } else if (action === 'dec') {
    Cart.set(id, Cart.qty(id) - 1);
  }
});

/* ---------- Header: cart badge + mobile nav ---------- */
function updateCartBadges() {
  const count = Cart.count();
  document.querySelectorAll('.cart-count').forEach((el) => {
    const changed = el.textContent !== String(count);
    el.textContent = count > 99 ? '99+' : String(count);
    el.hidden = count === 0;
    if (changed && count > 0) {
      el.classList.remove('bump');
      void el.offsetWidth; // restart the animation
      el.classList.add('bump');
    }
  });
  document.querySelectorAll('.cart-link').forEach((el) => {
    el.setAttribute('aria-label', count ? `View cart, ${count} item${count > 1 ? 's' : ''}` : 'View cart');
  });
}

function initNav() {
  const toggle = document.querySelector('.nav-toggle');
  const links = document.getElementById('navLinks');
  if (!toggle || !links) return;

  const setOpen = (open) => {
    links.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    toggle.innerHTML = icon(open ? 'close' : 'menu');
  };

  toggle.addEventListener('click', () => setOpen(!links.classList.contains('open')));
  links.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && links.classList.contains('open')) { setOpen(false); toggle.focus(); }
  });
  document.addEventListener('click', (e) => {
    // composedPath() still lists the toggle even after its icon was swapped out.
    const path = e.composedPath();
    if (links.classList.contains('open') && !path.includes(links) && !path.includes(toggle)) setOpen(false);
  });
}

/* ---------- Floating "view cart" bar ---------- */
async function updateCartBar() {
  const bar = document.getElementById('cartBar');
  if (!bar) return;
  const count = Cart.count();
  if (!count) { bar.classList.remove('show'); return; }

  let total = null;
  try {
    const menu = await loadMenu();
    total = Cart.entries().reduce((sum, [id, qty]) => {
      const p = menu.byId.get(id);
      return p ? sum + p.price * qty : sum;
    }, 0);
  } catch { /* show the bar without a total */ }

  bar.innerHTML = `
    <a href="order.html">
      <span class="cb-count">${count}</span>
      <span class="cb-text">item${count > 1 ? 's' : ''} in your cart</span>
      ${total !== null ? `<span class="cb-total">${money(total)}</span>` : ''}
      <span class="cb-go">Checkout ${icon('arrow')}</span>
    </a>`;
  bar.classList.add('show');
}

/* ---------- Footer ---------- */
function hoursListHTML() {
  const today = todayHours();
  return `<ul class="hours">${SITE.hours.map((h) => `
    <li class="${h === today ? 'today' : ''}"><span>${esc(h.label)}</span><span>${esc(h.time)}</span></li>`).join('')}
  </ul>`;
}

function socialLinksHTML() {
  return `<div class="socials">
    <a href="${esc(SITE.social.instagram)}" aria-label="Instagram">${icon('instagram')}</a>
    <a href="${esc(SITE.social.facebook)}" aria-label="Facebook">${icon('facebook')}</a>
    <a href="${esc(SITE.social.tiktok)}" aria-label="TikTok">${icon('tiktok')}</a>
  </div>`;
}

function renderFooter() {
  const footer = document.getElementById('siteFooter');
  if (!footer) return;
  footer.innerHTML = `
    <div class="container">
      <div class="footer-grid">
        <div>
          <span class="brand-text"><span class="brand-name">Secangkir</span><span class="brand-tag">Cafe &amp; Mart</span></span>
          <p>Freshly brewed coffee, local favourites and western comfort food — one cup, one plate at a time.</p>
          ${socialLinksHTML()}
        </div>
        <div>
          <h4>Explore</h4>
          <ul>
            <li><a href="index.html">Home</a></li>
            <li><a href="products.html">Menu</a></li>
            <li><a href="order.html">Order online</a></li>
            <li><a href="contact.html">Contact us</a></li>
          </ul>
        </div>
        <div>
          <h4>Visit us</h4>
          <ul>
            <li>${esc(SITE.address)}</li>
            <li><a href="tel:${esc(SITE.phone.replace(/[^\d+]/g, ''))}">${esc(SITE.phone)}</a></li>
            <li><a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a></li>
          </ul>
        </div>
        <div>
          <h4>Opening hours</h4>
          ${hoursListHTML()}
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${new Date().getFullYear()} ${esc(SITE.name)}. All rights reserved.</span>
        <span>Made with ☕ in Malaysia</span>
      </div>
    </div>`;
}

/* ---------- Toasts ---------- */
function toast(message, type = 'ok') {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'toast-wrap';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');
    document.body.appendChild(wrap);
  }
  const el = document.createElement('div');
  el.className = type === 'error' ? 'toast error' : 'toast';
  el.innerHTML = `${icon(type === 'error' ? 'alert' : 'check')}<span>${esc(message)}</span>`;
  wrap.appendChild(el);
  while (wrap.children.length > 3) wrap.firstElementChild.remove();
  setTimeout(() => {
    el.classList.add('hide');
    el.addEventListener('animationend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 400); // in case animations are off
  }, 2200);
}

/* ---------- Form error helpers (order + contact) ---------- */
function clearFieldErrors(form) {
  form.querySelectorAll('.field.invalid').forEach((f) => f.classList.remove('invalid'));
  form.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
}

function showFieldErrors(form, errors) {
  clearFieldErrors(form);
  let first = null;
  Object.entries(errors || {}).forEach(([name, message]) => {
    const input = form.querySelector(`[name="${name}"]`);
    const field = input && input.closest('.field');
    if (!field) return;
    let msg = field.querySelector('.field-error');
    if (!msg) {
      msg = document.createElement('p');
      msg.className = 'field-error';
      msg.id = `err-${name}`;
      field.appendChild(msg);
    }
    msg.textContent = message;
    field.classList.add('invalid');
    field.querySelectorAll('input, select, textarea').forEach((el) => {
      el.setAttribute('aria-invalid', 'true');
      el.setAttribute('aria-describedby', msg.id);
    });
    if (!first) first = input;
  });
  if (first) first.focus();
  return Boolean(first);
}

function showAlert(el, type, message) {
  el.className = `alert ${type} show`;
  el.textContent = message;
}

function hideAlert(el) {
  el.className = 'alert';
  el.textContent = '';
}

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const isPhone = (v) => /^\+?[0-9\s\-()]+$/.test(v) && v.replace(/\D/g, '').length >= 9 && v.replace(/\D/g, '').length <= 15;

/* ---------- Scroll reveal ---------- */
function initReveal() {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  items.forEach((el) => io.observe(el));
}

/* ---------- Boot ---------- */
document.querySelectorAll('[data-icon]').forEach((el) => {
  el.outerHTML = icon(el.dataset.icon);
});

initNav();
renderFooter();
updateCartBadges();
updateCartBar();
initReveal();

document.addEventListener('cart:change', () => {
  updateCartBadges();
  refreshCartControls();
  updateCartBar();
});
