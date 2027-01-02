// Page behaviour for technical-sales-guide.html: scene tabs, pausing decorative motion off screen.
export function initTsgPage(root) {
  root = root || document;
  const stops = [];

  // ---- tabs ----
  const tabs = [...root.querySelectorAll('[role="tab"][data-tsg-tab]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const select = (i, focus) => {
    tabs.forEach((t, k) => { const on = k === i; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (panels[k]) panels[k].hidden = !on; });
    if (focus) tabs[i].focus();
  };
  if (tabs.length) {
    const def = Math.max(0, tabs.findIndex((t) => t.hasAttribute('data-default')));
    select(def, false);
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(i, false));
      t.addEventListener('keydown', (e) => {
        let n = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = tabs.length - 1;
        if (n >= 0) { e.preventDefault(); select(n, true); }
      });
    });
  }

  const firstOpen = root.querySelector('.tsg-acc details'); if (firstOpen) firstOpen.open = true;

  // ---- pause decorative CSS animation when off screen ----
  if (window.IntersectionObserver) {
    const io = new IntersectionObserver((es) => es.forEach((en) => { en.target.style.animationPlayState = en.isIntersecting ? 'running' : 'paused'; }), { rootMargin: '100px' });
    root.querySelectorAll('[style*="animation"]').forEach((n) => io.observe(n));
    stops.push(() => io.disconnect());
  }
  return () => stops.forEach((f) => f());
}
