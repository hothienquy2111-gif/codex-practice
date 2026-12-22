(() => {
  'use strict';
  const nav = window.navigation;
  const readers = new Map();
  const prefix = 'am:v3:entry:';
  function read(entry) {
    try {
      const value = JSON.parse(sessionStorage.getItem(prefix + entry.key));
      const url = new URL(entry.url);
      if (url.origin === location.origin && value?.path === url.pathname) return value;
    } catch { /* Private storage or inaccessible entry. */ }
    return null;
  }
  const returning = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
  const saved = returning && read(nav?.currentEntry)?.state || {};
  window.amNavigation = { saved, register: (key, get) => readers.set(key, get) };
  let anchor;
  const cards = () => [...document.querySelectorAll('.am-card')];
  const id = card => card.getAttribute('href') || card.dataset.productDetailUrl || card.dataset.productId || card.querySelector('a')?.href;
  const scope = card => card.closest('section[id],main[id]')?.id;
  function save() {
    if (!nav?.currentEntry) return;
    const state = { y: scrollY, anchor, rails: [...document.querySelectorAll('.am-rail')].map(el => el.scrollLeft) };
    for (const [key,get] of readers) state[key] = get();
    try {
      sessionStorage.setItem(prefix + nav.currentEntry.key, JSON.stringify({path: location.pathname, state}));
      history.scrollRestoration = 'manual';
    } catch { /* Keep native restoration when storage is disabled. */ }
  }
  addEventListener('pagehide', save);
  addEventListener('pageshow', () => { anchor = null; });
  document.addEventListener('click', event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const card = event.target.closest('.am-card');
    anchor = card && id(card) ? {
      id:id(card), scope:scope(card), top:card.getBoundingClientRect().top,
      width:innerWidth, header:document.querySelector('header')?.offsetHeight
    } : null;
    if (!event.target.closest('[data-am-back]')) return;
    event.preventDefault();
    const previous = nav?.entries()[nav.currentEntry.index - 1];
    if (read(previous) && previous.url !== location.href) history.back();
    else location.replace('/');
  }, true);

  if (!Number.isFinite(saved.y)) return;
  let stopped = false;
  for (const type of ['wheel','touchstart','pointerdown','keydown','pagehide']) {
    addEventListener(type, () => { stopped = true; }, {once:true, passive:true});
  }
  // Wait for asynchronous lists and stable geometry; perform a single scroll.
  addEventListener('DOMContentLoaded', async () => {
    await document.fonts.ready;
    const deadline = performance.now() + 5000;
    let last, stable = 0;
    function restore() {
      if (stopped) return;
      const a = saved.anchor;
      const target = a && cards().find(c => id(c) === a.id && scope(c) === a.scope && c.getClientRects().length);
      // Mobile header collapses in flow after the first scroll.
      const header = document.querySelector('header');
      const delta = saved.tet && a?.width === innerWidth && header && a.header ? a.header - header.offsetHeight : 0;
      const y = target ? scrollY + target.getBoundingClientRect().top - a.top + delta : saved.y;
      const rails = document.querySelectorAll('.am-rail');
      const ready = (!a || target) && rails.length >= saved.rails.length && document.body.scrollHeight >= y + innerHeight - 1;
      if (!ready || last !== y) stable = performance.now();
      last = y;
      if (performance.now() < deadline && performance.now() - stable < 200) {
        requestAnimationFrame(restore);
        return;
      }
      rails.forEach((rail,i) => rail.scrollTo({left:saved.rails[i] || 0, behavior:'instant'}));
      scrollTo({top:Math.max(0,y), behavior:'instant'});
    }
    requestAnimationFrame(restore);
  }, {once:true});
})();
