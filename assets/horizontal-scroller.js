if (!customElements.get('horizontal-scroller')) {
  customElements.define(
    'horizontal-scroller',
    class HorizontalScroller extends HTMLElement {
      connectedCallback() {
        if (this.bound) return;

        this.viewport = this.querySelector('[data-viewport]');
        this.prevButton = this.querySelector('[data-prev]');
        this.nextButton = this.querySelector('[data-next]');
        if (!this.viewport || !this.prevButton || !this.nextButton) return;

        this.onScroll = this.updateButtons.bind(this);
        this.onPrev = () => this.scrollByPage(-1);
        this.onNext = () => this.scrollByPage(1);

        this.viewport.addEventListener('scroll', this.onScroll, { passive: true });
        this.prevButton.addEventListener('click', this.onPrev);
        this.nextButton.addEventListener('click', this.onNext);

        if (typeof ResizeObserver === 'function') {
          this.resizeObserver = new ResizeObserver(this.onScroll);
          this.resizeObserver.observe(this.viewport);
          if (this.viewport.firstElementChild) this.resizeObserver.observe(this.viewport.firstElementChild);
        } else {
          this.usesWindowResize = true;
          window.addEventListener('resize', this.onScroll);
        }

        this.bound = true;
        this.updateButtons();
      }

      disconnectedCallback() {
        if (!this.bound) return;

        this.viewport.removeEventListener('scroll', this.onScroll);
        this.prevButton.removeEventListener('click', this.onPrev);
        this.nextButton.removeEventListener('click', this.onNext);

        if (this.resizeObserver) this.resizeObserver.disconnect();
        if (this.usesWindowResize) window.removeEventListener('resize', this.onScroll);

        this.bound = false;
      }

      prefersReducedMotion() {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      }

      scrollByPage(direction) {
        this.viewport.scrollBy({
          left: direction * this.viewport.clientWidth,
          behavior: this.prefersReducedMotion() ? 'auto' : 'smooth',
        });
      }

      updateButtons() {
        const maxScroll = this.viewport.scrollWidth - this.viewport.clientWidth;
        this.prevButton.hidden = this.viewport.scrollLeft <= 1;
        this.nextButton.hidden = this.viewport.scrollLeft >= maxScroll - 1;
      }
    }
  );
}
