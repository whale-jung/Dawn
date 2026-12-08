if (!customElements.get('activity-countdown')) {
  customElements.define(
    'activity-countdown',
    class ActivityCountdown extends HTMLElement {
      connectedCallback() {
        if (this.bound) return;

        this.end = Number(this.dataset.end);
        this.values = {
          days: this.querySelector('[data-unit="days"] [data-value]'),
          hours: this.querySelector('[data-unit="hours"] [data-value]'),
          minutes: this.querySelector('[data-unit="minutes"] [data-value]'),
          seconds: this.querySelector('[data-unit="seconds"] [data-value]'),
        };
        this.summary = this.querySelector('[data-remaining-text]');

        if (!Number.isFinite(this.end) || Object.values(this.values).some((node) => !node)) return;

        this.onVisible = () => {
          if (document.visibilityState === 'visible') this.tick();
        };
        document.addEventListener('visibilitychange', this.onVisible);

        this.bound = true;
        if (!this.tick()) this.timer = window.setInterval(() => this.tick(), 1000);
      }

      disconnectedCallback() {
        window.clearInterval(this.timer);
        this.timer = null;
        if (this.onVisible) document.removeEventListener('visibilitychange', this.onVisible);
        this.bound = false;
      }

      tick() {
        const remainingMs = Math.max(0, this.end - Date.now());
        const totalSeconds = Math.floor(remainingMs / 1000);
        const days = Math.floor(totalSeconds / 86400);
        const hours = Math.floor((totalSeconds % 86400) / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const ended = remainingMs === 0;

        this.values.days.textContent = String(days).padStart(2, '0');
        this.values.hours.textContent = String(hours).padStart(2, '0');
        this.values.minutes.textContent = String(minutes).padStart(2, '0');
        this.values.seconds.textContent = String(seconds).padStart(2, '0');

        if (ended) {
          this.dataset.ended = 'true';
          window.clearInterval(this.timer);
          this.timer = null;
        }

        this.writeSummary(ended);
        return ended;
      }

      writeSummary(ended) {
        if (!this.summary) return;

        if (ended) {
          this.summary.textContent = this.dataset.endedText || '';
          return;
        }

        const parts = ['days', 'hours', 'minutes', 'seconds'].map((unit) => {
          const root = this.querySelector(`[data-unit="${unit}"]`);
          const value = root.querySelector('[data-value]').textContent;
          const label = root.querySelector('[data-label]').textContent;
          return `${value} ${label}`;
        });
        const prefix = this.dataset.prefix || '';
        this.summary.textContent = `${prefix} ${parts.join(' ')}`.trim();
      }
    }
  );
}
