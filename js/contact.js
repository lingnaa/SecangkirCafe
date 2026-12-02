/* Contact page: contact details (from SITE in main.js) + message form (api/contact.php) */

(function initContact() {
  const info = document.getElementById('contactInfo');
  const mapUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(SITE.address);
  const tel = SITE.phone.replace(/[^\d+]/g, '');

  info.innerHTML = `
    <div class="info-card">
      <span class="feature-icon">${icon('pin')}</span>
      <div><h3>Visit us</h3><p>${esc(SITE.address)}</p><a href="${esc(mapUrl)}" target="_blank" rel="noopener">Get directions →</a></div>
    </div>
    <div class="info-card">
      <span class="feature-icon">${icon('phone')}</span>
      <div><h3>Call or WhatsApp</h3>
        <a href="tel:${esc(tel)}">${esc(SITE.phone)}</a><br>
        <a href="https://wa.me/${esc(SITE.whatsapp)}" target="_blank" rel="noopener">Chat on WhatsApp →</a>
      </div>
    </div>
    <div class="info-card">
      <span class="feature-icon">${icon('mail')}</span>
      <div><h3>Email</h3><a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a></div>
    </div>
    <div class="info-card">
      <span class="feature-icon">${icon('clock')}</span>
      <div style="flex:1"><h3>Opening hours</h3>${hoursListHTML()}</div>
    </div>
    <div class="info-card">
      <span class="feature-icon">${icon('chat')}</span>
      <div><h3>Follow us</h3>${socialLinksHTML()}</div>
    </div>`;

  const form = document.getElementById('contactForm');
  const alertEl = document.getElementById('contactAlert');
  const submitBtn = document.getElementById('sendMessage');

  form.addEventListener('input', (e) => {
    const field = e.target.closest('.field.invalid');
    if (field) field.classList.remove('invalid');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(alertEl);

    const fd = new FormData(form);
    const data = {
      name: (fd.get('name') || '').trim(),
      email: (fd.get('email') || '').trim(),
      phone: (fd.get('phone') || '').trim(),
      subject: fd.get('subject') || '',
      message: (fd.get('message') || '').trim(),
    };

    const errors = {};
    if (!data.name) errors.name = 'Please enter your name.';
    if (!data.email) errors.email = 'Please enter your email.';
    else if (!isEmail(data.email)) errors.email = 'Please enter a valid email address.';
    if (data.phone && !isPhone(data.phone)) errors.phone = 'Please enter a valid phone number.';
    if (!data.subject) errors.subject = 'Please choose a subject.';
    if (data.message.length < 10) errors.message = 'Please write at least 10 characters.';
    if (showFieldErrors(form, errors)) return;

    submitBtn.classList.add('is-loading');
    submitBtn.disabled = true;
    const res = await postJson('api/contact.php', data);
    submitBtn.classList.remove('is-loading');
    submitBtn.disabled = false;

    if (!res.ok) {
      if (res.data.errors) showFieldErrors(form, res.data.errors);
      showAlert(alertEl, 'error', res.data.message || 'Your message could not be sent. Please try again.');
      return;
    }

    form.reset();
    clearFieldErrors(form);
    showAlert(alertEl, 'success', res.data.message);
    toast('Message sent');
  });
})();
