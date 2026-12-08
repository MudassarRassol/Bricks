(function () {
  var root = document.documentElement;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isLite = function () {
    return reduced || root.classList.contains('no-anim') || root.classList.contains('lite-anim');
  };

  // Pause looping animations when tab is hidden
  document.addEventListener('visibilitychange', function () {
    root.classList.toggle('tab-hidden', document.hidden);
  });

  // 1. Preloader (cached brand name + hard 1.8s timeout + once per session)
  function initPreloader() {
    var el = document.getElementById('brick-preloader');
    if (!el) return;
    if (root.classList.contains('skip-preloader') || root.classList.contains('no-anim')) {
      el.remove();
      return;
    }

    var nameEl = el.querySelector('.preloader__name');
    if (nameEl) {
      try {
        var isUr = root.lang === 'ur';
        var cached = localStorage.getItem(isUr ? 'brick_kiln_name_ur' : 'brick_kiln_name') || '';
        if (cached) {
          nameEl.textContent = cached;
        } else if (isUr) {
          nameEl.textContent = 'ماشاءاللہ برکس کمپنی';
        }
      } catch (e) { /* ignore */ }
    }

    var closed = false;
    function dismiss() {
      if (closed) return;
      closed = true;
      try { sessionStorage.setItem('brick_kiln_preloader_seen', '1'); } catch (e) { /* ignore */ }
      el.setAttribute('aria-hidden', 'true');
      el.classList.add('is-done');
      setTimeout(function () { if (el.parentNode) el.remove(); }, 300);
    }

    var minShow = reduced ? 160 : 950;
    var start = Date.now();
    function scheduleDismiss() {
      var wait = Math.max(0, minShow - (Date.now() - start));
      setTimeout(dismiss, wait);
    }

    window.addEventListener('brick:ready', scheduleDismiss, { once: true });
    window.addEventListener('load', scheduleDismiss, { once: true });
    setTimeout(dismiss, 1650); // Hard max < 1.8s on first visit
  }

  // 2. Scroll progress bar (single passive scroll listener + rAF)
  function initScrollProgress() {
    var bar = document.getElementById('scroll-progress');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'scroll-progress';
      bar.className = 'scroll-progress';
      bar.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(bar, document.body.firstChild);
    }
    var ticking = false;
    function update() {
      ticking = false;
      if (root.classList.contains('no-anim')) return;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
    }
    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  // 3. Eyebrow 3-brick mini stack icon + running-bond 3-brick heading ornament
  function enhanceEyebrows() {
    document.querySelectorAll('.section-head .eyebrow, .location-card .eyebrow, .why-grid .eyebrow').forEach(function (el) {
      if (el.querySelector('.eyebrow-bricks')) return;
      var stack = document.createElement('span');
      stack.className = 'eyebrow-bricks';
      stack.setAttribute('aria-hidden', 'true');
      for (var n = 0; n < 3; n++) stack.appendChild(document.createElement('i'));
      el.insertBefore(stack, el.firstChild);
    });

    document.querySelectorAll('.section-head h2, .why-grid h2, .location-card h2').forEach(function (h) {
      if (h.nextElementSibling && h.nextElementSibling.classList.contains('heading-bricks')) return;
      var bar = document.createElement('span');
      bar.className = 'heading-bricks';
      bar.setAttribute('aria-hidden', 'true');
      for (var k = 0; k < 3; k++) bar.appendChild(document.createElement('i'));
      h.insertAdjacentElement('afterend', bar);
    });
  }

  // 4. Stats band count-up (runs once on reveal)
  function animateStatValue(el) {
    if (isLite() || el.dataset.counted === '1') return;
    var raw = (el.textContent || '').trim();
    var match = raw.match(/^([\d,]+)(.*)$/);
    if (!match) return;
    var target = Number(match[1].replace(/,/g, ''));
    if (!Number.isFinite(target) || target <= 0) return;
    el.dataset.counted = '1';
    var suffix = match[2] || '';
    var start = performance.now();
    var dur = 1100;
    function step(now) {
      var t = Math.min(1, (now - start) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      var val = Math.round(target * eased);
      el.textContent = val.toLocaleString('en-US') + suffix;
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = raw;
    }
    requestAnimationFrame(step);
  }

  // 5. One shared IntersectionObserver for all [data-reveal]
  var observer = null;
  function getObserver() {
    if (observer) return observer;
    if (!('IntersectionObserver' in window) || reduced || root.classList.contains('no-anim')) {
      return null;
    }
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var target = entry.target;
        target.classList.add('in');
        if (target.id === 'home-stats-grid' || target.classList.contains('stats-grid')) {
          target.querySelectorAll('.stat-item__num').forEach(animateStatValue);
        }
        observer.unobserve(target);
      });
    }, { threshold: 0.1 });
    return observer;
  }

  function observeReveals(scope) {
    var nodes = (scope || document).querySelectorAll('[data-reveal]:not(.in)');
    var obs = getObserver();
    nodes.forEach(function (el) {
      if (!obs) el.classList.add('in');
      else obs.observe(el);
    });
  }

  // 6. Rate price flip helper
  function triggerRateFlip(el) {
    if (!el || isLite()) return;
    el.classList.remove('rate-flip');
    void el.offsetWidth;
    el.classList.add('rate-flip');
  }

  // 7. Apply Admin animationsEnabled setting
  function applySetting(enabled, settings) {
    var on = enabled !== false;
    try {
      localStorage.setItem('brick_kiln_anim', on ? '1' : '0');
      if (settings && settings.businessName) localStorage.setItem('brick_kiln_name', settings.businessName);
      if (settings && settings.businessName_ur) localStorage.setItem('brick_kiln_name_ur', settings.businessName_ur);
    } catch (e) { /* ignore */ }
    root.classList.toggle('no-anim', !on);
    if (!on) {
      document.querySelectorAll('[data-reveal]').forEach(function (el) { el.classList.add('in'); });
      var pre = document.getElementById('brick-preloader');
      if (pre) pre.remove();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initPreloader();
    initScrollProgress();
    enhanceEyebrows();
    observeReveals(document);
  });
  window.addEventListener('brick:ready', enhanceEyebrows);
  window.addEventListener('brick:langchange', enhanceEyebrows);

  window.BrickAnim = {
    observeReveals: observeReveals,
    triggerRateFlip: triggerRateFlip,
    animateStats: function (container) {
      if (container) container.querySelectorAll('.stat-item__num').forEach(animateStatValue);
    },
    applySetting: applySetting,
  };
})();
