(function () {
  const {
    getSettings,
    getRates,
    getMedia,
    cloudinaryUrl,
    cloudinarySrcset,
    formatPkr,
    formatKarachiTime,
    buildWhatsappHref,
    getLocalized,
    setBusy,
    attachImgReveal,
    setBdiText,
  } = window.BrickApi;

  let settingsCache = null;
  let ratesCache = [];
  let trolleySize = 12000;

  function renderRatesTable(data) {
    const tbody = document.getElementById('rates-table-body');
    const updatedEl = document.getElementById('rates-last-updated');
    const trolleyHeading = document.getElementById('rates-trolley-heading');
    const deliveryBox = document.getElementById('rates-delivery-note');

    if (updatedEl) {
      updatedEl.textContent = `Last updated: ${formatKarachiTime(data.updatedAt)}`;
      setBusy(updatedEl, false);
    }
    if (trolleyHeading) {
      trolleyHeading.textContent = `Per Trolley (${Number(data.trolleySize || 12000).toLocaleString('en-US')} bricks)`;
    }
    if (deliveryBox && settingsCache) {
      if (settingsCache.deliveryNote) {
        deliveryBox.style.display = 'block';
        deliveryBox.textContent = settingsCache.deliveryNote;
      } else {
        deliveryBox.style.display = 'none';
      }
    }

    if (!tbody) return;
    tbody.innerHTML = '';

    (data.rates || []).forEach((r) => {
      const tr = document.createElement('tr');

      const tdGrade = document.createElement('td');
      tdGrade.style.fontWeight = '700';
      tdGrade.textContent = r.label;

      const tdBrick = document.createElement('td');
      tdBrick.className = 'tabular';
      tdBrick.style.fontWeight = '700';
      setBdiText(tdBrick, `${formatPkr(r.minPrice)} – ${formatPkr(r.maxPrice)}`);

      const tdTrolley = document.createElement('td');
      tdTrolley.className = 'tabular';
      tdTrolley.style.fontWeight = '700';
      tdTrolley.style.color = 'var(--brick)';
      setBdiText(tdTrolley, `${formatPkr(r.minTrolleyPrice)} – ${formatPkr(r.maxTrolleyPrice)}`);

      tr.appendChild(tdGrade);
      tr.appendChild(tdBrick);
      tr.appendChild(tdTrolley);
      tbody.appendChild(tr);
      if (window.BrickAnim) {
        window.BrickAnim.triggerRateFlip(tdBrick);
        window.BrickAnim.triggerRateFlip(tdTrolley);
      }
    });
    setBusy(tbody, false);
  }

  function updateCalculator() {
    const modeEl = document.getElementById('calc-mode');
    const amountEl = document.getElementById('calc-amount');
    const gradeEl = document.getElementById('calc-grade');
    const totalEl = document.getElementById('calc-total-range');
    const bricksSummaryEl = document.getElementById('calc-bricks-summary');
    const trolleysEl = document.getElementById('calc-trolleys-needed');
    const waBtn = document.getElementById('calc-wa-btn');

    if (!modeEl || !amountEl || !gradeEl || !totalEl || !trolleysEl) return;

    const mode = modeEl.value === 'trolleys' ? 'trolleys' : 'bricks';
    const raw = Number(amountEl.value);
    const grade = gradeEl.value === 'doem' ? 'doem' : 'awwal';
    const rate = ratesCache.find((r) => r.grade === grade) || ratesCache[0];

    if (!rate || !Number.isFinite(raw) || raw <= 0) {
      totalEl.textContent = 'Enter a valid quantity above';
      if (bricksSummaryEl) bricksSummaryEl.textContent = '';
      trolleysEl.textContent = '—';
      return;
    }

    const bricksCount = mode === 'trolleys' ? Math.round(raw * trolleySize) : Math.round(raw);
    const exactTrolleys = bricksCount / trolleySize;
    const roundedTrolleys = Math.ceil(exactTrolleys);
    const minTotal = Math.round(bricksCount * rate.minPrice);
    const maxTotal = Math.round(bricksCount * rate.maxPrice);

    setBdiText(totalEl, `${formatPkr(minTotal)} – ${formatPkr(maxTotal)}`);
    if (window.BrickAnim) window.BrickAnim.triggerRateFlip(totalEl);
    if (bricksSummaryEl) {
      bricksSummaryEl.textContent = `${bricksCount.toLocaleString('en-US')} ${rate.label} bricks (${formatPkr(rate.minPrice)}–${formatPkr(rate.maxPrice)} / brick)`;
    }
    trolleysEl.textContent = `${roundedTrolleys} ${roundedTrolleys === 1 ? 'trolley' : 'trolleys'} (${exactTrolleys.toFixed(2)} exact, rounded up at ${trolleySize.toLocaleString('en-US')} bricks/trolley)`;

    const cityEl = document.getElementById('calc-city');
    const selectedCity = cityEl ? String(cityEl.value || '').trim() : '';

    if (waBtn && settingsCache) {
      const lines = [
        'Assalam o Alaikum, I calculated a quote on your website:',
        `Grade: ${rate.label}`,
        `Quantity: ${bricksCount.toLocaleString('en-US')} bricks (${roundedTrolleys} trolley rounded up)`,
        selectedCity ? `Delivery City: ${selectedCity}` : '',
        `Estimated Range: ${formatPkr(minTotal)} - ${formatPkr(maxTotal)}`,
        "Please confirm today's rate and loading availability.",
      ].filter(Boolean);
      waBtn.href = buildWhatsappHref(settingsCache.whatsapp1, lines.join('\n'));
    }
    setBusy(document.getElementById('calc-result-box'), false);
  }

  function renderSizeVerifySection(settings, mediaData) {
    const dimEl = document.getElementById('rates-size-dimensions');
    const grid = document.getElementById('rates-size-grid');
    if (dimEl) {
      dimEl.textContent = `${settings.brickLength} × ${settings.brickWidth} × ${settings.brickHeight} in`;
      setBusy(dimEl, false);
    }
    if (!grid) return;
    const items = (mediaData.media || []).filter((m) => m.category === 'size-check' && m.resourceType === 'image').slice(0, 4);
    grid.innerHTML = '';
    items.forEach((m, idx) => {
      const card = document.createElement('div');
      card.className = 'size-card';
      card.setAttribute('data-reveal', '');
      card.style.setProperty('--i', String(idx));
      const imgWrap = document.createElement('div');
      imgWrap.className = 'size-card__img';
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.alt = getLocalized(m, 'caption', 'captionUr') || 'Brick size check';
      if (m.width) img.width = m.width;
      if (m.height) img.height = m.height;
      img.src = cloudinaryUrl(m.publicId, { w: 800 }) || m.url;
      const srcset = cloudinarySrcset(m.publicId);
      if (srcset) {
        img.srcset = srcset;
        img.sizes = '(max-width: 600px) 100vw, 300px';
      }
      imgWrap.appendChild(img);
      attachImgReveal(imgWrap, img);
      const cap = document.createElement('div');
      cap.className = 'size-card__cap';
      cap.textContent = getLocalized(m, 'caption', 'captionUr');
      card.appendChild(imgWrap);
      card.appendChild(cap);
      grid.appendChild(card);
    });
    setBusy(grid, false);
    if (window.BrickAnim) window.BrickAnim.observeReveals(grid);
  }

  async function init() {
    if (!document.getElementById('rates-table-body')) return;

    const modeEl = document.getElementById('calc-mode');
    const amountEl = document.getElementById('calc-amount');
    const gradeEl = document.getElementById('calc-grade');

    if (modeEl) {
      modeEl.addEventListener('change', () => {
        if (amountEl) {
          amountEl.value = modeEl.value === 'trolleys' ? '1' : String(trolleySize);
        }
        updateCalculator();
      });
    }
    if (amountEl) amountEl.addEventListener('input', updateCalculator);
    if (gradeEl) gradeEl.addEventListener('change', updateCalculator);
    const cityEl = document.getElementById('calc-city');
    if (cityEl) cityEl.addEventListener('change', updateCalculator);

    try {
      const [settings, ratesData, mediaData] = await Promise.all([
        getSettings(),
        getRates(),
        getMedia('size-check'),
      ]);
      settingsCache = settings;
      ratesCache = ratesData.rates || [];
      trolleySize = Number(ratesData.trolleySize) || 12000;

      renderRatesTable(ratesData);
      updateCalculator();
      renderSizeVerifySection(settings, mediaData);
      window.dispatchEvent(new Event('brick:ready'));
    } catch (err) {
      window.dispatchEvent(new Event('brick:ready'));
      const tbody = document.getElementById('rates-table-body');
      if (tbody) {
        setBusy(tbody, false);
        tbody.innerHTML = '';
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 3;
        td.textContent = err.message || 'Could not load rates.';
        tr.appendChild(td);
        tbody.appendChild(tr);
      }
      const updatedEl = document.getElementById('rates-last-updated');
      if (updatedEl) {
        updatedEl.textContent = 'Rate timestamp unavailable';
        setBusy(updatedEl, false);
      }
      const calcBox = document.getElementById('calc-result-box');
      if (calcBox) setBusy(calcBox, false);
      const totalEl = document.getElementById('calc-total-range');
      if (totalEl) totalEl.textContent = '—';
      const summaryEl = document.getElementById('calc-bricks-summary');
      if (summaryEl) summaryEl.textContent = '';
      const trolleysEl = document.getElementById('calc-trolleys-needed');
      if (trolleysEl) trolleysEl.textContent = '—';
      const dimEl = document.getElementById('rates-size-dimensions');
      if (dimEl) {
        dimEl.textContent = '9 × 4.5 × 3 in';
        setBusy(dimEl, false);
      }
      const sizeGrid = document.getElementById('rates-size-grid');
      if (sizeGrid) {
        sizeGrid.innerHTML = '';
        setBusy(sizeGrid, false);
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
