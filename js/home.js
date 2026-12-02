/* Home page: today's hours, popular items, category tiles, menu stats */

(async function initHome() {
  const today = todayHours();
  const todayEl = document.getElementById('todayHours');
  if (todayEl && today) todayEl.textContent = `Open today · ${today.time}`;

  const grid = document.getElementById('featuredGrid');
  const tiles = document.getElementById('categoryTiles');
  grid.innerHTML = skeletonCards(4);

  try {
    const menu = await loadMenu();

    const featured = menu.products.filter((p) => p.featured).slice(0, 8);
    grid.innerHTML = featured.length
      ? featured.map((p) => productCardHTML(p, { categoryName: menu.categoryName[p.category], showPopular: false })).join('')
      : noticeHTML({ title: 'No highlights yet', message: 'Browse the full menu to see everything we serve.' });

    tiles.innerHTML = menu.categories.map((c) => {
      const items = menu.products.filter((p) => p.category === c.slug);
      if (!items.length) return '';
      const cover = items.find((p) => p.featured) || items[0];
      return `
        <a class="cat-tile" href="products.html?cat=${encodeURIComponent(c.slug)}">
          <span class="thumb"><img src="${imgSrc(cover.image)}" alt="" class="${fitClass(cover.image)}" loading="lazy" width="96" height="96"></span>
          <strong>${esc(c.name)}</strong>
          <span>${items.length} item${items.length > 1 ? 's' : ''}</span>
        </a>`;
    }).join('');

    const drinks = menu.products.filter((p) => DRINK_CATEGORIES.includes(p.category)).length;
    const statDrinks = document.getElementById('statDrinks');
    const statFood = document.getElementById('statFood');
    if (statDrinks) statDrinks.textContent = drinks;
    if (statFood) statFood.textContent = menu.products.length - drinks;
  } catch (err) {
    grid.innerHTML = noticeHTML({ title: 'Menu unavailable', message: err.message, error: true, action: RETRY_BUTTON });
    tiles.closest('section').hidden = true;
  }
})();
