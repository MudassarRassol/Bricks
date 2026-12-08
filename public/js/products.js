(function () {
  const {
    getSettings,
    getRates,
    getProducts,
    setBusy,
    renderProductCard,
  } = window.BrickApi;

  let settingsCache = null;
  let ratesCache = [];
  let productsCache = [];
  let activeFilter = 'all';

  function renderProducts() {
    const grid = document.getElementById('products-page-grid');
    const filterWrap = document.getElementById('products-filter-wrap');
    if (!grid) return;

    if (filterWrap) {
      filterWrap.style.display = productsCache.length > 4 ? 'block' : 'none';
    }

    const filtered = activeFilter === 'all'
      ? productsCache
      : productsCache.filter((p) => p.grade === activeFilter);

    grid.innerHTML = '';
    grid.setAttribute('data-count', String(Math.min(filtered.length, 4)));

    if (filtered.length === 0) {
      setBusy(grid, false);
      const empty = document.createElement('p');
      empty.className = 'lead-muted';
      empty.style.gridColumn = '1 / -1';
      empty.style.textAlign = 'center';
      empty.textContent = 'No products found for this filter.';
      grid.appendChild(empty);
      return;
    }

    filtered.forEach((p, idx) => {
      grid.appendChild(
        renderProductCard(p, {
          settings: settingsCache || {},
          rates: ratesCache,
          headingTag: 'h2',
          index: idx,
        })
      );
    });

    setBusy(grid, false);
    if (window.BrickAnim) {
      window.BrickAnim.observeReveals(grid);
    }
  }

  async function init() {
    const grid = document.getElementById('products-page-grid');
    if (!grid) return;

    let isLoaded = false;

    document.querySelectorAll('[data-product-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-product-filter') || 'all';
        document.querySelectorAll('[data-product-filter]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        if (isLoaded) renderProducts();
      });
    });

    try {
      const [s, rData, pData] = await Promise.all([getSettings(), getRates(), getProducts()]);
      settingsCache = s;
      ratesCache = rData.rates || [];
      productsCache = pData.products || [];
      isLoaded = true;
      renderProducts();
    } catch (err) {
      setBusy(grid, false);
      grid.innerHTML = '';
      const errP = document.createElement('p');
      errP.className = 'form-status form-status--err is-visible';
      errP.style.gridColumn = '1 / -1';
      errP.textContent = err.message || 'Could not load products.';
      grid.appendChild(errP);
    }

    window.addEventListener('brick:langchange', () => {
      if (isLoaded) renderProducts();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
