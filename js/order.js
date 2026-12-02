/* Order page: cart review, customer details, place order (api/order.php) */

(async function initOrder() {
  const form = document.getElementById('orderForm');
  const list = document.getElementById('cartList');
  const emptyEl = document.getElementById('orderEmpty');
  const doneEl = document.getElementById('orderDone');
  const alertEl = document.getElementById('orderAlert');
  const submitBtn = document.getElementById('placeOrder');
  const tableField = document.getElementById('tableField');
  const addressField = document.getElementById('addressField');

  const out = {
    count: document.getElementById('itemCount'),
    subtotal: document.getElementById('subtotal'),
    feeRow: document.getElementById('feeRow'),
    fee: document.getElementById('deliveryFee'),
    total: document.getElementById('total'),
  };

  let menu = null;
  let renderedIds = '';
  let submitted = false;

  /* ----- Cart ----- */
  function cartLines() {
    return Cart.entries()
      .map(([id, qty]) => ({ p: menu.byId.get(id), qty }))
      .filter((l) => l.p);
  }

  function lineHTML({ p, qty }) {
    return `
      <li class="cart-item" data-line="${p.id}">
        <div class="thumb"><img src="${imgSrc(p.image)}" alt="" class="${fitClass(p.image)}" width="72" height="72"></div>
        <div>
          <h3>${esc(p.name)}</h3>
          <div class="unit">${money(p.price)} each</div>
          <div class="controls">
            <div class="cart-control" data-id="${p.id}" data-name="${esc(p.name)}">${cartControlHTML(p)}</div>
            <button type="button" class="remove" data-remove="${p.id}">Remove</button>
          </div>
        </div>
        <div class="line-total">${money(p.price * qty)}</div>
      </li>`;
  }

  function orderType() {
    const checked = form.querySelector('input[name="order_type"]:checked');
    return checked ? checked.value : '';
  }

  function updateSummary(lines) {
    const count = lines.reduce((s, l) => s + l.qty, 0);
    const subtotal = lines.reduce((s, l) => s + l.p.price * l.qty, 0);
    const fee = orderType() === 'delivery' ? menu.settings.delivery_fee : 0;
    out.count.textContent = `${count} item${count === 1 ? '' : 's'}`;
    out.subtotal.textContent = money(subtotal);
    out.feeRow.hidden = orderType() !== 'delivery';
    out.fee.textContent = money(fee);
    out.total.textContent = money(subtotal + fee);
  }

  function renderCart() {
    if (submitted) return;
    const lines = cartLines();

    if (!lines.length) {
      form.hidden = true;
      emptyEl.hidden = false;
      renderedIds = '';
      return;
    }
    form.hidden = false;
    emptyEl.hidden = true;

    const ids = lines.map((l) => l.p.id).join(',');
    if (ids !== renderedIds) {
      const hadFocus = list.contains(document.activeElement);
      list.innerHTML = lines.map(lineHTML).join('');
      renderedIds = ids;
      if (hadFocus) document.getElementById('cartHeading').focus();
    } else {
      lines.forEach((l) => {
        list.querySelector(`[data-line="${l.p.id}"] .line-total`).textContent = money(l.p.price * l.qty);
      });
    }
    updateSummary(lines);
  }

  list.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    const id = Number(btn.dataset.remove);
    const p = menu.byId.get(id);
    Cart.remove(id);
    if (p) toast(`${p.name} removed`);
  });

  /* ----- Order type: show table no. or address ----- */
  function syncOrderType() {
    const type = orderType();
    tableField.hidden = type !== 'dine-in';
    addressField.hidden = type !== 'delivery';
    tableField.querySelector('input').required = type === 'dine-in';
    addressField.querySelector('textarea').required = type === 'delivery';
    if (menu) updateSummary(cartLines());
  }
  form.addEventListener('change', (e) => {
    if (e.target.name === 'order_type') syncOrderType();
    const field = e.target.closest('.field.invalid');
    if (field) field.classList.remove('invalid');
  });
  form.addEventListener('input', (e) => {
    const field = e.target.closest('.field.invalid');
    if (field) field.classList.remove('invalid');
  });

  /* ----- Validation (the server checks again) ----- */
  function validate(data) {
    const errors = {};
    if (!data.name) errors.name = 'Please enter your name.';
    if (!data.phone) errors.phone = 'Please enter your phone number.';
    else if (!isPhone(data.phone)) errors.phone = 'Please enter a valid phone number, e.g. 012-345 6789.';
    if (data.email && !isEmail(data.email)) errors.email = 'Please enter a valid email address.';
    if (!data.order_type) errors.order_type = 'Please choose how you would like your order.';
    if (data.order_type === 'dine-in' && !data.table_no) errors.table_no = 'Please enter your table number.';
    if (data.order_type === 'delivery' && !data.address) errors.address = 'Please enter your delivery address.';
    if (!data.payment_method) errors.payment_method = 'Please choose a payment method.';
    return errors;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(alertEl);

    const fd = new FormData(form);
    const data = {
      name: (fd.get('name') || '').trim(),
      phone: (fd.get('phone') || '').trim(),
      email: (fd.get('email') || '').trim(),
      order_type: fd.get('order_type') || '',
      table_no: (fd.get('table_no') || '').trim(),
      address: (fd.get('address') || '').trim(),
      payment_method: fd.get('payment_method') || '',
      notes: (fd.get('notes') || '').trim(),
      items: Cart.entries().map(([id, qty]) => ({ id, qty })),
    };

    const errors = validate(data);
    if (showFieldErrors(form, errors)) {
      showAlert(alertEl, 'error', 'Please check the highlighted fields.');
      return;
    }

    submitBtn.classList.add('is-loading');
    submitBtn.disabled = true;
    const res = await postJson('api/order.php', data);
    submitBtn.classList.remove('is-loading');
    submitBtn.disabled = false;

    if (!res.ok) {
      if (res.data.errors) showFieldErrors(form, res.data.errors);
      showAlert(alertEl, 'error', res.data.message || 'Your order could not be placed. Please try again.');
      return;
    }

    submitted = true;
    Cart.clear();
    showConfirmation(res.data, data);
  });

  /* ----- Confirmation ----- */
  function showConfirmation(order, details) {
    const nextStep = {
      'dine-in': `Sit back and relax — we'll bring it to table ${details.table_no}.`,
      takeaway: "We'll have it ready for you at the counter.",
      delivery: `We'll deliver it to you soon and call ${details.phone} if we need anything.`,
    }[order.order_type];
    const payNote = details.payment_method === 'cash'
      ? 'Please pay in cash at the counter or upon delivery.'
      : 'We will send the payment details to your phone.';

    doneEl.innerHTML = `
      <div class="confirm panel">
        <div class="tick">${icon('check')}</div>
        <h2>Thank you, ${esc(details.name)}!</h2>
        <p>${esc(order.message)} ${esc(nextStep)}</p>
        <div class="order-no">Order ${esc(order.order_no)}</div>
        <p class="hint">${esc(payNote)}</p>
        <div class="receipt">
          <ul>
            ${order.items.map((i) => `<li><span>${i.qty} × ${esc(i.name)}</span><span>${money(i.line_total)}</span></li>`).join('')}
          </ul>
          <dl class="summary-rows">
            <div><dt>Subtotal</dt><dd>${money(order.subtotal)}</dd></div>
            ${order.delivery_fee > 0 ? `<div><dt>Delivery fee</dt><dd>${money(order.delivery_fee)}</dd></div>` : ''}
            <div class="total"><dt>Total</dt><dd>${money(order.total)}</dd></div>
          </dl>
        </div>
        <div class="hero-actions">
          <a class="btn btn-primary" href="products.html">Order something else</a>
          <a class="btn btn-outline" href="index.html">Back to home</a>
        </div>
      </div>`;
    form.hidden = true;
    emptyEl.hidden = true;
    doneEl.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    doneEl.querySelector('h2').setAttribute('tabindex', '-1');
    doneEl.querySelector('h2').focus({ preventScroll: true });
  }

  /* ----- Boot ----- */
  syncOrderType();
  if (!Cart.count()) {
    form.hidden = true;
    emptyEl.hidden = false;
  }

  try {
    menu = await loadMenu();
  } catch (err) {
    list.innerHTML = `<li>${noticeHTML({ title: 'Menu unavailable', message: err.message, error: true, action: RETRY_BUTTON })}</li>`;
    submitBtn.disabled = true;
    return;
  }

  document.getElementById('feeHint').textContent = money(menu.settings.delivery_fee);

  // Drop items that are no longer on the menu.
  const missing = Cart.entries().filter(([id]) => !menu.byId.has(id));
  if (missing.length) {
    missing.forEach(([id]) => Cart.remove(id));
    toast('Some items are no longer available and were removed');
  }

  renderCart();
  document.addEventListener('cart:change', renderCart);
})();
