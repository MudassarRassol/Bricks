(function () {
  const { getSettings, getMedia, cloudinaryUrl, cloudinarySrcset, getLocalized, setBusy, attachImgReveal } = window.BrickApi;

  let allMedia = [];
  let filteredImages = [];
  let activeCategory = 'all';
  let lightboxIndex = -1;
  let lastFocusedEl = null;
  let isGalleryLoaded = false;

  function openLightbox(idx) {
    const lb = document.getElementById('gallery-lightbox');
    const img = document.getElementById('lightbox-img');
    const cap = document.getElementById('lightbox-caption');
    if (!lb || !img || !cap || filteredImages.length === 0) return;

    lastFocusedEl = document.activeElement;
    lightboxIndex = (idx + filteredImages.length) % filteredImages.length;
    const item = filteredImages[lightboxIndex];

    img.src = cloudinaryUrl(item.publicId, { w: 1600 }) || item.url;
    img.alt = getLocalized(item, 'caption', 'captionUr') || 'Kiln photo';
    cap.textContent = `${getLocalized(item, 'caption', 'captionUr')} (${lightboxIndex + 1} / ${filteredImages.length})`;

    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    const closeBtn = document.getElementById('lightbox-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    const lb = document.getElementById('gallery-lightbox');
    if (!lb) return;
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }

  function renderGallery() {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;

    const list = activeCategory === 'all'
      ? allMedia
      : allMedia.filter((m) => m.category === activeCategory);

    filteredImages = list.filter((m) => m.resourceType === 'image');
    grid.innerHTML = '';
    setBusy(grid, false);

    if (list.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'lead-muted';
      empty.textContent = 'No photos or videos in this category yet.';
      grid.appendChild(empty);
      return;
    }

    list.forEach((m) => {
      const card = document.createElement('article');
      card.className = 'masonry-item';

      if (m.resourceType === 'video') {
        const video = document.createElement('video');
        video.controls = true;
        video.muted = true;
        video.playsInline = true;
        video.preload = 'none';
        if (m.poster) video.poster = m.poster;
        const source = document.createElement('source');
        source.src = cloudinaryUrl(m.publicId, { resourceType: 'video' }) || m.url;
        source.type = 'video/mp4';
        video.appendChild(source);
        card.appendChild(video);
      } else {
        const imgIndex = filteredImages.indexOf(m);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('aria-label', `Open photo: ${getLocalized(m, 'caption', 'captionUr') || m.category}`);
        btn.addEventListener('click', () => openLightbox(imgIndex));

        const img = document.createElement('img');
        img.loading = 'lazy';
        img.decoding = 'async';
        img.alt = getLocalized(m, 'caption', 'captionUr') || 'Brick kiln photo';
        if (m.width) img.width = m.width;
        if (m.height) img.height = m.height;
        img.src = cloudinaryUrl(m.publicId, { w: 800 }) || m.url;
        const srcset = cloudinarySrcset(m.publicId);
        if (srcset) {
          img.srcset = srcset;
          img.sizes = '(max-width: 600px) 100vw, 400px';
        }
        btn.appendChild(img);
        attachImgReveal(btn, img);
        card.appendChild(btn);
      }

      const meta = document.createElement('div');
      meta.className = 'masonry-item__meta';
      const strong = document.createElement('strong');
      strong.style.textTransform = 'uppercase';
      strong.style.fontSize = '0.75rem';
      strong.style.color = 'var(--brick)';
      strong.textContent = m.category;
      const cap = document.createElement('div');
      cap.textContent = getLocalized(m, 'caption', 'captionUr');
      meta.appendChild(strong);
      meta.appendChild(cap);
      card.appendChild(meta);

      grid.appendChild(card);
    });
  }

  async function init() {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;

    document.querySelectorAll('[data-gallery-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-gallery-filter') || 'all';
        document.querySelectorAll('[data-gallery-filter]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        if (isGalleryLoaded) renderGallery();
      });
    });

    const prevBtn = document.getElementById('lightbox-prev');
    const nextBtn = document.getElementById('lightbox-next');
    const closeBtn = document.getElementById('lightbox-close');
    const lb = document.getElementById('gallery-lightbox');

    if (prevBtn) prevBtn.addEventListener('click', () => openLightbox(lightboxIndex - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => openLightbox(lightboxIndex + 1));
    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (lb) {
      lb.addEventListener('click', (e) => {
        if (e.target === lb) closeLightbox();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (!lb || !lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') openLightbox(lightboxIndex - 1);
      if (e.key === 'ArrowRight') openLightbox(lightboxIndex + 1);
    });

    try {
      await getSettings();
      const data = await getMedia('all');
      allMedia = data.media || [];
      isGalleryLoaded = true;
      renderGallery();
    } catch (err) {
      setBusy(grid, false);
      grid.innerHTML = '';
      const p = document.createElement('p');
      p.className = 'form-status form-status--err is-visible';
      p.textContent = err.message || 'Could not load gallery media.';
      grid.appendChild(p);
    }

    window.addEventListener('brick:langchange', () => {
      if (isGalleryLoaded) renderGallery();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
