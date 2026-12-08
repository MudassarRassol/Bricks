(function () {
  const {
    getSettings,
    getRates,
    getProducts,
    getMedia,
    cloudinaryUrl,
    cloudinarySrcset,
    formatPkr,
    buildWhatsappHref,
    buildTelHref,
    getLocalized,
    setBusy,
    attachImgReveal,
    ensureSvgSprite,
    renderPhonePair,
    renderServiceCities,
    populateCitySelect,
    setBdiText,
    renderProductCard,
  } = window.BrickApi;

  let cachedSettings = null;
  let cachedRates = null;
  let cachedProducts = null;
  let cachedMedia = null;

  function setActiveNav() {
    const path = window.location.pathname.replace(/\.html$/, '') || '/';
    document.querySelectorAll('[data-nav-path]').forEach((a) => {
      const target = a.getAttribute('data-nav-path');
      const active = target === path || (target === '/' && path === '/index');
      a.classList.toggle('is-active', active);
    });
  }

  function initMobileDrawer() {
    const btn = document.getElementById('hamburger-btn');
    const drawer = document.getElementById('mobile-drawer');
    if (!btn || !drawer) return;
    btn.addEventListener('click', () => {
      const open = drawer.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  function initFloatingWhatsApp() {
    const trigger = document.getElementById('wa-float-trigger');
    const menu = document.getElementById('wa-float-menu');
    if (!trigger || !menu) return;

    trigger.addEventListener('click', () => {
      const open = menu.classList.toggle('is-open');
      trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      if (!menu.classList.contains('is-open')) return;
      if (!menu.contains(e.target) && !trigger.contains(e.target)) {
        menu.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function initRevealAnimations() {
    document.documentElement.classList.add('js-ready');
    const nodes = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    nodes.forEach((n) => obs.observe(n));
  }

  function injectJsonLd(settings) {
    const existing = document.getElementById('kiln-jsonld');
    if (existing) existing.remove();

    const data = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: settings.businessName || 'MaaShaaAllah Bricks Company',
      description: settings.tagline || 'Machine-made red bricks in Lahore, Punjab, Pakistan.',
      url: window.location.origin,
      telephone: [settings.phone1, settings.phone2].filter(Boolean),
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Lahore',
        addressRegion: 'Punjab',
        addressCountry: 'PK',
        streetAddress: settings.address || 'Lahore, Punjab, Pakistan',
      },
      hasMap: settings.mapLink || undefined,
    };

    if (Array.isArray(settings.serviceCities) && settings.serviceCities.length > 0) {
      data.areaServed = settings.serviceCities
        .filter((c) => c && c.name)
        .map((c) => ({
          '@type': 'City',
          name: c.name,
        }));
    }

    if (settings.openingHours) {
      data.openingHours = settings.openingHours;
    }
    if (settings.geoLat != null && settings.geoLng != null) {
      data.geo = {
        '@type': 'GeoCoordinates',
        latitude: settings.geoLat,
        longitude: settings.geoLng,
      };
    }

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'kiln-jsonld';
    script.textContent = JSON.stringify(data);
    document.head.appendChild(script);
  }

  let initialTitleTemplate = null;

  function applySettingsToChrome(s) {
    ensureSvgSprite();
    if (window.BrickAnim) {
      window.BrickAnim.applySetting(s.animationsEnabled, s);
    }

    const nameEn = s.businessName || 'MaaShaaAllah Bricks Company';
    const nameUr = s.businessName_ur || 'ماشاءاللہ برکس کمپنی';
    const name = getLocalized(s, 'businessName', 'businessName_ur') || nameEn;

    document.querySelectorAll('[data-business-name]').forEach((el) => {
      el.textContent = name;
    });
    document.querySelectorAll('[data-business-name-ur]').forEach((el) => {
      el.textContent = nameUr;
    });

    const titleEl = document.querySelector('title');
    if (titleEl) {
      if (initialTitleTemplate === null) {
        const attrTmpl = titleEl.getAttribute('data-title-template');
        initialTitleTemplate = attrTmpl || document.title;
      }
      if (initialTitleTemplate.includes('{name}')) {
        document.title = initialTitleTemplate.replace(/\{name\}/g, name);
      } else if (initialTitleTemplate.includes('[BUSINESS NAME]')) {
        document.title = initialTitleTemplate.replace(/\[BUSINESS NAME\]/g, name);
      } else {
        document.title = `${initialTitleTemplate} — ${name}`;
      }
    }

    const DEFAULT_LOGO_URL = '/assets/aistudio/logo_4486b9d7.png';
    const DEFAULT_LIGHT_LOGO_URL = '/assets/logo-light.png';
    const rawLogo = (s.logoUrl || '').trim();
    const resolvedLogo = (!rawLogo || rawLogo === '/assets/logo.svg') ? DEFAULT_LOGO_URL : rawLogo;

    document.querySelectorAll('[data-logo-img]').forEach((img) => {
      const brand = img.closest('.brand');
      const isLight = brand && brand.classList.contains('brand--light');
      const targetSrc = isLight && resolvedLogo === DEFAULT_LOGO_URL ? DEFAULT_LIGHT_LOGO_URL : resolvedLogo;

      img.onerror = () => {
        if (brand) brand.classList.add('is-logo-error');
      };
      img.onload = () => {
        if (brand) brand.classList.remove('is-logo-error');
      };

      img.alt = nameEn;
      if (img.getAttribute('src') !== targetSrc) {
        img.src = targetSrc;
      } else if (img.complete && img.naturalWidth === 0 && brand) {
        brand.classList.add('is-logo-error');
      }
    });

    document.querySelectorAll('[data-logo-mark]').forEach((mark) => {
      const brand = mark.closest('.brand');
      mark.alt = nameEn;
      mark.onerror = () => {
        if (brand) brand.classList.add('is-mark-error');
      };
    });

    const defaultWaMsg = 'Assalam o Alaikum, I would like to ask about today’s brick rate.';

    document.querySelectorAll('[data-phone-pair]').forEach((el) => {
      const slot = el.getAttribute('data-phone-pair');
      const isSecond = slot === '2';
      renderPhonePair(el, {
        phone: isSecond ? s.phone2 : s.phone1,
        whatsapp: isSecond ? s.whatsapp2 : s.whatsapp1,
        variant: el.getAttribute('data-variant') || '',
        waMessage: defaultWaMsg,
      });
    });

    document.querySelectorAll('[data-phone-1]').forEach((el) => {
      setBdiText(el, s.phone1);
      if (el.tagName === 'A') el.href = buildTelHref(s.phone1);
    });
    document.querySelectorAll('[data-phone-2]').forEach((el) => {
      setBdiText(el, s.phone2);
      if (el.tagName === 'A') el.href = buildTelHref(s.phone2);
    });

    document.querySelectorAll('[data-wa-1]').forEach((el) => {
      if (el.tagName === 'A') {
        el.href = buildWhatsappHref(s.whatsapp1, defaultWaMsg);
      }
      const numEl = el.querySelector('[data-wa-num]');
      if (numEl) setBdiText(numEl, s.phone1);
    });
    document.querySelectorAll('[data-wa-2]').forEach((el) => {
      if (el.tagName === 'A') {
        el.href = buildWhatsappHref(s.whatsapp2, defaultWaMsg);
      }
      const numEl = el.querySelector('[data-wa-num]');
      if (numEl) setBdiText(numEl, s.phone2);
    });

    document.querySelectorAll('[data-address]').forEach((el) => {
      el.textContent = s.address || 'Lahore, Punjab, Pakistan';
    });

    document.querySelectorAll('[data-map-link]').forEach((el) => {
      if (el.tagName === 'A') {
        el.href = s.mapLink || 'https://maps.app.goo.gl/rKDQ12jRdFebJdJ16';
      }
    });

    document.querySelectorAll('[data-tagline]').forEach((el) => {
      el.textContent = getLocalized(s, 'tagline', 'tagline_ur');
    });

    // Service cities chips and form/calculator city dropdowns
    const cities = Array.isArray(s.serviceCities) ? s.serviceCities : [];
    document.querySelectorAll('[data-cities-list]').forEach((el) => {
      renderServiceCities(el, cities);
    });
    document.querySelectorAll('[data-city-select]').forEach((sel) => {
      populateCitySelect(sel, cities);
    });

    const yearEl = document.getElementById('footer-year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    // Social links (only show if configured)
    const socialWrap = document.getElementById('footer-socials');
    if (socialWrap) {
      socialWrap.innerHTML = '';
      const socials = [
        { key: 'facebook', label: 'Facebook', short: 'FB' },
        { key: 'instagram', label: 'Instagram', short: 'IG' },
        { key: 'youtube', label: 'YouTube', short: 'YT' },
      ];
      socials.forEach((item) => {
        if (s[item.key]) {
          const a = document.createElement('a');
          a.className = 'social-btn';
          a.href = s[item.key];
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.setAttribute('aria-label', item.label);
          a.textContent = item.short;
          socialWrap.appendChild(a);
        }
      });
    }

    // Location map iframe or fallback card
    const mapBox = document.getElementById('location-map-box');
    if (mapBox) {
      mapBox.innerHTML = '';
      if (s.mapEmbedUrl) {
        const iframe = document.createElement('iframe');
        iframe.src = s.mapEmbedUrl;
        iframe.title = `${name} Map`;
        iframe.loading = 'lazy';
        iframe.referrerPolicy = 'no-referrer-when-downgrade';
        iframe.setAttribute('allowfullscreen', '');
        mapBox.appendChild(iframe);
      } else {
        const card = document.createElement('div');
        card.className = 'map-fallback';
        const p = document.createElement('p');
        p.className = 'lead-muted';
        p.textContent = s.address || 'Lahore, Punjab, Pakistan';
        const link = document.createElement('a');
        link.className = 'btn btn--primary';
        link.href = s.mapLink || 'https://maps.app.goo.gl/rKDQ12jRdFebJdJ16';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = window.BrickI18n.t('open_maps');
        card.appendChild(p);
        card.appendChild(link);
        mapBox.appendChild(card);
      }
      setBusy(mapBox, false);
    }

    injectJsonLd(s);
  }

  function buildResponsiveImg(item, sizes, fallbackAlt) {
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = getLocalized(item, 'caption', 'captionUr') || fallbackAlt || 'Brick kiln photo';
    if (item.width) img.width = item.width;
    if (item.height) img.height = item.height;
    const src800 = cloudinaryUrl(item.publicId, { w: 800 }) || item.url;
    img.src = src800;
    const srcset = cloudinarySrcset(item.publicId);
    if (srcset) {
      img.srcset = srcset;
      img.sizes = sizes || '(max-width: 768px) 100vw, 400px';
    }
    return img;
  }

  function renderHomeDynamic(settings, ratesData, productsData, mediaData) {
    // Hero texts
    const heroTitleEl = document.getElementById('home-hero-title');
    const heroSubEl = document.getElementById('home-hero-sub');
    if (heroTitleEl) heroTitleEl.textContent = getLocalized(settings, 'heroTitle', 'heroTitle_ur');
    if (heroSubEl) heroSubEl.textContent = getLocalized(settings, 'heroSubtitle', 'heroSubtitle_ur');

    // Hero slider
    const slider = document.getElementById('hero-slider');
    if (slider) {
      const heroCandidates = (mediaData.media || [])
        .filter((m) => m.resourceType === 'image' && (m.category === 'kiln' || m.category === 'trucks'))
        .slice(0, 4);

      if (heroCandidates.length > 0) {
        slider.innerHTML = '';
        const dots = document.createElement('div');
        dots.className = 'hero__slider-dots';
        let activeIdx = 0;

        const slides = heroCandidates.map((item, idx) => {
          const slide = document.createElement('div');
          slide.className = 'hero__slide' + (idx === 0 ? ' is-active' : '');
          const img = buildResponsiveImg(item, '(max-width: 860px) 100vw, 600px', 'Red bricks at Lahore kiln');
          if (idx === 0) img.loading = 'eager';
          slide.appendChild(img);
          attachImgReveal(slide, img);
          slider.appendChild(slide);

          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'hero__dot' + (idx === 0 ? ' is-active' : '');
          dot.setAttribute('aria-label', `Slide ${idx + 1}`);
          dot.addEventListener('click', () => goTo(idx));
          dots.appendChild(dot);
          return slide;
        });

        slider.appendChild(dots);

        function goTo(idx) {
          slides[activeIdx].classList.remove('is-active');
          dots.children[activeIdx].classList.remove('is-active');
          activeIdx = idx;
          slides[activeIdx].classList.add('is-active');
          dots.children[activeIdx].classList.add('is-active');
        }

        let paused = false;
        slider.addEventListener('mouseenter', () => { paused = true; });
        slider.addEventListener('mouseleave', () => { paused = false; });

        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && slides.length > 1) {
          setInterval(() => {
            if (!paused) goTo((activeIdx + 1) % slides.length);
          }, 4500);
        }
      } else {
        slider.innerHTML = '';
      }
      setBusy(slider, false);
    }

    // Stats band
    const statsGrid = document.getElementById('home-stats-grid');
    if (statsGrid) {
      statsGrid.innerHTML = '';
      const items = (settings.statsItems || []).slice(0, 4);
      items.forEach((st) => {
        const div = document.createElement('div');
        div.className = 'stat-item';
        const num = document.createElement('div');
        num.className = 'stat-item__num tabular';
        num.textContent = st.number || '';
        const lbl = document.createElement('div');
        lbl.className = 'stat-item__label';
        lbl.textContent = getLocalized(st, 'label', 'labelUr');
        div.appendChild(num);
        div.appendChild(lbl);
        statsGrid.appendChild(div);
      });
      setBusy(statsGrid, false);
      if (statsGrid.classList.contains('in') && window.BrickAnim) {
        window.BrickAnim.animateStats(statsGrid);
      }
    }

    // Two-grade split panels
    const rates = ratesData.rates || [];
    const awwal = rates.find((r) => r.grade === 'awwal');
    const doem = rates.find((r) => r.grade === 'doem');
    const pbAwwal = document.getElementById('split-awwal-brick');
    const ptAwwal = document.getElementById('split-awwal-trolley');
    if (awwal) {
      if (pbAwwal) {
        setBdiText(pbAwwal, `${formatPkr(awwal.minPrice)} – ${formatPkr(awwal.maxPrice)}`);
        if (window.BrickAnim) window.BrickAnim.triggerRateFlip(pbAwwal);
      }
      if (ptAwwal) {
        setBdiText(ptAwwal, `${formatPkr(awwal.minTrolleyPrice)} – ${formatPkr(awwal.maxTrolleyPrice)}`);
        if (window.BrickAnim) window.BrickAnim.triggerRateFlip(ptAwwal);
      }
    }
    setBusy(pbAwwal, false);
    setBusy(ptAwwal, false);

    const pbDoem = document.getElementById('split-doem-brick');
    const ptDoem = document.getElementById('split-doem-trolley');
    if (doem) {
      if (pbDoem) {
        setBdiText(pbDoem, `${formatPkr(doem.minPrice)} – ${formatPkr(doem.maxPrice)}`);
        if (window.BrickAnim) window.BrickAnim.triggerRateFlip(pbDoem);
      }
      if (ptDoem) {
        setBdiText(ptDoem, `${formatPkr(doem.minTrolleyPrice)} – ${formatPkr(doem.maxTrolleyPrice)}`);
        if (window.BrickAnim) window.BrickAnim.triggerRateFlip(ptDoem);
      }
    }
    setBusy(pbDoem, false);
    setBusy(ptDoem, false);

    // Product grid
    const prodGrid = document.getElementById('home-products-grid');
    if (prodGrid) {
      prodGrid.innerHTML = '';
      const list = productsData.products || [];
      prodGrid.setAttribute('data-count', String(Math.min(list.length, 4)));
      list.forEach((p, idx) => {
        prodGrid.appendChild(
          renderProductCard(p, {
            settings,
            rates,
            headingTag: 'h3',
            index: idx,
          })
        );
      });
      setBusy(prodGrid, false);
    }

    // Why choose us mosaic (6 photos from kiln/trucks/loading)
    const mosaic = document.getElementById('home-mosaic');
    if (mosaic) {
      const photos = (mediaData.media || [])
        .filter((m) => m.resourceType === 'image' && m.category !== 'size-check')
        .slice(0, 6);
      mosaic.innerHTML = '';
      photos.forEach((m, idx) => {
        const tile = document.createElement('div');
        tile.className = `mosaic-tile mosaic-tile--${idx + 1}`;
        tile.setAttribute('data-reveal', '');
        tile.style.setProperty('--i', String(idx));
        const img = buildResponsiveImg(m, '(max-width: 860px) 100vw, 400px', 'Brick kiln operations');
        tile.appendChild(img);
        attachImgReveal(tile, img);
        mosaic.appendChild(tile);
      });
      setBusy(mosaic, false);
    }

    // Size verified section
    const sizeTextEl = document.getElementById('home-size-dimensions');
    if (sizeTextEl) {
      sizeTextEl.textContent = `${settings.brickLength} × ${settings.brickWidth} × ${settings.brickHeight} in`;
      setBusy(sizeTextEl, false);
    }
    const sizeGrid = document.getElementById('home-size-grid');
    if (sizeGrid) {
      const sizePhotos = (mediaData.media || [])
        .filter((m) => m.category === 'size-check' && m.resourceType === 'image')
        .slice(0, 4);
      sizeGrid.innerHTML = '';
      sizePhotos.forEach((m, idx) => {
        const card = document.createElement('div');
        card.className = 'size-card';
        card.setAttribute('data-reveal', '');
        card.style.setProperty('--i', String(idx));
        const imgWrap = document.createElement('div');
        imgWrap.className = 'size-card__img';
        const img = buildResponsiveImg(m, '(max-width: 600px) 100vw, 300px', 'Brick ruler measurement');
        imgWrap.appendChild(img);
        attachImgReveal(imgWrap, img);
        const cap = document.createElement('div');
        cap.className = 'size-card__cap';
        cap.textContent = getLocalized(m, 'caption', 'captionUr');
        card.appendChild(imgWrap);
        card.appendChild(cap);
        sizeGrid.appendChild(card);
      });
      setBusy(sizeGrid, false);
    }

    // Gallery strip (3 image cards + 3 videos)
    const strip = document.getElementById('home-gallery-strip');
    if (strip) {
      const picks = [];
      ['kiln', 'trucks', 'loading'].forEach((cat) => {
        const found = (mediaData.media || []).find((m) => m.category === cat && m.resourceType === 'image');
        if (found) picks.push(found);
      });
      strip.innerHTML = '';
      picks.forEach((m, idx) => {
        const card = document.createElement('a');
        card.href = '/gallery';
        card.className = 'gallery-card';
        card.setAttribute('data-reveal', '');
        card.style.setProperty('--i', String(idx));
        const media = document.createElement('div');
        media.className = 'gallery-card__media';
        const img = buildResponsiveImg(m, '(max-width: 860px) 100vw, 400px', m.caption);
        media.appendChild(img);
        attachImgReveal(media, img);
        const body = document.createElement('div');
        body.className = 'gallery-card__body';
        const cat = document.createElement('div');
        cat.className = 'gallery-card__cat';
        cat.textContent = m.category;
        const title = document.createElement('div');
        title.style.fontWeight = '700';
        title.textContent = getLocalized(m, 'caption', 'captionUr');
        body.appendChild(cat);
        body.appendChild(title);
        card.appendChild(media);
        card.appendChild(body);
        strip.appendChild(card);
      });
      setBusy(strip, false);
    }

    const vidGrid = document.getElementById('home-videos-grid');
    if (vidGrid) {
      const vids = (mediaData.media || []).filter((m) => m.resourceType === 'video').slice(0, 3);
      vidGrid.innerHTML = '';
      vids.forEach((v, idx) => {
        const card = document.createElement('div');
        card.className = 'video-card';
        card.setAttribute('data-reveal', '');
        card.style.setProperty('--i', String(idx));
        const video = document.createElement('video');
        video.controls = true;
        video.muted = true;
        video.playsInline = true;
        video.preload = 'none';
        if (v.poster) video.poster = v.poster;
        const source = document.createElement('source');
        source.src = cloudinaryUrl(v.publicId, { resourceType: 'video' }) || v.url;
        source.type = 'video/mp4';
        video.appendChild(source);

        const cap = document.createElement('div');
        cap.className = 'video-card__cap';
        cap.textContent = getLocalized(v, 'caption', 'captionUr');
        card.appendChild(video);
        card.appendChild(cap);
        vidGrid.appendChild(card);
      });
      setBusy(vidGrid, false);
    }

    // Dark about strip
    const aboutTextEl = document.getElementById('home-about-text');
    if (aboutTextEl) {
      aboutTextEl.textContent = getLocalized(settings, 'aboutText', 'aboutText_ur');
    }

    if (window.BrickAnim) {
      window.BrickAnim.observeReveals(document);
    }
  }

  async function initShared() {
    setActiveNav();
    initMobileDrawer();
    initFloatingWhatsApp();
    initRevealAnimations();

    const langBtn = document.getElementById('lang-toggle');
    if (langBtn) {
      langBtn.addEventListener('click', () => window.BrickI18n.toggleLang());
    }
    const mobileLangBtn = document.getElementById('mobile-lang-toggle');
    if (mobileLangBtn) {
      mobileLangBtn.addEventListener('click', () => window.BrickI18n.toggleLang());
    }

    window.BrickI18n.applyTranslations();

    try {
      cachedSettings = await getSettings();
      applySettingsToChrome(cachedSettings);

      const isHome = Boolean(document.getElementById('home-hero-title'));
      if (isHome) {
        const [ratesData, productsData, mediaData] = await Promise.all([
          getRates(),
          getProducts(),
          getMedia('all'),
        ]);
        cachedRates = ratesData;
        cachedProducts = productsData;
        cachedMedia = mediaData;
        renderHomeDynamic(cachedSettings, cachedRates, cachedProducts, cachedMedia);
      }
      window.dispatchEvent(new Event('brick:ready'));
    } catch (err) {
      window.dispatchEvent(new Event('brick:ready'));
      console.error('Failed to load site data:', err.message);
      document.querySelectorAll('[aria-busy="true"]').forEach((el) => {
        setBusy(el, false);
      });
      const fallbackMap = {
        'split-awwal-brick': 'Call for rate',
        'split-awwal-trolley': 'Call for quote',
        'split-doem-brick': 'Call for rate',
        'split-doem-trolley': 'Call for quote',
        'home-size-dimensions': '9 × 4.5 × 3 in',
      };
      Object.entries(fallbackMap).forEach(([id, txt]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = txt;
      });
      const homeProdGrid = document.getElementById('home-products-grid');
      if (homeProdGrid && homeProdGrid.querySelector('.skeleton')) {
        homeProdGrid.innerHTML = '';
        const errP = document.createElement('p');
        errP.className = 'form-status form-status--err is-visible';
        errP.style.gridColumn = '1 / -1';
        errP.textContent = 'Could not load live kiln data. Please call or WhatsApp us directly.';
        homeProdGrid.appendChild(errP);
      }
      ['hero-slider', 'home-stats-grid', 'home-mosaic', 'home-size-grid', 'home-gallery-strip', 'home-videos-grid', 'location-map-box'].forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.querySelector('.skeleton')) el.innerHTML = '';
      });
    }

    window.addEventListener('brick:langchange', () => {
      if (cachedSettings) applySettingsToChrome(cachedSettings);
      if (cachedSettings && cachedRates && cachedProducts && cachedMedia) {
        renderHomeDynamic(cachedSettings, cachedRates, cachedProducts, cachedMedia);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', initShared);
})();
