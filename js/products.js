/* Menu page: category chips, search, product grid */

(async function initMenu() {
  const chipsEl = document.getElementById('chips');
  const menuEl = document.getElementById('menu');
  const searchEl = document.getElementById('search');
  const toolbar = document.querySelector('.menu-toolbar');

  const state = { cat: 'all', q: '' };
  let menu;

  menuEl.innerHTML = `<div class="product-grid" style="margin-top:48px">${skeletonCards(8)}</div>`;

  try {
    menu = await loadMenu();
  } catch (err) {
    menuEl.innerHTML = `<div class="product-grid" style="margin-top:48px">${noticeHTML({ title: 'Menu unavailable', message: err.message, error: true, action: RETRY_BUTTON })}</div>`;
    return;
  }

  const countIn = (slug) => menu.products.filter((p) => p.category === slug).length;
  const params = new URLSearchParams(location.search);
  if (menu.categoryName[params.get('cat')]) state.cat = params.get('cat');

  function renderChips() {
    const chips = [{ slug: 'all', name: 'All', n: menu.products.length }]
      .concat(menu.categories.map((c) => ({ ...c, n: countIn(c.slug) })).filter((c) => c.n > 0));
    chipsEl.innerHTML = chips.map((c) => `
      <button type="button" class="chip" data-cat="${esc(c.slug)}" aria-pressed="${c.slug === state.cat}">
        ${esc(c.name)}<span class="n">${c.n}</span>
      </button>`).join('');
    const active = chipsEl.querySelector('[aria-pressed="true"]');
    if (active) {
      // Centre the active chip horizontally without scrolling the page.
      const a = active.getBoundingClientRect();
      const c = chipsEl.getBoundingClientRect();
      chipsEl.scrollLeft += a.left - c.left - (c.width - a.width) / 2;
    }
  }

  function matches(p) {
    if (state.cat !== 'all' && p.category !== state.cat) return false;
    if (!state.q) return true;
    const haystack = `${p.name} ${p.description} ${menu.categoryName[p.category]}`.toLowerCase();
    return state.q.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
  }

  function sectionHTML(slug, items) {
    return `
      <section class="menu-section" aria-labelledby="h-${esc(slug)}">
        <div class="menu-section-head">
          <h2 id="h-${esc(slug)}">${esc(menu.categoryName[slug])}</h2>
          <span>${items.length} item${items.length > 1 ? 's' : ''}</span>
        </div>
        <div class="product-grid">${items.map((p) => productCardHTML(p)).join('')}</div>
      </section>`;
  }

  function renderMenu() {
    const items = menu.products.filter(matches);

    if (!items.length) {
      menuEl.innerHTML = `<div class="product-grid" style="margin-top:48px">${noticeHTML({
        title: 'Nothing found',
        message: state.q ? `We couldn't find anything matching “${state.q}”.` : 'No items in this category yet.',
        action: '<button type="button" class="btn btn-dark btn-sm" id="clearSearch">Show all items</button>',
      })}</div>`;
      return;
    }

    if (state.q) {
      // Search results: one flat grid, labelled with their category.
      menuEl.innerHTML = `
        <p class="result-count" role="status">${items.length} result${items.length > 1 ? 's' : ''} for “${esc(state.q)}”</p>
        <div class="product-grid" style="margin-top:16px">
          ${items.map((p) => productCardHTML(p, { categoryName: menu.categoryName[p.category] })).join('')}
        </div>`;
      return;
    }

    const slugs = state.cat === 'all' ? menu.categories.map((c) => c.slug) : [state.cat];
    menuEl.innerHTML = slugs
      .map((slug) => [slug, items.filter((p) => p.category === slug)])
      .filter(([, list]) => list.length)
      .map(([slug, list]) => sectionHTML(slug, list))
      .join('');
  }

  function syncUrl() {
    const url = new URL(location.href);
    if (state.cat === 'all') url.searchParams.delete('cat');
    else url.searchParams.set('cat', state.cat);
    history.replaceState(null, '', url);
  }

  function scrollToMenuTop() {
    const top = toolbar.getBoundingClientRect().top + window.scrollY - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 72);
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
  }

  chipsEl.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    state.cat = chip.dataset.cat;
    renderChips();
    renderMenu();
    syncUrl();
    scrollToMenuTop();
  });

  let timer;
  searchEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = searchEl.value.trim();
      renderMenu();
    }, 150);
  });

  menuEl.addEventListener('click', (e) => {
    if (!e.target.closest('#clearSearch')) return;
    state.q = '';
    state.cat = 'all';
    searchEl.value = '';
    renderChips();
    renderMenu();
    syncUrl();
    searchEl.focus();
  });

  renderChips();
  renderMenu();
})();
