(function () {
  const { getSettings, fetchJson, buildWhatsappHref } = window.BrickApi;

  let whatsappNumber = '923407083883';

  function updateWhatsAppLink(form) {
    const waLink = form.querySelector('[data-form-wa]');
    if (!waLink) return;
    const name = (form.querySelector('[name="name"]')?.value || '').trim();
    const phone = (form.querySelector('[name="phone"]')?.value || '').trim();
    const city = (form.querySelector('[name="city"]')?.value || '').trim();
    const grade = form.querySelector('[name="grade"]')?.value || 'awwal';
    const quantity = (form.querySelector('[name="quantity"]')?.value || '').trim();
    const message = (form.querySelector('[name="message"]')?.value || '').trim();

    const lines = [
      'Assalam o Alaikum, I would like to enquire about bricks:',
      name ? `Name: ${name}` : '',
      phone ? `Phone: ${phone}` : '',
      city ? `City: ${city}` : '',
      `Grade: ${grade.toUpperCase()}`,
      quantity ? `Quantity: ${quantity}` : '',
      message ? `Details: ${message}` : '',
    ].filter(Boolean);

    waLink.href = buildWhatsappHref(whatsappNumber, lines.join('\n'));
  }

  function wireForm(form) {
    const statusBox = form.querySelector('[data-form-status]');
    const submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener('input', () => updateWhatsAppLink(form));
    form.addEventListener('change', () => updateWhatsAppLink(form));
    updateWhatsAppLink(form);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!statusBox) return;

      statusBox.className = 'form-status';
      statusBox.textContent = '';

      const payload = {
        name: (form.querySelector('[name="name"]')?.value || '').trim(),
        phone: (form.querySelector('[name="phone"]')?.value || '').trim(),
        city: (form.querySelector('[name="city"]')?.value || '').trim(),
        grade: form.querySelector('[name="grade"]')?.value || 'awwal',
        quantity: (form.querySelector('[name="quantity"]')?.value || '').trim(),
        message: (form.querySelector('[name="message"]')?.value || '').trim(),
        website: (form.querySelector('[name="website"]')?.value || '').trim(),
      };

      if (payload.name.length < 2) {
        statusBox.className = 'form-status form-status--err is-visible';
        statusBox.textContent = 'Please enter your name (at least 2 characters).';
        return;
      }

      if (payload.phone.replace(/\D/g, '').length < 7) {
        statusBox.className = 'form-status form-status--err is-visible';
        statusBox.textContent = 'Please enter a valid phone or WhatsApp number.';
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await fetchJson('/api/enquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        statusBox.className = 'form-status form-status--ok is-visible';
        statusBox.textContent = res.message || 'Thank you! Your enquiry has been saved.';
        updateWhatsAppLink(form);
        form.reset();
      } catch (err) {
        statusBox.className = 'form-status form-status--err is-visible';
        statusBox.textContent = err.message || 'Could not submit enquiry. Please call or WhatsApp us.';
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  async function init() {
    const forms = document.querySelectorAll('[data-enquiry-form]');
    if (forms.length === 0) return;

    try {
      const s = await getSettings();
      if (s && s.whatsapp1) whatsappNumber = s.whatsapp1;
    } catch {
      // use default
    }

    forms.forEach(wireForm);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
