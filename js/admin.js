/* Admin page: login, orders, messages, menu — talks to api/admin.php */

(function initAdmin() {
  const API = 'api/admin.php';
  const REFRESH_MS = 30000;

  const STATUSES = [
    ['pending', 'Pending'],
    ['preparing', 'Preparing'],
    ['ready', 'Ready'],
    ['completed', 'Completed'],
    ['cancelled', 'Cancelled'],
  ];
  const STATUS_LABEL = Object.fromEntries(STATUSES);
  const TYPE_LABEL = { 'dine-in': 'Dine-in', takeaway: 'Takeaway', delivery: 'Delivery' };
  const PAY_LABEL = { cash: 'Cash', 'online-banking': 'Online banking', 'e-wallet': 'E-wallet' };

  const $ = (id) => document.getElementById(id);
  const loginView = $('loginView');
  const dashView = $('dashView');
  const adminActions = $('adminActions');
  const ordersList = $('ordersList');
  const messagesList = $('messagesList');
  const productRows = $('productRows');

  const state = { tab: 'orders', status: 'all', latestOrderId: null, products: [], timer: null };
  const baseTitle = document.title;

  /* ---------- API ---------- */
  async function get(action, params = {}) {
    let res;
    try {
      res = await fetch(`${API}?${new URLSearchParams({ action, ...params })}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
    } catch {
      return { ok: false, status: 0, data: { message: 'Cannot reach the server. ' + connectionHelp() } };
    }
    const data = await readJson(res);
    return {
      ok: res.ok && data && data.success,
      status: res.status,
      data: data || { message: 'Unexpected response from the server.' },
    };
  }

  const post = (action, body = {}) => postJson(API, { action, ...body });

  // A 401 means the session expired: go back to the login screen.
  function loggedOut(res) {
    if (res.status === 401) {
      showLogin('Your session has ended. Please log in again.');
      return true;
    }
    return false;
  }

  /* ---------- Formatting ---------- */
  function when(value) {
    const d = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return esc(value);
    const abs = d.toLocaleString('en-MY', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const mins = Math.round((Date.now() - d.getTime()) / 60000);
    let rel = '';
    if (mins < 1) rel = 'just now';
    else if (mins < 60) rel = `${mins} min ago`;
    else if (mins < 24 * 60) rel = `${Math.floor(mins / 60)} h ago`;
    return esc(rel ? `${abs} · ${rel}` : abs);
  }

  function stamp() {
    $('lastUpdated').textContent = 'Updated ' + new Date().toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' });
  }

  function setBadge(id, n) {
    const el = $(id);
    el.textContent = n;
    el.hidden = !n;
  }

  /* ---------- Login / logout ---------- */
  function showLogin(message) {
    stopAutoRefresh();
    dashView.hidden = true;
    adminActions.hidden = true;
    loginView.hidden = false;
    document.title = baseTitle;
    const alertEl = $('loginAlert');
    if (message) showAlert(alertEl, 'error', message);
    else hideAlert(alertEl);
    $('password').focus();
  }

  function showDashboard() {
    loginView.hidden = true;
    dashView.hidden = false;
    adminActions.hidden = false;
    selectTab(state.tab);
    startAutoRefresh();
  }

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const alertEl = $('loginAlert');
    const btn = $('loginBtn');
    hideAlert(alertEl);
    clearFieldErrors(form);

    const password = $('password').value;
    if (!password) {
      showFieldErrors(form, { password: 'Please enter the password.' });
      return;
    }

    btn.classList.add('is-loading');
    btn.disabled = true;
    const res = await post('login', { password });
    btn.classList.remove('is-loading');
    btn.disabled = false;

    if (!res.ok) {
      if (res.data.errors) showFieldErrors(form, res.data.errors);
      else showAlert(alertEl, 'error', res.data.message || 'Could not log in.');
      $('password').select();
      return;
    }
    form.reset();
    showDashboard();
  });

  $('logoutBtn').addEventListener('click', async () => {
    await post('logout');
    showLogin();
  });

  /* ---------- Stats ---------- */
  function renderStats(s) {
    if (!s) return;
    $('stats').innerHTML = [
      ['Orders today', s.orders_today, false],
      ['Sales today', money(s.sales_today), false],
      ['Pending orders', s.pending, s.pending > 0],
      ['Unread messages', s.unread, s.unread > 0],
    ].map(([label, value, warn]) => `
      <div class="stat${warn ? ' warn' : ''}"><span>${label}</span><strong>${esc(value)}</strong></div>`).join('');

    setBadge('badgeOrders', s.pending);
    setBadge('badgeMessages', s.unread);
    document.title = s.pending ? `(${s.pending}) ${baseTitle}` : baseTitle;

    if (state.latestOrderId !== null && s.latest_order_id > state.latestOrderId) {
      toast('New order received!');
      if (state.tab === 'orders' && !ordersList.contains(document.activeElement)) loadOrders(true);
    }
    state.latestOrderId = s.latest_order_id;
    stamp();
  }

  /* ---------- Tabs ---------- */
  function selectTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.tab').forEach((btn) => {
      const on = btn.dataset.tab === tab;
      btn.setAttribute('aria-selected', String(on));
      $(`panel-${btn.dataset.tab}`).hidden = !on;
    });
    loadTab(tab);
  }

  function loadTab(tab, quiet = false) {
    if (tab === 'orders') return loadOrders(quiet);
    if (tab === 'messages') return loadMessages(quiet);
    return loadProducts(quiet);
  }

  document.querySelector('.tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab');
    if (btn && btn.dataset.tab !== state.tab) selectTab(btn.dataset.tab);
  });

  $('refreshBtn').addEventListener('click', () => loadTab(state.tab));

  function startAutoRefresh() {
    stopAutoRefresh();
    state.timer = setInterval(async () => {
      if (dashView.hidden || document.hidden) return;
      if (state.tab === 'orders' && !ordersList.contains(document.activeElement)) {
        loadOrders(true);
      } else if (state.tab === 'messages') {
        loadMessages(true);
      } else {
        // Menu tab: only check stats so a new order still gets noticed.
        const res = await get('stats');
        if (!loggedOut(res) && res.ok) renderStats(res.data.stats);
      }
    }, REFRESH_MS);
  }

  function stopAutoRefresh() {
    clearInterval(state.timer);
    state.timer = null;
  }

  /* ---------- Orders ---------- */
  function renderStatusChips(counts) {
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const chips = [['all', 'All', total]].concat(STATUSES.map(([v, label]) => [v, label, counts[v] || 0]));
    $('statusChips').innerHTML = chips.map(([v, label, n]) => `
      <button type="button" class="chip" data-status="${v}" aria-pressed="${v === state.status}">${label}<span class="n">${n}</span></button>`).join('');
  }

  function orderHTML(o) {
    let where = 'Pick up at the counter';
    if (o.order_type === 'dine-in') where = `Table <b>${esc(o.table_no)}</b>`;
    if (o.order_type === 'delivery') where = esc(o.address);
    const ref = o.order_no || `#${o.id}`;

    return `
      <article class="order-card st-${o.status}">
        <header>
          <div>
            <div class="order-ref">${esc(ref)}</div>
            <div class="hint">${when(o.created_at)}</div>
          </div>
          <select class="status-select st-${o.status}" data-id="${o.id}" data-ref="${esc(ref)}" data-prev="${o.status}" aria-label="Status of order ${esc(ref)}">
            ${STATUSES.map(([v, label]) => `<option value="${v}"${v === o.status ? ' selected' : ''}>${label}</option>`).join('')}
          </select>
        </header>
        <div class="order-grid">
          <div class="order-meta">
            <div>
              <b>${esc(o.customer_name)}</b> ·
              <a href="tel:${esc(o.phone.replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>
              ${o.email ? ` · <a href="mailto:${esc(o.email)}">${esc(o.email)}</a>` : ''}
            </div>
            <div><span class="pill">${TYPE_LABEL[o.order_type] || esc(o.order_type)}</span> ${where}</div>
            <div>Payment: <b>${PAY_LABEL[o.payment_method] || esc(o.payment_method)}</b></div>
            ${o.notes ? `<div class="note">“${esc(o.notes)}”</div>` : ''}
          </div>
          <div>
            <ul class="order-items">
              ${o.items.map((i) => `<li><span>${i.qty} × ${esc(i.name)}</span><span>${money(i.line_total)}</span></li>`).join('')}
            </ul>
            ${o.delivery_fee > 0 ? `<div class="order-line"><span>Delivery fee</span><span>${money(o.delivery_fee)}</span></div>` : ''}
            <div class="order-totals"><span>Total</span><span>${money(o.total)}</span></div>
          </div>
        </div>
      </article>`;
  }

  async function loadOrders(quiet = false) {
    if (!quiet) ordersList.innerHTML = '<p class="hint">Loading orders…</p>';
    const res = await get('orders', { status: state.status });
    if (loggedOut(res)) return;
    if (!res.ok) {
      ordersList.innerHTML = noticeHTML({ title: 'Could not load orders', message: res.data.message, error: true });
      return;
    }
    renderStats(res.data.stats);
    renderStatusChips(res.data.counts);
    const { orders } = res.data;
    ordersList.innerHTML = orders.length
      ? orders.map(orderHTML).join('')
      : noticeHTML({
        title: 'No orders here',
        message: state.status === 'all' ? 'New orders from the website will appear here.' : `There are no ${STATUS_LABEL[state.status].toLowerCase()} orders.`,
      });
  }

  $('statusChips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    state.status = chip.dataset.status;
    loadOrders();
  });

  ordersList.addEventListener('change', async (e) => {
    const select = e.target.closest('.status-select');
    if (!select) return;
    const status = select.value;
    select.disabled = true;
    const res = await post('order_status', { id: Number(select.dataset.id), status });
    if (loggedOut(res)) return;
    if (!res.ok) {
      select.value = select.dataset.prev;
      select.disabled = false;
      toast(res.data.message || 'Could not update the order.', 'error');
      return;
    }
    toast(`${select.dataset.ref} marked as ${STATUS_LABEL[status]}`);
    select.blur();
    loadOrders(true);
  });

  /* ---------- Messages ---------- */
  function messageHTML(m) {
    const reply = `mailto:${m.email}?subject=${encodeURIComponent('Re: ' + m.subject)}`;
    return `
      <article class="msg-card${m.is_read ? '' : ' unread'}">
        <header>
          <div class="who">
            <b>${esc(m.name)}</b>${m.is_read ? '' : '<span class="new">New</span>'}<br>
            <a href="mailto:${esc(m.email)}">${esc(m.email)}</a>${m.phone ? ` · <a href="tel:${esc(m.phone.replace(/[^\d+]/g, ''))}">${esc(m.phone)}</a>` : ''}
          </div>
          <div class="hint">${when(m.created_at)}</div>
        </header>
        <div style="margin-top: 12px"><span class="pill">${esc(m.subject)}</span></div>
        <p class="msg-body">${esc(m.message)}</p>
        <div class="msg-actions">
          <a class="btn btn-sm btn-primary" href="${esc(reply)}">Reply by email</a>
          <button type="button" class="btn btn-sm btn-outline" data-read="${m.id}" data-value="${m.is_read ? 0 : 1}">
            ${m.is_read ? 'Mark as unread' : 'Mark as read'}
          </button>
        </div>
      </article>`;
  }

  async function loadMessages(quiet = false) {
    if (!quiet) messagesList.innerHTML = '<p class="hint">Loading messages…</p>';
    const res = await get('messages');
    if (loggedOut(res)) return;
    if (!res.ok) {
      messagesList.innerHTML = noticeHTML({ title: 'Could not load messages', message: res.data.message, error: true });
      return;
    }
    renderStats(res.data.stats);
    const { messages } = res.data;
    messagesList.innerHTML = messages.length
      ? messages.map(messageHTML).join('')
      : noticeHTML({ title: 'No messages yet', message: 'Messages sent from the contact page will appear here.' });
  }

  messagesList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-read]');
    if (!btn) return;
    btn.disabled = true;
    const res = await post('message_read', { id: Number(btn.dataset.read), is_read: btn.dataset.value === '1' });
    if (loggedOut(res)) return;
    if (!res.ok) {
      btn.disabled = false;
      toast(res.data.message || 'Could not update the message.', 'error');
      return;
    }
    loadMessages(true);
  });

  /* ---------- Menu ---------- */
  function productRowHTML(p) {
    return `
      <tr data-id="${p.id}" class="${p.is_available ? '' : 'off'}">
        <td>
          <div class="item">
            <img src="${imgSrc(p.image)}" alt="" class="${fitClass(p.image)}" loading="lazy" width="44" height="44">
            <div><b>${esc(p.name)}</b><span>${esc(p.category)}</span></div>
          </div>
        </td>
        <td><input type="number" class="price-input" data-field="price" min="0.10" max="9999.99" step="0.10" value="${p.price.toFixed(2)}" aria-label="Price of ${esc(p.name)} in RM"></td>
        <td><input type="checkbox" class="switch" data-field="is_available" ${p.is_available ? 'checked' : ''} aria-label="Show ${esc(p.name)} on the menu"></td>
        <td><input type="checkbox" class="switch" data-field="is_featured" ${p.is_featured ? 'checked' : ''} aria-label="Mark ${esc(p.name)} as popular"></td>
      </tr>`;
  }

  function renderProducts() {
    const q = $('productSearch').value.trim().toLowerCase();
    const list = state.products.filter((p) => !q || `${p.name} ${p.category}`.toLowerCase().includes(q));
    productRows.innerHTML = list.length
      ? list.map(productRowHTML).join('')
      : `<tr><td colspan="4" class="hint">No items match “${esc(q)}”.</td></tr>`;
  }

  async function loadProducts(quiet = false) {
    if (!quiet) productRows.innerHTML = '<tr><td colspan="4" class="hint">Loading menu…</td></tr>';
    const res = await get('products');
    if (loggedOut(res)) return;
    if (!res.ok) {
      productRows.innerHTML = `<tr><td colspan="4">${noticeHTML({ title: 'Could not load the menu', message: res.data.message, error: true })}</td></tr>`;
      return;
    }
    renderStats(res.data.stats);
    state.products = res.data.products;
    renderProducts();
  }

  $('productSearch').addEventListener('input', renderProducts);

  productRows.addEventListener('change', async (e) => {
    const input = e.target.closest('[data-field]');
    if (!input) return;
    const row = input.closest('tr');
    const id = Number(row.dataset.id);
    const product = state.products.find((p) => p.id === id);
    const field = input.dataset.field;

    let value;
    if (field === 'price') {
      value = Math.round(parseFloat(input.value) * 100) / 100;
      if (!(value >= 0.1 && value <= 9999.99)) {
        input.value = product.price.toFixed(2);
        toast('Price must be between RM 0.10 and RM 9,999.99', 'error');
        return;
      }
    } else {
      value = input.checked;
    }

    input.disabled = true;
    const res = await post('product_update', { id, [field]: value });
    input.disabled = false;
    if (loggedOut(res)) return;

    if (!res.ok) {
      // Put the old value back.
      if (field === 'price') input.value = product.price.toFixed(2);
      else input.checked = product[field];
      toast(res.data.message || 'Could not save the change.', 'error');
      return;
    }

    Object.assign(product, res.data.product);
    if (field === 'price') input.value = product.price.toFixed(2);
    row.classList.toggle('off', !product.is_available);
    const what = {
      price: `price set to ${money(product.price)}`,
      is_available: product.is_available ? 'shown on the menu' : 'hidden from the menu',
      is_featured: product.is_featured ? 'marked as popular' : 'removed from popular',
    }[field];
    toast(`${product.name} ${what}`);
  });

  /* ---------- Boot ---------- */
  (async () => {
    const res = await get('session');
    if (!res.ok) showLogin(res.data.message);
    else if (res.data.logged_in) showDashboard();
    else showLogin();
  })();
})();
