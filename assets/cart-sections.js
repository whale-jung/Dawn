window.themeCart = window.themeCart || {};

window.themeCart.fetchCart = function fetchCart() {
  return fetch(`${routes.cart_url}.js`, {
    headers: { Accept: 'application/json' },
  }).then((response) => {
    if (!response.ok) throw new Error('cart');
    return response.json();
  });
};

window.themeCart.collectSectionIds = function collectSectionIds() {
  const ids = [];
  const items = document.getElementById('main-cart-items');
  const footer = document.getElementById('main-cart-footer');

  if (items?.dataset.id) ids.push(items.dataset.id);
  if (footer?.dataset.id) ids.push(footer.dataset.id);
  if (document.getElementById('cart-icon-bubble')) ids.push('cart-icon-bubble');
  if (document.getElementById('cart-notification-button')) ids.push('cart-notification-button');
  if (document.querySelector('cart-drawer')) ids.push('cart-drawer');

  return ids;
};

window.themeCart.fetchSections = function fetchSections() {
  const ids = window.themeCart.collectSectionIds();
  if (!ids.length) return Promise.resolve({});

  const params = new URLSearchParams();
  params.set('sections', ids.join(','));
  params.set('sections_url', window.location.pathname);

  return fetch(`${routes.cart_url}?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  }).then((response) => {
    if (!response.ok) throw new Error('sections');
    return response.json();
  });
};

function parseSection(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

function replaceInner(target, html, selector) {
  if (!target || !html) return;
  const source = parseSection(html).querySelector(selector);
  if (!source) return;
  target.innerHTML = source.innerHTML;
}

window.themeCart.applySections = function applySections(sections, cart) {
  if (!sections) return;

  const empty = !cart || cart.item_count === 0;
  const itemsRoot = document.getElementById('main-cart-items');
  const footer = document.getElementById('main-cart-footer');

  if (itemsRoot && sections[itemsRoot.dataset.id]) {
    replaceInner(itemsRoot.querySelector('.js-contents'), sections[itemsRoot.dataset.id], '.js-contents');
    document.querySelector('cart-items')?.classList.toggle('is-empty', empty);
  }

  if (footer && sections[footer.dataset.id]) {
    replaceInner(footer.querySelector('.js-contents'), sections[footer.dataset.id], '.js-contents');
    footer.classList.toggle('is-empty', empty);
  }

  const bubble = document.getElementById('cart-icon-bubble');
  if (bubble && sections['cart-icon-bubble']) {
    replaceInner(bubble, sections['cart-icon-bubble'], '.shopify-section');
  }

  const notificationButton = document.getElementById('cart-notification-button');
  if (notificationButton && sections['cart-notification-button']) {
    replaceInner(notificationButton, sections['cart-notification-button'], '.shopify-section');
  }

  if (sections['cart-drawer']) {
    applyDrawer(sections['cart-drawer'], empty);
  }
};

function applyDrawer(html, empty) {
  const drawer = document.querySelector('cart-drawer');
  if (!drawer) return;

  const parsed = parseSection(html);
  drawer.classList.toggle('is-empty', empty);

  if (empty) {
    const source = parsed.querySelector('.drawer__inner');
    const target = drawer.querySelector('.drawer__inner');
    if (source && target) target.innerHTML = source.innerHTML;
    const overlay = document.getElementById('CartDrawer-Overlay');
    if (overlay && overlay.dataset.bound !== 'true') {
      overlay.dataset.bound = 'true';
      overlay.addEventListener('click', () => drawer.close());
    }
    return;
  }

  ['cart-drawer-items', '.cart-drawer__footer'].forEach((selector) => {
    const source = parsed.querySelector(selector);
    const target = drawer.querySelector(selector);
    if (source && target) target.replaceWith(source);
  });
}
