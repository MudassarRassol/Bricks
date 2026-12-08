(function () {
  function initAdminLogoFallbacks() {
    document.querySelectorAll('[data-admin-logo]').forEach((img) => {
      const wrap = img.closest('.admin-brand');
      if (!wrap) return;
      img.addEventListener('error', () => wrap.classList.add('is-logo-error'));
      img.addEventListener('load', () => wrap.classList.remove('is-logo-error'));
      if (img.complete && img.naturalWidth === 0) {
        wrap.classList.add('is-logo-error');
      }
    });
    document.querySelectorAll('[data-admin-mark]').forEach((mark) => {
      const wrap = mark.closest('.admin-brand');
      if (!wrap) return;
      mark.addEventListener('error', () => wrap.classList.add('is-mark-error'));
    });
  }
  initAdminLogoFallbacks();

  function showToast(message, isError = false) {
    const toast = document.getElementById('admin-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.className = `toast is-visible ${isError ? 'toast--err' : 'toast--ok'}`;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.className = 'toast';
    }, 3600);
  }

  function formatPkr(n) {
    return 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-US');
  }

  function waHrefFromPhone(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('0')) return `https://wa.me/92${digits.slice(1)}`;
    if (digits.startsWith('92')) return `https://wa.me/${digits}`;
    return `https://wa.me/${digits}`;
  }

  async function apiJson(url, options = {}) {
    const res = await fetch(url, options);
    if (res.status === 401 && !url.endsWith('/login')) {
      window.location.href = '/admin/login';
      throw new Error('Session expired');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function confirmAction(title, message) {
    const dialog = document.getElementById('confirm-dialog');
    const titleEl = document.getElementById('confirm-title');
    const msgEl = document.getElementById('confirm-message');
    const okBtn = document.getElementById('confirm-ok');
    const cancelBtn = document.getElementById('confirm-cancel');

    if (!dialog || typeof dialog.showModal !== 'function') {
      return Promise.resolve(true);
    }

    titleEl.textContent = title;
    msgEl.textContent = message;

    return new Promise((resolve) => {
      function cleanup(result) {
        okBtn.removeEventListener('click', onOk);
        cancelBtn.removeEventListener('click', onCancel);
        dialog.close();
        resolve(result);
      }
      function onOk() { cleanup(true); }
      function onCancel() { cleanup(false); }
      okBtn.addEventListener('click', onOk);
      cancelBtn.addEventListener('click', onCancel);
      dialog.showModal();
    });
  }

  // --- LOGIN PAGE ---
  function initLoginPage() {
    const form = document.getElementById('admin-login-form');
    if (!form) return;

    const errEl = document.getElementById('login-error');
    const submitBtn = document.getElementById('login-submit');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.style.display = 'none';
      submitBtn.disabled = true;

      try {
        await apiJson('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: document.getElementById('login-email').value.trim(),
            password: document.getElementById('login-password').value,
          }),
        });
        window.location.href = '/admin/dashboard.html';
      } catch (err) {
        errEl.textContent = err.message || 'Invalid email or password.';
        errEl.style.display = 'block';
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  // --- DASHBOARD PAGE ---
  let currentProductImages = [];
  let enquiryFilter = 'all';

  function initTabs() {
    const tabs = document.querySelectorAll('.tab-btn[data-tab]');
    const panels = document.querySelectorAll('.panel[data-panel]');
    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        tabs.forEach((b) => b.classList.toggle('is-active', b === btn));
        panels.forEach((p) => p.classList.toggle('is-active', p.getAttribute('data-panel') === target));
      });
    });
  }

  function updateRatesPreview() {
    const aMin = Number(document.getElementById('rate-awwal-min')?.value) || 0;
    const aMax = Number(document.getElementById('rate-awwal-max')?.value) || 0;
    const dMin = Number(document.getElementById('rate-doem-min')?.value) || 0;
    const dMax = Number(document.getElementById('rate-doem-max')?.value) || 0;
    const tSize = Number(document.getElementById('rate-trolley-size')?.value) || 12000;
    const box = document.getElementById('rates-live-preview');
    if (!box) return;
    box.textContent = `Awwal trolley (${tSize.toLocaleString()}): ${formatPkr(aMin * tSize)} – ${formatPkr(aMax * tSize)}  |  Doem trolley: ${formatPkr(dMin * tSize)} – ${formatPkr(dMax * tSize)}`;
  }

  async function loadRates() {
    const preview = document.getElementById('rates-live-preview');
    try {
      const data = await apiJson('/api/rates');
      const awwal = (data.rates || []).find((r) => r.grade === 'awwal');
      const doem = (data.rates || []).find((r) => r.grade === 'doem');
      document.getElementById('rate-trolley-size').value = data.trolleySize || 12000;
      if (awwal) {
        document.getElementById('rate-awwal-min').value = awwal.minPrice;
        document.getElementById('rate-awwal-max').value = awwal.maxPrice;
      }
      if (doem) {
        document.getElementById('rate-doem-min').value = doem.minPrice;
        document.getElementById('rate-doem-max').value = doem.maxPrice;
      }
      updateRatesPreview();
    } finally {
      if (preview) preview.setAttribute('aria-busy', 'false');
    }
  }

  function renderProductImagesPreview() {
    const wrap = document.getElementById('prod-images-preview');
    if (!wrap) return;
    wrap.innerHTML = '';
    currentProductImages.forEach((img, idx) => {
      const box = document.createElement('div');
      box.className = 'thumb-box';
      const el = document.createElement('img');
      el.src = img.url;
      el.alt = 'Product photo';
      const rem = document.createElement('button');
      rem.type = 'button';
      rem.className = 'thumb-remove';
      rem.textContent = '×';
      rem.setAttribute('aria-label', 'Remove image');
      rem.addEventListener('click', () => {
        currentProductImages.splice(idx, 1);
        renderProductImagesPreview();
      });
      box.appendChild(el);
      box.appendChild(rem);
      wrap.appendChild(box);
    });
  }

  function resetProductForm() {
    document.getElementById('product-form-heading').textContent = 'Add New Product';
    document.getElementById('prod-id').value = '';
    document.getElementById('prod-name').value = '';
    document.getElementById('prod-name-ur').value = '';
    document.getElementById('prod-grade').value = 'awwal';
    document.getElementById('prod-size').value = '';
    document.getElementById('prod-min-price').value = '';
    document.getElementById('prod-max-price').value = '';
    document.getElementById('prod-desc').value = '';
    document.getElementById('prod-desc-ur').value = '';
    document.getElementById('prod-visible').value = 'true';
    document.getElementById('prod-files').value = '';
    currentProductImages = [];
    renderProductImagesPreview();
  }

  async function loadProducts() {
    const list = document.getElementById('admin-products-list');
    if (list) list.setAttribute('aria-busy', 'true');
    const data = await apiJson('/api/admin/products');
    if (!list) return;
    list.innerHTML = '';
    list.setAttribute('aria-busy', 'false');

    (data.products || []).forEach((p, idx, arr) => {
      const row = document.createElement('div');
      row.className = 'list-row';

      const info = document.createElement('div');
      info.style.flex = '1';
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = `${p.grade} · ${p.visible ? 'Visible' : 'Hidden'}`;
      const title = document.createElement('h3');
      title.style.margin = '4px 0';
      title.textContent = p.name;
      const desc = document.createElement('p');
      desc.style.margin = '0';
      desc.style.color = 'var(--ink-muted)';
      desc.textContent = p.description || '';
      info.appendChild(badge);
      info.appendChild(title);
      info.appendChild(desc);

      if (p.images && p.images.length) {
        const thumbs = document.createElement('div');
        thumbs.className = 'thumb-row';
        p.images.forEach((im) => {
          const box = document.createElement('div');
          box.className = 'thumb-box';
          const img = document.createElement('img');
          img.src = im.url;
          img.alt = p.name;
          box.appendChild(img);
          thumbs.appendChild(box);
        });
        info.appendChild(thumbs);
      }

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '6px';
      actions.style.flexWrap = 'wrap';

      if (idx > 0) {
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'btn btn--outline btn--sm';
        upBtn.textContent = '↑ Up';
        upBtn.addEventListener('click', async () => {
          await apiJson(`/api/admin/products/${p._id}/order`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ direction: 'up' }),
          });
          await loadProducts();
        });
        actions.appendChild(upBtn);
      }
      if (idx < arr.length - 1) {
        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'btn btn--outline btn--sm';
        downBtn.textContent = '↓ Down';
        downBtn.addEventListener('click', async () => {
          await apiJson(`/api/admin/products/${p._id}/order`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ direction: 'down' }),
          });
          await loadProducts();
        });
        actions.appendChild(downBtn);
      }

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn--dark btn--sm';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => {
        document.getElementById('product-form-heading').textContent = `Edit: ${p.name}`;
        document.getElementById('prod-id').value = p._id;
        document.getElementById('prod-name').value = p.name || '';
        document.getElementById('prod-name-ur').value = p.nameUr || '';
        document.getElementById('prod-grade').value = p.grade || 'awwal';
        document.getElementById('prod-size').value = p.sizeText || '';
        document.getElementById('prod-min-price').value = p.minPrice ?? '';
        document.getElementById('prod-max-price').value = p.maxPrice ?? '';
        document.getElementById('prod-desc').value = p.description || '';
        document.getElementById('prod-desc-ur').value = p.descriptionUr || '';
        document.getElementById('prod-visible').value = p.visible ? 'true' : 'false';
        currentProductImages = Array.isArray(p.images) ? [...p.images] : [];
        renderProductImagesPreview();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn--danger btn--sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        const ok = await confirmAction('Delete Product', `Delete "${p.name}"?`);
        if (!ok) return;
        await apiJson(`/api/admin/products/${p._id}`, { method: 'DELETE' });
        showToast('Product deleted.');
        await loadProducts();
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      row.appendChild(info);
      row.appendChild(actions);
      list.appendChild(row);
    });
  }

  async function loadMedia() {
    const grid = document.getElementById('admin-media-grid');
    if (grid) grid.setAttribute('aria-busy', 'true');
    const data = await apiJson('/api/admin/media');
    if (!grid) return;
    grid.innerHTML = '';
    grid.setAttribute('aria-busy', 'false');

    (data.media || []).forEach((m) => {
      const card = document.createElement('div');
      card.className = 'media-admin-card';

      const preview = document.createElement('div');
      preview.className = 'media-admin-card__preview';
      if (m.resourceType === 'video') {
        const v = document.createElement('video');
        v.controls = true;
        v.preload = 'none';
        v.muted = true;
        if (m.poster) v.poster = m.poster;
        const src = document.createElement('source');
        src.src = m.url;
        src.type = 'video/mp4';
        v.appendChild(src);
        preview.appendChild(v);
      } else {
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.src = m.url;
        img.alt = m.caption || m.category;
        preview.appendChild(img);
      }
      card.appendChild(preview);

      const body = document.createElement('div');
      body.className = 'media-admin-card__body';

      const catSelect = document.createElement('select');
      ['kiln', 'trucks', 'loading', 'size-check', 'videos', 'gallery'].forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        if (m.category === c) opt.selected = true;
        catSelect.appendChild(opt);
      });
      catSelect.style.minHeight = '36px';
      catSelect.style.borderRadius = '8px';
      catSelect.style.border = '1px solid #D5CAB4';
      catSelect.style.padding = '4px 8px';

      const capInput = document.createElement('input');
      capInput.type = 'text';
      capInput.value = m.caption || '';
      capInput.placeholder = 'English caption';
      capInput.style.minHeight = '36px';
      capInput.style.borderRadius = '8px';
      capInput.style.border = '1px solid #D5CAB4';
      capInput.style.padding = '4px 8px';

      const capUrInput = document.createElement('input');
      capUrInput.type = 'text';
      capUrInput.dir = 'rtl';
      capUrInput.value = m.captionUr || '';
      capUrInput.placeholder = 'Urdu caption';
      capUrInput.style.minHeight = '36px';
      capUrInput.style.borderRadius = '8px';
      capUrInput.style.border = '1px solid #D5CAB4';
      capUrInput.style.padding = '4px 8px';

      const orderInput = document.createElement('input');
      orderInput.type = 'number';
      orderInput.value = String(m.order || 0);
      orderInput.style.minHeight = '36px';
      orderInput.style.borderRadius = '8px';
      orderInput.style.border = '1px solid #D5CAB4';
      orderInput.style.padding = '4px 8px';

      const rowBtns = document.createElement('div');
      rowBtns.style.display = 'flex';
      rowBtns.style.gap = '8px';
      rowBtns.style.marginTop = '4px';

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn btn--dark btn--sm';
      saveBtn.textContent = 'Save';
      saveBtn.addEventListener('click', async () => {
        try {
          await apiJson(`/api/admin/media/${m._id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              category: catSelect.value,
              caption: capInput.value.trim(),
              captionUr: capUrInput.value.trim(),
              order: Number(orderInput.value) || 0,
            }),
          });
          showToast('Media updated.');
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn--danger btn--sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        const ok = await confirmAction('Delete Media', `Delete "${m.publicId}" from Cloudinary and database?`);
        if (!ok) return;
        try {
          await apiJson(`/api/admin/media/${m._id}`, { method: 'DELETE' });
          showToast('Media deleted from Cloudinary and MongoDB.');
          await loadMedia();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      rowBtns.appendChild(saveBtn);
      rowBtns.appendChild(delBtn);

      body.appendChild(catSelect);
      body.appendChild(capInput);
      body.appendChild(capUrInput);
      body.appendChild(orderInput);
      body.appendChild(rowBtns);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  async function loadSettings() {
    const s = await apiJson('/api/settings');
    const fieldMap = {
      businessName: 'set-businessName',
      businessName_ur: 'set-businessName-ur',
      logoUrl: 'set-logoUrl',
      tagline: 'set-tagline',
      tagline_ur: 'set-tagline-ur',
      heroTitle: 'set-heroTitle',
      heroTitle_ur: 'set-heroTitle-ur',
      heroSubtitle: 'set-heroSubtitle',
      heroSubtitle_ur: 'set-heroSubtitle-ur',
      aboutText: 'set-aboutText',
      aboutText_ur: 'set-aboutText-ur',
      phone1: 'set-phone1',
      phone2: 'set-phone2',
      address: 'set-address',
      openingHours: 'set-openingHours',
      mapLink: 'set-mapLink',
      mapEmbedUrl: 'set-mapEmbedUrl',
      brickLength: 'set-brickLength',
      brickWidth: 'set-brickWidth',
      brickHeight: 'set-brickHeight',
      trolleySize: 'set-trolleySize',
      deliveryNote: 'set-deliveryNote',
      facebook: 'set-facebook',
      instagram: 'set-instagram',
      youtube: 'set-youtube',
    };
    Object.entries(fieldMap).forEach(([key, id]) => {
      const el = document.getElementById(id);
      if (el) el.value = s[key] ?? '';
    });

    const animToggle = document.getElementById('set-animationsEnabled');
    if (animToggle) animToggle.checked = s.animationsEnabled !== false;

    renderCitiesEditor(Array.isArray(s.serviceCities) ? s.serviceCities : []);

    const statsWrap = document.getElementById('settings-stats-inputs');
    if (statsWrap) {
      statsWrap.innerHTML = '';
      const items = Array.isArray(s.statsItems) && s.statsItems.length
        ? s.statsItems
        : [{}, {}, {}, {}];
      for (let i = 0; i < 4; i++) {
        const item = items[i] || {};
        const box = document.createElement('div');
        box.className = 'card';
        box.style.marginBottom = '0';
        box.style.padding = '14px';
        box.innerHTML = '';

        const h = document.createElement('strong');
        h.textContent = `Stat ${i + 1}`;
        box.appendChild(h);

        const f1 = document.createElement('div');
        f1.className = 'field';
        f1.style.marginTop = '8px';
        const l1 = document.createElement('label');
        l1.textContent = 'Number / Highlight';
        const i1 = document.createElement('input');
        i1.type = 'text';
        i1.className = 'stat-num-in';
        i1.value = item.number || '';
        f1.appendChild(l1);
        f1.appendChild(i1);

        const f2 = document.createElement('div');
        f2.className = 'field';
        f2.style.marginTop = '8px';
        const l2 = document.createElement('label');
        l2.textContent = 'Label (English)';
        const i2 = document.createElement('input');
        i2.type = 'text';
        i2.className = 'stat-lbl-in';
        i2.value = item.label || '';
        f2.appendChild(l2);
        f2.appendChild(i2);

        const f3 = document.createElement('div');
        f3.className = 'field';
        f3.style.marginTop = '8px';
        const l3 = document.createElement('label');
        l3.textContent = 'Label (Urdu)';
        const i3 = document.createElement('input');
        i3.type = 'text';
        i3.dir = 'rtl';
        i3.className = 'stat-lblur-in';
        i3.value = item.labelUr || '';
        f3.appendChild(l3);
        f3.appendChild(i3);

        box.appendChild(f1);
        box.appendChild(f2);
        box.appendChild(f3);
        statsWrap.appendChild(box);
      }
      statsWrap.setAttribute('aria-busy', 'false');
    }
  }

  function createCityEditorRow(city) {
    const row = document.createElement('div');
    row.className = 'city-editor-row';

    const enInput = document.createElement('input');
    enInput.type = 'text';
    enInput.className = 'city-en-in';
    enInput.placeholder = 'City name (English)';
    enInput.setAttribute('aria-label', 'City name in English');
    enInput.value = (city && city.name) || '';

    const urInput = document.createElement('input');
    urInput.type = 'text';
    urInput.dir = 'rtl';
    urInput.className = 'city-ur-in';
    urInput.placeholder = 'شہر کا نام (اردو)';
    urInput.setAttribute('aria-label', 'City name in Urdu');
    urInput.value = (city && city.nameUr) || '';

    const actions = document.createElement('div');
    actions.className = 'city-editor-actions';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'btn btn--outline btn--icon';
    upBtn.textContent = '↑';
    upBtn.title = 'Move up';
    upBtn.setAttribute('aria-label', 'Move city up');
    upBtn.addEventListener('click', () => {
      if (row.previousElementSibling) {
        row.parentNode.insertBefore(row, row.previousElementSibling);
      }
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'btn btn--outline btn--icon';
    downBtn.textContent = '↓';
    downBtn.title = 'Move down';
    downBtn.setAttribute('aria-label', 'Move city down');
    downBtn.addEventListener('click', () => {
      if (row.nextElementSibling) {
        row.parentNode.insertBefore(row.nextElementSibling, row);
      }
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn--danger btn--icon';
    delBtn.textContent = '✕';
    delBtn.title = 'Remove city';
    delBtn.setAttribute('aria-label', 'Remove city');
    delBtn.addEventListener('click', () => {
      row.remove();
    });

    actions.appendChild(upBtn);
    actions.appendChild(downBtn);
    actions.appendChild(delBtn);

    row.appendChild(enInput);
    row.appendChild(urInput);
    row.appendChild(actions);
    return row;
  }

  function renderCitiesEditor(cities) {
    const wrap = document.getElementById('settings-cities-list');
    if (!wrap) return;
    wrap.innerHTML = '';
    (cities || []).forEach((c) => {
      if (c && c.name) wrap.appendChild(createCityEditorRow(c));
    });
    wrap.setAttribute('aria-busy', 'false');
  }

  function renderRowSkeletons(container, count = 2) {
    if (!container) return;
    container.innerHTML = '';
    container.setAttribute('aria-busy', 'true');
    for (let i = 0; i < count; i++) {
      const row = document.createElement('div');
      row.className = 'skeleton-admin-row';
      row.setAttribute('aria-hidden', 'true');
      const main = document.createElement('div');
      main.className = 'skeleton-admin-row__main';
      ['skeleton-line--sm skeleton-w-30', 'skeleton-line--lg skeleton-w-50', 'skeleton-w-70'].forEach((cls) => {
        const line = document.createElement('div');
        line.className = `skeleton skeleton-line ${cls}`;
        main.appendChild(line);
      });
      const actions = document.createElement('div');
      actions.className = 'skeleton-admin-row__actions';
      for (let j = 0; j < 2; j++) {
        const pill = document.createElement('div');
        pill.className = 'skeleton skeleton-pill';
        actions.appendChild(pill);
      }
      row.appendChild(main);
      row.appendChild(actions);
      container.appendChild(row);
    }
  }

  async function loadEnquiries() {
    const list = document.getElementById('admin-enquiries-list');
    renderRowSkeletons(list, 2);
    const q = enquiryFilter === 'all' ? '' : `?status=${encodeURIComponent(enquiryFilter)}`;
    const data = await apiJson(`/api/admin/enquiries${q}`);
    if (!list) return;
    list.innerHTML = '';
    list.setAttribute('aria-busy', 'false');

    const items = data.enquiries || [];
    if (items.length === 0) {
      const p = document.createElement('p');
      p.style.color = 'var(--ink-muted)';
      p.textContent = 'No enquiries in this view.';
      list.appendChild(p);
      return;
    }

    items.forEach((enq) => {
      const row = document.createElement('div');
      row.className = 'list-row';

      const left = document.createElement('div');
      left.style.flex = '1';

      const status = document.createElement('span');
      status.className = `badge ${enq.status === 'done' ? 'badge--done' : ''}`;
      status.textContent = `${enq.status.toUpperCase()} · ${new Date(enq.createdAt).toLocaleString()}`;

      const name = document.createElement('h3');
      name.style.margin = '4px 0';
      name.textContent = `${enq.name} (${enq.grade.toUpperCase()})`;

      const details = document.createElement('p');
      details.style.margin = '0 0 6px';
      const cityPart = enq.city ? ` | City: ${enq.city}` : '';
      details.textContent = `Phone: ${enq.phone}${cityPart} | Qty: ${enq.quantity || '—'}`;

      const msg = document.createElement('p');
      msg.style.margin = '0';
      msg.style.color = 'var(--ink-muted)';
      msg.textContent = enq.message || '';

      left.appendChild(status);
      left.appendChild(name);
      left.appendChild(details);
      left.appendChild(msg);

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.gap = '6px';
      right.style.flexWrap = 'wrap';

      const callA = document.createElement('a');
      callA.className = 'btn btn--outline btn--sm';
      callA.href = `tel:${String(enq.phone || '').replace(/[^+\d]/g, '')}`;
      callA.textContent = 'Call';

      const waA = document.createElement('a');
      waA.className = 'btn btn--wa btn--sm';
      waA.href = waHrefFromPhone(enq.phone);
      waA.target = '_blank';
      waA.rel = 'noopener noreferrer';
      waA.textContent = 'WhatsApp';

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'btn btn--dark btn--sm';
      toggleBtn.textContent = enq.status === 'done' ? 'Mark New' : 'Mark Done';
      toggleBtn.addEventListener('click', async () => {
        await apiJson(`/api/admin/enquiries/${enq._id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: enq.status === 'done' ? 'new' : 'done' }),
        });
        showToast('Enquiry updated.');
        await loadEnquiries();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn--danger btn--sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        const ok = await confirmAction('Delete Enquiry', `Delete enquiry from ${enq.name}?`);
        if (!ok) return;
        await apiJson(`/api/admin/enquiries/${enq._id}`, { method: 'DELETE' });
        showToast('Enquiry deleted.');
        await loadEnquiries();
      });

      right.appendChild(callA);
      right.appendChild(waA);
      right.appendChild(toggleBtn);
      right.appendChild(delBtn);

      row.appendChild(left);
      row.appendChild(right);
      list.appendChild(row);
    });
  }

  async function initDashboard() {
    if (!document.getElementById('rates-form')) return;

    initTabs();

    try {
      const me = await apiJson('/api/admin/me');
      const emailEl = document.getElementById('admin-user-email');
      if (emailEl) {
        emailEl.textContent = `Signed in as ${me.email}`;
        emailEl.setAttribute('aria-busy', 'false');
      }
    } catch {
      return;
    }

    document.getElementById('admin-logout-btn').addEventListener('click', async () => {
      await apiJson('/api/admin/logout', { method: 'POST' });
      window.location.href = '/admin/login';
    });

    // Rates live preview + submit
    ['rate-awwal-min', 'rate-awwal-max', 'rate-doem-min', 'rate-doem-max', 'rate-trolley-size'].forEach((id) => {
      document.getElementById(id).addEventListener('input', updateRatesPreview);
    });

    document.getElementById('rates-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiJson('/api/admin/rates', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trolleySize: Number(document.getElementById('rate-trolley-size').value),
            rates: [
              {
                grade: 'awwal',
                label: 'Awwal (First Class)',
                minPrice: Number(document.getElementById('rate-awwal-min').value),
                maxPrice: Number(document.getElementById('rate-awwal-max').value),
              },
              {
                grade: 'doem',
                label: 'Doem (Second Class)',
                minPrice: Number(document.getElementById('rate-doem-min').value),
                maxPrice: Number(document.getElementById('rate-doem-max').value),
              },
            ],
          }),
        });
        showToast('Rates updated! Public site timestamp refreshed.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Product image upload + form
    document.getElementById('prod-files').addEventListener('change', async (e) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('files', f));
      try {
        const res = await apiJson('/api/admin/upload', { method: 'POST', body: fd });
        currentProductImages.push(...(res.files || []));
        renderProductImagesPreview();
        showToast('Product image(s) uploaded.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById('prod-reset-btn').addEventListener('click', resetProductForm);

    document.getElementById('product-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('prod-id').value;
      const payload = {
        name: document.getElementById('prod-name').value.trim(),
        nameUr: document.getElementById('prod-name-ur').value.trim(),
        grade: document.getElementById('prod-grade').value,
        sizeText: document.getElementById('prod-size').value.trim(),
        minPrice: document.getElementById('prod-min-price').value === '' ? null : Number(document.getElementById('prod-min-price').value),
        maxPrice: document.getElementById('prod-max-price').value === '' ? null : Number(document.getElementById('prod-max-price').value),
        description: document.getElementById('prod-desc').value.trim(),
        descriptionUr: document.getElementById('prod-desc-ur').value.trim(),
        visible: document.getElementById('prod-visible').value === 'true',
        images: currentProductImages,
      };
      try {
        if (id) {
          await apiJson(`/api/admin/products/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          showToast('Product updated.');
        } else {
          await apiJson('/api/admin/products', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          showToast('Product added.');
        }
        resetProductForm();
        await loadProducts();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Gallery preview before upload + XHR upload with progress
    const mediaFilesInput = document.getElementById('media-files');
    mediaFilesInput.addEventListener('change', () => {
      const wrap = document.getElementById('media-preupload-preview');
      wrap.innerHTML = '';
      Array.from(mediaFilesInput.files || []).forEach((file) => {
        const box = document.createElement('div');
        box.className = 'thumb-box';
        const url = URL.createObjectURL(file);
        if (file.type === 'video/mp4') {
          const v = document.createElement('video');
          v.src = url;
          v.muted = true;
          box.appendChild(v);
        } else {
          const img = document.createElement('img');
          img.src = url;
          img.alt = file.name;
          box.appendChild(img);
        }
        wrap.appendChild(box);
      });
    });

    document.getElementById('media-upload-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const files = mediaFilesInput.files;
      if (!files || files.length === 0) return;

      const fd = new FormData();
      fd.append('category', document.getElementById('media-category').value);
      fd.append('caption', document.getElementById('media-caption').value.trim());
      fd.append('captionUr', document.getElementById('media-caption-ur').value.trim());
      Array.from(files).forEach((f) => fd.append('files', f));

      const progWrap = document.getElementById('media-upload-progress-wrap');
      const progBar = document.getElementById('media-upload-progress-bar');
      const btn = document.getElementById('media-upload-btn');
      progWrap.classList.add('is-visible');
      progBar.style.width = '0%';
      btn.disabled = true;

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/admin/media');
      xhr.upload.addEventListener('progress', (ev) => {
        if (ev.lengthComputable) {
          progBar.style.width = `${Math.round((ev.loaded / ev.total) * 100)}%`;
        }
      });
      xhr.addEventListener('load', async () => {
        btn.disabled = false;
        progWrap.classList.remove('is-visible');
        if (xhr.status >= 200 && xhr.status < 300) {
          showToast('Media uploaded to Cloudinary!');
          mediaFilesInput.value = '';
          document.getElementById('media-preupload-preview').innerHTML = '';
          await loadMedia();
        } else {
          const err = JSON.parse(xhr.responseText || '{}');
          showToast(err.error || 'Upload failed.', true);
        }
      });
      xhr.addEventListener('error', () => {
        btn.disabled = false;
        progWrap.classList.remove('is-visible');
        showToast('Network error during upload.', true);
      });
      xhr.send(fd);
    });

    // Add city button
    const addCityBtn = document.getElementById('add-city-btn');
    if (addCityBtn) {
      addCityBtn.addEventListener('click', () => {
        const wrap = document.getElementById('settings-cities-list');
        if (!wrap) return;
        const row = createCityEditorRow({ name: '', nameUr: '' });
        wrap.appendChild(row);
        const firstInput = row.querySelector('.city-en-in');
        if (firstInput) firstInput.focus();
      });
    }

    // Settings form
    document.getElementById('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const numInputs = document.querySelectorAll('.stat-num-in');
      const lblInputs = document.querySelectorAll('.stat-lbl-in');
      const urInputs = document.querySelectorAll('.stat-lblur-in');
      const statsItems = [];
      for (let i = 0; i < numInputs.length; i++) {
        statsItems.push({
          number: numInputs[i].value.trim(),
          label: lblInputs[i].value.trim(),
          labelUr: urInputs[i].value.trim(),
        });
      }

      const cityRows = document.querySelectorAll('#settings-cities-list .city-editor-row');
      const serviceCities = Array.from(cityRows)
        .map((row) => ({
          name: (row.querySelector('.city-en-in')?.value || '').trim(),
          nameUr: (row.querySelector('.city-ur-in')?.value || '').trim(),
        }))
        .filter((c) => c.name.length > 0);

      const animToggle = document.getElementById('set-animationsEnabled');

      const payload = {
        businessName: document.getElementById('set-businessName').value.trim(),
        businessName_ur: document.getElementById('set-businessName-ur').value.trim(),
        animationsEnabled: animToggle ? animToggle.checked : true,
        serviceCities,
        logoUrl: document.getElementById('set-logoUrl').value.trim(),
        tagline: document.getElementById('set-tagline').value.trim(),
        tagline_ur: document.getElementById('set-tagline-ur').value.trim(),
        heroTitle: document.getElementById('set-heroTitle').value.trim(),
        heroTitle_ur: document.getElementById('set-heroTitle-ur').value.trim(),
        heroSubtitle: document.getElementById('set-heroSubtitle').value.trim(),
        heroSubtitle_ur: document.getElementById('set-heroSubtitle-ur').value.trim(),
        aboutText: document.getElementById('set-aboutText').value.trim(),
        aboutText_ur: document.getElementById('set-aboutText-ur').value.trim(),
        phone1: document.getElementById('set-phone1').value.trim(),
        phone2: document.getElementById('set-phone2').value.trim(),
        address: document.getElementById('set-address').value.trim(),
        openingHours: document.getElementById('set-openingHours').value.trim(),
        mapLink: document.getElementById('set-mapLink').value.trim(),
        mapEmbedUrl: document.getElementById('set-mapEmbedUrl').value.trim(),
        brickLength: Number(document.getElementById('set-brickLength').value),
        brickWidth: Number(document.getElementById('set-brickWidth').value),
        brickHeight: Number(document.getElementById('set-brickHeight').value),
        trolleySize: Number(document.getElementById('set-trolleySize').value),
        deliveryNote: document.getElementById('set-deliveryNote').value.trim(),
        facebook: document.getElementById('set-facebook').value.trim(),
        instagram: document.getElementById('set-instagram').value.trim(),
        youtube: document.getElementById('set-youtube').value.trim(),
        statsItems,
      };

      try {
        await apiJson('/api/admin/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        showToast('Settings saved.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Enquiries filter
    document.querySelectorAll('[data-enq-filter]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        enquiryFilter = btn.getAttribute('data-enq-filter') || 'all';
        document.querySelectorAll('[data-enq-filter]').forEach((b) => {
          b.className = b === btn ? 'btn btn--dark btn--sm' : 'btn btn--outline btn--sm';
        });
        await loadEnquiries();
      });
    });

    // Password change
    document.getElementById('password-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiJson('/api/admin/password', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currentPassword: document.getElementById('pw-current').value,
            newPassword: document.getElementById('pw-new').value,
          }),
        });
        document.getElementById('password-form').reset();
        showToast(res.message || 'Password updated.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    await Promise.all([loadRates(), loadProducts(), loadMedia(), loadSettings(), loadEnquiries()]);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initLoginPage();
    initDashboard();
  });
})();
