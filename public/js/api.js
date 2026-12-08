(function () {
  let cachedCloudName = '';

  function setCloudName(name) {
    if (name) cachedCloudName = String(name).trim();
  }

  function cloudinaryUrl(publicId, opts = {}) {
    if (!publicId) return '';
    const raw = String(publicId).trim();
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return raw;
    }
    const cloud = opts.cloudName || cachedCloudName;
    if (!cloud) return '';

    const resourceType = opts.resourceType === 'video' ? 'video' : 'image';
    if (resourceType === 'video') {
      return `https://res.cloudinary.com/${cloud}/video/upload/f_auto,q_auto/${raw}`;
    }
    const width = Number(opts.w) || 800;
    const parts = [];
    if (opts.crop) parts.push(`c_${opts.crop}`);
    if (opts.gravity) parts.push(`g_${opts.gravity}`);
    parts.push('f_auto', 'q_auto', `w_${width}`);
    return `https://res.cloudinary.com/${cloud}/image/upload/${parts.join(',')}/${raw}`;
  }

  function cloudinarySrcset(publicId, opts = {}) {
    if (!publicId || !cachedCloudName) return '';
    const widths = Array.isArray(opts.widths) ? opts.widths : [400, 800, 1600];
    return widths
      .map((w) => `${cloudinaryUrl(publicId, { ...opts, w })} ${w}w`)
      .join(', ');
  }

  function formatPkr(amount) {
    const num = Math.round(Number(amount) || 0);
    return 'Rs ' + num.toLocaleString('en-US');
  }

  function formatKarachiTime(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('en-PK', {
      timeZone: 'Asia/Karachi',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d) + ' PKT';
  }

  function buildWhatsappHref(waNumber, text) {
    const clean = String(waNumber || '').replace(/\D/g, '');
    const msg = encodeURIComponent(text || 'Assalam o Alaikum, I would like to ask about today’s brick rate.');
    return `https://wa.me/${clean}?text=${msg}`;
  }

  function buildTelHref(phone) {
    const clean = String(phone || '').replace(/[^+\d]/g, '');
    return `tel:${clean}`;
  }

  async function fetchJson(url, options) {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  let settingsPromise = null;
  function getSettings() {
    if (!settingsPromise) {
      settingsPromise = fetchJson('/api/settings').then((s) => {
        setCloudName(s.cloudName);
        return s;
      });
    }
    return settingsPromise;
  }

  function getRates() {
    return fetchJson('/api/rates');
  }

  function getProducts() {
    return fetchJson('/api/products');
  }

  function getMedia(category) {
    const q = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
    return fetchJson(`/api/media${q}`);
  }

  function getLocalized(obj, enKey, urKey) {
    const lang = window.BrickI18n ? window.BrickI18n.getLang() : 'en';
    if (lang === 'ur' && obj && obj[urKey]) {
      return obj[urKey];
    }
    return (obj && obj[enKey]) || '';
  }

  function setBusy(el, isBusy) {
    if (!el) return;
    el.setAttribute('aria-busy', isBusy ? 'true' : 'false');
  }

  function attachImgReveal(container, img) {
    if (!container || !img) return img;
    if (img.complete && img.naturalWidth > 0) {
      container.classList.remove('is-img-loading');
      return img;
    }
    container.classList.add('is-img-loading');
    const done = () => {
      container.classList.remove('is-img-loading');
    };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
    return img;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function ensureSvgSprite() {
    if (document.getElementById('brick-svg-sprite')) return;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('id', 'brick-svg-sprite');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.classList.add('svg-sprite-hidden');

    const phoneSym = document.createElementNS(SVG_NS, 'symbol');
    phoneSym.setAttribute('id', 'icon-phone');
    phoneSym.setAttribute('viewBox', '0 0 24 24');
    phoneSym.setAttribute('fill', 'none');
    phoneSym.setAttribute('stroke', 'currentColor');
    phoneSym.setAttribute('stroke-width', '2');
    phoneSym.setAttribute('stroke-linecap', 'round');
    phoneSym.setAttribute('stroke-linejoin', 'round');
    const phonePath = document.createElementNS(SVG_NS, 'path');
    phonePath.setAttribute(
      'd',
      'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z'
    );
    phoneSym.appendChild(phonePath);

    const waSym = document.createElementNS(SVG_NS, 'symbol');
    waSym.setAttribute('id', 'icon-whatsapp');
    waSym.setAttribute('viewBox', '0 0 24 24');
    waSym.setAttribute('fill', 'currentColor');
    const waPath = document.createElementNS(SVG_NS, 'path');
    waPath.setAttribute(
      'd',
      'M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.47 0 .1 5.37.1 11.96c0 2.11.55 4.17 1.6 5.99L0 24l6.22-1.63a11.9 11.9 0 0 0 5.84 1.49h.01c6.59 0 11.96-5.37 11.96-11.96 0-3.19-1.24-6.2-3.51-8.42zM12.07 21.84h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.69.97.99-3.6-.24-.37a9.84 9.84 0 0 1-1.52-5.29c0-5.45 4.43-9.88 9.88-9.88 2.64 0 5.12 1.03 6.98 2.9a9.8 9.8 0 0 1 2.89 6.99c0 5.45-4.44 9.87-9.88 9.87zm5.42-7.39c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35z'
    );
    waSym.appendChild(waPath);

    const pileSym = document.createElementNS(SVG_NS, 'symbol');
    pileSym.setAttribute('id', 'icon-brick-pile');
    pileSym.setAttribute('viewBox', '0 0 24 18');
    pileSym.setAttribute('fill', 'currentColor');
    [
      [1, 12, 10, 5],
      [13, 12, 10, 5],
      [4, 6, 7.5, 4.8],
      [12.5, 6, 7.5, 4.8],
      [7.5, 0.5, 9, 4.5],
    ].forEach(([x, y, w, h]) => {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', String(x));
      r.setAttribute('y', String(y));
      r.setAttribute('width', String(w));
      r.setAttribute('height', String(h));
      r.setAttribute('rx', '1');
      pileSym.appendChild(r);
    });

    svg.appendChild(phoneSym);
    svg.appendChild(waSym);
    svg.appendChild(pileSym);
    document.body.insertBefore(svg, document.body.firstChild);
  }

  function createSvgUse(symbolId, className) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', className || 'phone-pair__icon');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#${symbolId}`);
    svg.appendChild(use);
    return svg;
  }

  function renderPhonePair(container, opts = {}) {
    if (!container) return;
    ensureSvgSprite();

    const phone = String(opts.phone || '').trim();
    const whatsapp = String(opts.whatsapp || phone).trim();
    const variant = opts.variant || container.getAttribute('data-variant') || '';
    const waMessage =
      opts.waMessage ||
      'Assalam o Alaikum, I would like to ask about today’s brick rate.';

    container.classList.add('phone-pair');
    if (variant) container.classList.add(`phone-pair--${variant}`);
    container.innerHTML = '';

    const telLink = document.createElement('a');
    telLink.className = 'phone-pair__tel';
    telLink.href = buildTelHref(phone);
    telLink.appendChild(createSvgUse('icon-phone', 'phone-pair__icon phone-pair__icon--phone'));
    const bdi = document.createElement('bdi');
    bdi.className = 'ltr-num tabular';
    bdi.textContent = phone;
    telLink.appendChild(bdi);

    const waLink = document.createElement('a');
    waLink.className = 'phone-pair__wa';
    waLink.href = buildWhatsappHref(whatsapp, waMessage);
    waLink.target = '_blank';
    waLink.rel = 'noopener noreferrer';
    waLink.setAttribute('aria-label', `WhatsApp ${phone}`);
    waLink.setAttribute('title', `WhatsApp ${phone}`);
    waLink.appendChild(createSvgUse('icon-whatsapp', 'phone-pair__icon phone-pair__icon--wa'));

    container.appendChild(telLink);
    container.appendChild(waLink);
  }

  function renderServiceCities(container, cities, opts = {}) {
    if (!container) return;
    const list = Array.isArray(cities) ? cities : [];
    const compact = Boolean(opts.compact || container.getAttribute('data-cities-compact') === 'true');
    const lang = window.BrickI18n ? window.BrickI18n.getLang() : 'en';

    container.innerHTML = '';
    list.forEach((city, idx) => {
      if (!city || !city.name) return;
      const chip = document.createElement('span');
      chip.className = compact ? 'city-chip city-chip--compact' : 'city-chip';
      chip.style.setProperty('--i', String(idx));
      chip.textContent = lang === 'ur' && city.nameUr ? city.nameUr : city.name;
      container.appendChild(chip);
    });
    setBusy(container, false);
  }

  function populateCitySelect(selectEl, cities) {
    if (!selectEl) return;
    const prev = selectEl.value;
    const list = Array.isArray(cities) ? cities : [];
    const lang = window.BrickI18n ? window.BrickI18n.getLang() : 'en';
    const placeholderText = window.BrickI18n ? window.BrickI18n.t('form_city_placeholder') : 'Select city';
    const otherText = window.BrickI18n ? window.BrickI18n.t('other_city') : 'Other City';

    selectEl.innerHTML = '';
    const emptyOpt = document.createElement('option');
    emptyOpt.value = '';
    emptyOpt.textContent = placeholderText;
    selectEl.appendChild(emptyOpt);

    list.forEach((city) => {
      if (!city || !city.name) return;
      const opt = document.createElement('option');
      opt.value = city.name;
      opt.textContent = lang === 'ur' && city.nameUr ? city.nameUr : city.name;
      selectEl.appendChild(opt);
    });

    const otherOpt = document.createElement('option');
    otherOpt.value = 'Other';
    otherOpt.textContent = otherText;
    selectEl.appendChild(otherOpt);

    if (prev && Array.from(selectEl.options).some((o) => o.value === prev)) {
      selectEl.value = prev;
    }
  }

  function setBdiText(el, text) {
    if (!el) return;
    el.innerHTML = '';
    const bdi = document.createElement('bdi');
    bdi.className = 'ltr-num tabular';
    bdi.textContent = text;
    el.appendChild(bdi);
  }

  function renderProductCard(product, opts = {}) {
    ensureSvgSprite();
    const t = window.BrickI18n ? window.BrickI18n.t : (k) => k;
    const settings = opts.settings || {};
    const rates = Array.isArray(opts.rates) ? opts.rates : [];
    const headingTag = opts.headingTag === 'h2' ? 'h2' : 'h3';
    const index = Number.isFinite(opts.index) ? opts.index : 0;

    const trolleySize = Number(settings.trolleySize) || Number(product.trolleySize) || 12000;
    const brickL = Number(settings.brickLength) || 9;
    const brickW = Number(settings.brickWidth) || 4.5;
    const brickH = Number(settings.brickHeight) || 3;
    const sizeLabel = `${brickL} × ${brickW} × ${brickH} in`;

    const gradeKey = String(product.grade || 'other').toLowerCase();
    const matchedRate = rates.find((r) => r && r.grade === gradeKey);
    const minPrice = matchedRate && Number.isFinite(Number(matchedRate.minPrice))
      ? Number(matchedRate.minPrice)
      : Number(product.minPrice) || 0;
    const maxPrice = matchedRate && Number.isFinite(Number(matchedRate.maxPrice))
      ? Number(matchedRate.maxPrice)
      : Number(product.maxPrice) || minPrice;
    const minTrolley = Math.round(minPrice * trolleySize);
    const maxTrolley = Math.round(maxPrice * trolleySize);

    const displayName = getLocalized(product, 'name', 'nameUr') || product.name || 'Red Brick';
    const displayDesc = getLocalized(product, 'description', 'descriptionUr') || product.description || '';

    const gradeVariant = gradeKey === 'awwal' || gradeKey === 'doem' ? gradeKey : 'other';
    const stampMainText =
      gradeKey === 'awwal'
        ? t('stamp_awwal')
        : gradeKey === 'doem'
          ? t('stamp_doem')
          : t('stamp_other');
    const badgeText =
      gradeKey === 'awwal'
        ? t('grade_first_class')
        : gradeKey === 'doem'
          ? t('grade_second_class')
          : t('grade_standard');

    const card = document.createElement('article');
    card.className = `product-card product-card--${gradeVariant}`;
    card.setAttribute('data-reveal', 'brick-card');
    card.style.setProperty('--i', String(index));

    // 14px repeating mini-brick top course strip
    const topCourse = document.createElement('div');
    topCourse.className = 'product-card__course';
    topCourse.setAttribute('aria-hidden', 'true');
    card.appendChild(topCourse);

    // Media frame: brick-red border + mortar-cream inner mat + 4:3 cover image
    const frame = document.createElement('div');
    frame.className = 'product-card__frame';

    const mediaBox = document.createElement('div');
    mediaBox.className = 'product-card__media';

    const firstImg = Array.isArray(product.images) ? product.images[0] : null;
    if (firstImg && (firstImg.publicId || firstImg.url)) {
      const img = document.createElement('img');
      img.className = 'product-card__img';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 800;
      img.height = 600;
      img.alt = `${displayName} — ${badgeText}`;
      const transformOpts = { crop: 'fill', gravity: 'auto', w: 800 };
      img.src = firstImg.publicId
        ? cloudinaryUrl(firstImg.publicId, transformOpts) || firstImg.url
        : firstImg.url;
      if (firstImg.publicId) {
        const srcset = cloudinarySrcset(firstImg.publicId, {
          crop: 'fill',
          gravity: 'auto',
          widths: [400, 800, 1200],
        });
        if (srcset) {
          img.srcset = srcset;
          img.sizes = '(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 420px';
        }
      }
      mediaBox.appendChild(img);
      attachImgReveal(mediaBox, img);
    }

    // Embossed rectangular kiln-stamp badge (double-line border, slight rotation)
    const stamp = document.createElement('div');
    stamp.className = `product-card__stamp product-card__stamp--${gradeVariant}`;
    const stampMain = document.createElement('span');
    stampMain.className = 'product-card__stamp-main';
    stampMain.textContent = stampMainText;
    const stampSub = document.createElement('span');
    stampSub.className = 'product-card__stamp-sub';
    stampSub.textContent = badgeText;
    stamp.appendChild(stampMain);
    stamp.appendChild(stampSub);
    mediaBox.appendChild(stamp);

    frame.appendChild(mediaBox);
    card.appendChild(frame);

    // Body
    const body = document.createElement('div');
    body.className = 'product-card__body';

    const title = document.createElement(headingTag);
    title.className = 'product-card__title';
    title.textContent = displayName;
    body.appendChild(title);

    if (displayDesc) {
      const desc = document.createElement('p');
      desc.className = 'product-card__desc';
      desc.textContent = displayDesc;
      body.appendChild(desc);
    }

    // Spec chips shaped like tiny bricks
    const specs = document.createElement('ul');
    specs.className = 'product-card__specs';
    specs.setAttribute('aria-label', 'Specifications');

    [t('spec_machine_made'), t('spec_uniform_size')].forEach((label) => {
      const li = document.createElement('li');
      li.className = 'product-card__spec';
      li.textContent = label;
      specs.appendChild(li);
    });

    const sizeLi = document.createElement('li');
    sizeLi.className = 'product-card__spec product-card__spec--size';
    const sizeBdi = document.createElement('bdi');
    sizeBdi.className = 'ltr-num tabular';
    sizeBdi.textContent = sizeLabel;
    sizeLi.appendChild(sizeBdi);
    specs.appendChild(sizeLi);
    body.appendChild(specs);

    // Pricing section: brick-shaped terracotta price plate + stacked-brick trolley line
    const pricing = document.createElement('div');
    pricing.className = 'product-card__pricing';

    const plate = document.createElement('div');
    plate.className = 'product-card__plate';
    const plateVal = document.createElement('span');
    plateVal.className = 'product-card__price';
    const brickBdi = document.createElement('bdi');
    brickBdi.className = 'ltr-num tabular';
    brickBdi.textContent = `${formatPkr(minPrice)} – ${formatPkr(maxPrice)}`;
    plateVal.appendChild(brickBdi);

    const plateUnit = document.createElement('span');
    plateUnit.className = 'product-card__price-unit';
    plateUnit.textContent = t('unit_per_brick');

    plate.appendChild(plateVal);
    plate.appendChild(plateUnit);

    const trolleyRow = document.createElement('div');
    trolleyRow.className = 'product-card__trolley-row';
    trolleyRow.appendChild(createSvgUse('icon-brick-pile', 'product-card__pile-icon'));

    const trolleyText = document.createElement('div');
    trolleyText.className = 'product-card__trolley-text';

    const trolleyVal = document.createElement('span');
    trolleyVal.className = 'product-card__trolley-price';
    const trolleyBdi = document.createElement('bdi');
    trolleyBdi.className = 'ltr-num tabular';
    trolleyBdi.textContent = `${formatPkr(minTrolley)} – ${formatPkr(maxTrolley)}`;
    trolleyVal.appendChild(trolleyBdi);

    const trolleyUnit = document.createElement('span');
    trolleyUnit.className = 'product-card__trolley-unit';
    const countText = trolleySize.toLocaleString('en-US');
    trolleyUnit.appendChild(document.createTextNode(` ${t('unit_per_trolley')} (`));
    const countBdi = document.createElement('bdi');
    countBdi.className = 'ltr-num tabular';
    countBdi.textContent = countText;
    trolleyUnit.appendChild(countBdi);
    trolleyUnit.appendChild(document.createTextNode(` ${t('bricks_word')})`));

    trolleyText.appendChild(trolleyVal);
    trolleyText.appendChild(trolleyUnit);
    trolleyRow.appendChild(trolleyText);

    pricing.appendChild(plate);
    pricing.appendChild(trolleyRow);
    body.appendChild(pricing);

    // Actions: pressed 3D brick buttons (deep green WhatsApp + square Call tel:, min 48px)
    const actions = document.createElement('div');
    actions.className = 'product-card__actions';

    const waBtn = document.createElement('a');
    waBtn.className = 'product-card__wa-btn brick-btn brick-btn--wa';
    waBtn.href = buildWhatsappHref(
      settings.whatsapp1 || '923407083883',
      `Assalam o Alaikum, I would like to order ${product.name || displayName}. Quantity: ___`
    );
    waBtn.target = '_blank';
    waBtn.rel = 'noopener noreferrer';
    waBtn.appendChild(createSvgUse('icon-whatsapp', 'product-card__btn-icon'));
    const waLabel = document.createElement('span');
    waLabel.className = 'product-card__wa-label';
    waLabel.textContent = t('order_wa');
    waBtn.appendChild(waLabel);

    const phone = settings.phone1 || '0340-7083883';
    const callBtn = document.createElement('a');
    callBtn.className = 'product-card__call-btn brick-btn brick-btn--call';
    callBtn.href = buildTelHref(phone);
    callBtn.setAttribute('aria-label', `${t('call_about')} ${displayName} (${phone})`);
    callBtn.setAttribute('title', `${t('call_now')} — ${phone}`);
    callBtn.appendChild(createSvgUse('icon-phone', 'product-card__btn-icon'));

    actions.appendChild(waBtn);
    actions.appendChild(callBtn);
    body.appendChild(actions);

    card.appendChild(body);
    return card;
  }

  window.BrickApi = {
    setCloudName,
    cloudinaryUrl,
    cloudinarySrcset,
    formatPkr,
    formatKarachiTime,
    buildWhatsappHref,
    buildTelHref,
    fetchJson,
    getSettings,
    getRates,
    getProducts,
    getMedia,
    getLocalized,
    setBusy,
    attachImgReveal,
    ensureSvgSprite,
    renderPhonePair,
    renderServiceCities,
    populateCitySelect,
    setBdiText,
    renderProductCard,
  };
})();
