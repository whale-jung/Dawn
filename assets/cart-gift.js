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
      if (!response.ok || payload.status) {
        const error = new Error(payload.description || payload.message || 'gift');
        error.permanent = true;
        throw error;
      }
      return payload;
    });
  }

  function changeLine(lineKey, quantity) {
    return postJson(routes.cart_change_url, { id: lineKey, quantity });
  }

  function addGift() {
    return postJson(routes.cart_add_url, {
      items: [{ id: variantId, quantity: 1, properties: { _gift: 'true' } }],
    });
  }

  async function ensureGift(cart) {
    if (blocked) return null;

    const gifts = cart.items.filter((item) => Number(item.variant_id) === variantId);
    const merchandise = cart.items.filter((item) => Number(item.variant_id) !== variantId);

    if (merchandise.length === 0) {
      if (gifts.length === 0) return null;
      for (const gift of gifts) {
        await changeLine(gift.key, 0);
      }
      return window.themeCart.fetchCart();
    }

    if (gifts.length === 1 && gifts[0].quantity === 1) return null;

    if (gifts.length === 0) {
      await addGift();
    } else {
      await changeLine(gifts[0].key, 1);
      for (const extra of gifts.slice(1)) {
        await changeLine(extra.key, 0);
      }
    }

    return window.themeCart.fetchCart();
  }

  async function sync(event) {
    if (blocked) return;

    try {
      const cart = isCartPayload(event?.cartData) ? event.cartData : await window.themeCart.fetchCart();
      const updated = await ensureGift(cart);
      if (!updated) return;

      let sections = {};
      try {
        sections = await window.themeCart.fetchSections();
      } catch (error) {
        console.error(error);
      }

      if (event?.cartData) {
        event.cartData.sections = Object.assign({}, event.cartData.sections, sections);
      }
      window.themeCart.applySections(sections, updated);
    } catch (error) {
      if (error?.permanent) blocked = true;
      console.error(error);
    }
  }

  subscribe(PUB_SUB_EVENTS.cartUpdate, (event) => {
    if (event?.source === 'cart-gift') return Promise.resolve();
    return enqueue(() => sync(event));
  });

  document.addEventListener('DOMContentLoaded', () => {
    enqueue(() => sync());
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
