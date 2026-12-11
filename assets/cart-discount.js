if (!customElements.get('cart-discount')) {
  customElements.define(
    'cart-discount',
    class CartDiscount extends HTMLElement {
      connectedCallback() {
        if (this.dataset.bound === 'true') return;
        this.dataset.bound = 'true';

        this.form = this.querySelector('[data-cart-discount-form]');
        this.input = this.querySelector('input[name="discount"]');
        this.errorEl = this.querySelector('[data-cart-discount-error]');
        this.applied = this.querySelector('[data-cart-discount-applied]');
        this.codeEl = this.querySelector('[data-cart-discount-code]');
        this.submitButton = this.querySelector('[type="submit"]');
        this.removeButton = this.querySelector('[data-cart-discount-remove]');

        this.form.addEventListener('submit', (event) => {
          event.preventDefault();
          this.apply();
        });
        this.removeButton.addEventListener('click', () => this.clear());
        this.refresh();
      }

      refresh() {
        if (window.cartDiscountState) {
          this.renderState(window.cartDiscountState);
          this.classList.add('is-ready');
          return;
        }

        window.themeCart
          .fetchCart()
          .then((cart) => {
            window.cartDiscountState = cart;
            this.renderState(cart);
          })
          .catch(() => {
            this.renderState(null);
          })
          .finally(() => {
            this.classList.add('is-ready');
          });
      }

      applicableCodes(cart) {
        return (cart?.discount_codes || []).filter((discount) => discount.applicable);
      }

      renderState(cart) {
        const codes = this.applicableCodes(cart);
        if (codes.length) {
          this.form.hidden = true;
          this.applied.hidden = false;
          this.codeEl.textContent = codes.map((discount) => discount.code).join(', ');
          this.clearError();
          return;
        }

        this.form.hidden = false;
        this.applied.hidden = true;
      }

      showError(message) {
        this.errorEl.hidden = false;
        this.errorEl.textContent = message;
        this.input.setAttribute('aria-invalid', 'true');
        this.input.setAttribute('aria-describedby', this.errorEl.id);
      }

      clearError() {
        this.errorEl.hidden = true;
        this.errorEl.textContent = '';
        this.input.removeAttribute('aria-invalid');
        this.input.removeAttribute('aria-describedby');
      }

      setLoading(isLoading) {
        this.classList.toggle('is-loading', isLoading);
        this.submitButton.disabled = isLoading;
        this.removeButton.disabled = isLoading;
        this.input.disabled = isLoading;
      }

      postDiscount(discount) {
        const sections = window.themeCart.collectSectionIds();
        const body = { discount };
        if (sections.length) {
          body.sections = sections.join(',');
          body.sections_url = window.location.pathname;
        }

        return fetch(routes.cart_update_url, {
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
            throw new Error(payload.description || payload.message || 'discount');
          }
          return payload;
        });
      }

      paint(cart) {
        window.cartDiscountState = cart;

        const apply = (sections) => {
          if (sections) window.themeCart.applySections(sections, cart);
          document.querySelectorAll('cart-discount').forEach((element) => {
            if (element.isConnected && typeof element.renderState === 'function') element.renderState(cart);
            element.classList.add('is-ready');
          });
        };

        if (cart.sections && Object.keys(cart.sections).length) {
          apply(cart.sections);
          return Promise.resolve();
        }

        return window.themeCart
          .fetchSections()
          .then(apply)
          .catch((error) => {
            console.error(error);
            apply(null);
          });
      }

      apply() {
        const code = this.input.value.trim();
        if (!code) {
          this.showError(window.cartDiscountStrings.empty);
          return;
        }

        const previous = this.applicableCodes(window.cartDiscountState)
          .map((discount) => discount.code)
          .join(',');

        this.clearError();
        this.setLoading(true);

        this.postDiscount(code)
          .then((cart) => {
            const entered = (cart.discount_codes || []).find(
              (discount) => discount.code.toLowerCase() === code.toLowerCase()
            );
            if (entered?.applicable) return this.paint(cart);

            return this.postDiscount(previous).then((restored) => {
              return this.paint(restored).then(() => {
                document.querySelectorAll('cart-discount').forEach((element) => {
                  element.showError(window.cartDiscountStrings.invalid);
                  const input = element.querySelector('input[name="discount"]');
                  if (input && !element.applicableCodes(restored).length) input.value = code;
                });
              });
            });
          })
          .catch(() => {
            this.showError(window.cartDiscountStrings.error);
          })
          .finally(() => {
            this.setLoading(false);
          });
      }

      clear() {
        this.setLoading(true);
        this.clearError();
        this.postDiscount('')
          .then((cart) => {
            return this.paint(cart).then(() => {
              document.querySelectorAll('cart-discount input[name="discount"]').forEach((input) => {
                input.value = '';
              });
            });
          })
          .catch(() => {
            this.showError(window.cartDiscountStrings.error);
          })
          .finally(() => {
            this.setLoading(false);
          });
      }
    }
  );
}
