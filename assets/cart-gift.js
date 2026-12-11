(function () {
  const config = window.cartGiftConfig || {};
  const variantId = parseInt(String(config.variantId || '').trim(), 10);
  if (!config.enabled || !Number.isFinite(variantId) || variantId <= 0) return;

  let chain = Promise.resolve();
  let blocked = false;
  let checkoutReady = false;

  function enqueue(task) {
    const run = chain.then(task, task);
    chain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  function isCartPayload(data) {
    return Boolean(data && Array.isArray(data.items) && typeof data.item_count === 'number');
  }

  function isGiftItem(item) {
    return Number(item?.variant_id || item?.id) === variantId;
  }

  function postJson(url, body) {
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(body),
    }).then(async (response) => {
      const payload = await response.json().catch(() => ({}));
      const rejected = !response.ok || (payload.status && payload.description && !Array.isArray(payload.items));
      if (rejected) {
        const error = new Error(payload.description || payload.message || 'gift');
        error.permanent = Number(payload.status) === 422;
        throw error;
      }
      return payload;
    });
  }

  function changeLine(line, quantity) {
    return postJson(routes.cart_change_url, { line, quantity });
  }

  function addGift() {
    return postJson(routes.cart_add_url, {
      items: [{ id: variantId, quantity: 1, properties: { _gift: 'true' } }],
    });
  }

  async function removeGiftLines(cart) {
    let current = cart;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const giftLines = current.items.reduce((lines, item, index) => {
        if (isGiftItem(item)) lines.push(index + 1);
        return lines;
      }, []);
      const hasMerchandise = current.items.some((item) => !isGiftItem(item));
      if (hasMerchandise || giftLines.length === 0) return current;

      const line = giftLines[giftLines.length - 1];
      try {
        const changed = await changeLine(line, 0);
        current = isCartPayload(changed) ? changed : await window.themeCart.fetchCart();
      } catch (error) {
        await postJson(routes.cart_update_url, { updates: { [variantId]: 0 } });
        return window.themeCart.fetchCart();
      }
    }

    return current;
  }

  async function ensureGift(cart) {
    let current = cart;
    const gifts = () => current.items.filter(isGiftItem);
    const hasMerchandise = () => current.items.some((item) => !isGiftItem(item));

    if (!hasMerchandise()) {
      if (gifts().length === 0) return null;
      return removeGiftLines(current);
    }

    if (gifts().length === 1 && gifts()[0].quantity === 1) return null;

    current = await window.themeCart.fetchCart();
    if (!hasMerchandise()) {
      if (gifts().length === 0) return null;
      return removeGiftLines(current);
    }

    if (gifts().length === 0) {
      if (blocked) return null;
      try {
        await addGift();
      } catch (error) {
        if (error?.permanent) blocked = true;
        throw error;
      }
    } else {
      const giftLines = current.items.reduce((lines, item, index) => {
        if (isGiftItem(item)) lines.push(index + 1);
        return lines;
      }, []);
      await changeLine(giftLines[0], 1);
      for (const line of giftLines.slice(1).reverse()) {
        await changeLine(line, 0);
      }
    }

    return window.themeCart.fetchCart();
  }

  async function sync(options) {
    try {
      const cart = await window.themeCart.fetchCart();
      const updated = await ensureGift(cart);
      if (!updated) return { changed: false };

      let sections = {};
      try {
        sections = await window.themeCart.fetchSections();
      } catch (error) {
        console.error(error);
      }

      if (options?.event?.cartData) {
        options.event.cartData.sections = Object.assign({}, options.event.cartData.sections, sections);
        options.event.cartData.item_count = updated.item_count;
        options.event.cartData.items = updated.items;
      }
      if (options?.apply !== false) window.themeCart.applySections(sections, updated);
      return { changed: true, cart: updated, sections };
    } catch (error) {
      console.error(error);
      return { changed: false };
    }
  }

  window.themeCart.syncGiftCart = function syncGiftCart(options) {
    return enqueue(() => sync(options || { apply: true }));
  };

  subscribe(PUB_SUB_EVENTS.cartUpdate, (event) => {
    if (event?.source === 'cart-gift' || event?.source === 'cart-items') return Promise.resolve();
    return window.themeCart.syncGiftCart({ apply: true, event });
  });

  document.addEventListener('DOMContentLoaded', () => {
    window.themeCart.syncGiftCart({ apply: true });
  });

  document.addEventListener(
    'submit',
    (event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      const submitter = event.submitter;
      if (!submitter || submitter.name !== 'checkout') return;
      if (checkoutReady) {
        checkoutReady = false;
        return;
      }

      const formId = form.id;
      event.preventDefault();
      enqueue(() => sync()).then(() => {
        checkoutReady = true;
        const liveForm = (formId && document.getElementById(formId)) || form;
        if (!liveForm.isConnected) return;
        const safeId = /^[A-Za-z][\w-]*$/.test(formId) ? formId : '';
        const liveButton =
          (safeId && document.querySelector(`[name="checkout"][form="${safeId}"]`)) ||
          liveForm.querySelector('[name="checkout"]') ||
          (submitter?.isConnected ? submitter : null);
        if (typeof liveForm.requestSubmit === 'function') {
          if (liveButton) liveForm.requestSubmit(liveButton);
          else liveForm.requestSubmit();
        } else {
          liveForm.submit();
        }
      });
    },
    true
  );
})();
