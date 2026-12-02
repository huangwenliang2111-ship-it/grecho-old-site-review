(() => {
  'use strict';

  const main = document.querySelector('#gv-main');
  if (!main || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

  const wide = matchMedia('(min-width: 951px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const done = new WeakSet();
  const keyboardRevealed = new WeakSet();
  let observer;
  let exitObserver;

  // A trigger is measured from the stationary section. Its visible children may
  // move independently or in a group without moving the observation point.
  const regions = [
    ['#solutions', [['.gv-section-title', 'up'], ['.gv-sol-grid', 'up']]],
    ['#about', [['.gv-about-copy', 'up'], ['.gv-company-image', 'up']]],
    ['#video', [['#video', 'left']]],
    ['#figures', [['.gv-figures-grid', 'up']]],
    ['#stories', [['.gv-section-title', 'up'], ['.gv-story-grid', 'up']]],
    ['#news', [['#news', 'up']]],
    ['.gv-footer', [['.gv-footer-inner > div', 'left'], ['.gv-footer-bottom', 'up']]],
  ].flatMap(([selector, parts]) => {
    const root = document.querySelector(selector);
    if (!root) return [];
    const targets = parts.flatMap(([part, origin]) => {
      const elements = root.matches(part) ? [root] : Array.from(root.querySelectorAll(part));
      return elements.map(element => ({element, origin}));
    });
    // Video and news move as a whole; a stationary, out-of-flow marker tracks
    // the layout origin through their movement and asynchronous asset paint.
    const marker = targets.some(({element}) => element === root) ? document.createElement('span') : root;
    if (marker !== root) {
      marker.className = 'gv-section-marker';
      marker.setAttribute('aria-hidden', 'true');
      root.before(marker);
    }
    const duration = selector === '#figures' ? 600 : selector === '#video' ? 750 : 1000;
    const easing = selector === '#figures' ? 'ease' : 'cubic-bezier(.25,.25,.25,1)';
    return [{root, marker, targets, replay: selector !== '#solutions', duration, easing}];
  });
  const byMarker = new Map(regions.map(region => [region.marker, region]));

  const motionAllowed = () => wide.matches && !reduced.matches;
  const pending = (region, enable) => {
    for (const {element} of region.targets) element.toggleAttribute('data-section-pending', enable);
  };
  const cancel = region => active.get(region.root)?.forEach(animation => animation.cancel());

  const arrive = (region) => {
    pending(region, false);
    if (done.has(region.root)) return;
    done.add(region.root);
    if (region.root.contains(document.activeElement)) return;

    const animations = [];
    try {
      for (const {element, origin} of region.targets) {
        const start = origin === 'left' ? 'translateX(-100%)' : 'translateY(100%)';
        animations.push(element.animate([
          {opacity: 0, transform: start},
          {opacity: 1, transform: 'translate(0, 0)'},
        ], {duration: region.duration, easing: region.easing}));
      }
    } catch {
      for (const animation of animations) animation.cancel();
      return;
    }
    active.set(region.root, animations);
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (active.get(region.root) === animations) active.delete(region.root);
    });
  };

  function sync() {
    observer?.disconnect();
    exitObserver?.disconnect();
    for (const region of regions) pending(region, false);
    if (!motionAllowed()) {
      regions.forEach(cancel);
      return;
    }

    const targets = regions.filter(region => !keyboardRevealed.has(region.root) && (region.replay || !done.has(region.root)));
    try {
      observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const region = byMarker.get(entry.target);
          if (!region.replay) observer.unobserve(entry.target);
          arrive(region);
        }
      }, {rootMargin: '0px 0px -100px 0px'});
      exitObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < innerHeight) continue;
          const region = byMarker.get(entry.target);
          if (keyboardRevealed.has(region.root) || !motionAllowed()) continue;
          cancel(region);
          done.delete(region.root);
          pending(region, true);
        }
      });
      targets.forEach(region => observer.observe(region.marker));
      regions.filter(region => region.replay).forEach(region => exitObserver.observe(region.marker));
    } catch {
      observer?.disconnect();
      exitObserver?.disconnect();
      return;
    }
    // Arm only after every registration succeeded. A mid-page load never hides
    // a block the visitor may already be reading.
    for (const region of targets) {
      if (region.root.getBoundingClientRect().top >= innerHeight) pending(region, true);
    }
  }

  // Make a control immediately visible if someone tabs into a moving region.
  document.addEventListener('focusin', ({target}) => {
    regions.filter(region => region.root.contains(target)).forEach(region => {
      done.add(region.root);
      keyboardRevealed.add(region.root);
      pending(region, false);
      observer?.unobserve(region.marker);
      exitObserver?.unobserve(region.marker);
      cancel(region);
    });
  });

  const header = document.querySelector('#gv-header');
  header.classList.add('gv-header-scroll-ready');
  let pinned = false;
  let headerAnimation;
  const updateHeader = () => {
    const next = wide.matches && window.scrollY >= header.offsetHeight;
    if (next === pinned) return;
    pinned = next;
    header.classList.toggle('gv-header-pinned', next);
    headerAnimation?.cancel();
    if (next && !reduced.matches && !header.contains(document.activeElement)) {
      headerAnimation = header.animate([
        {transform: 'translateY(-100%)'},
        {transform: 'translateY(0)'},
      ], {duration: 600, easing: 'ease'});
    }
  };
  window.addEventListener('scroll', updateHeader, {passive: true});
  header.addEventListener('focusin', () => headerAnimation?.cancel());
  wide.addEventListener('change', updateHeader);
  reduced.addEventListener('change', () => headerAnimation?.cancel());
  updateHeader();

  wide.addEventListener('change', sync);
  reduced.addEventListener('change', sync);
  sync();
})();

// The server supplies the accessible final figure and the no-script fallback.
// Only the decorative digits change while a card is in view.
(() => {
  const section = document.querySelector('#figures');
  if (!section || !window.IntersectionObserver || !window.requestAnimationFrame) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const records = new Map();
  for (const card of section.querySelectorAll('.gv-stat')) {
    const digits = card.querySelector('.gv-stat-number');
    const end = Number(digits?.textContent);
    if (digits && Number.isSafeInteger(end) && end >= 0) {
      records.set(card, {digits, end, started: null, played: false});
    }
  }

  let frame = 0;
  let cards;
  let boundary;
  const duration = 1800;

  function setValue(record, value) {
    const text = String(value);
    if (record.digits.textContent !== text) record.digits.textContent = text;
  }
  function reset(showFinal) {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const record of records.values()) {
      record.started = null;
      record.played = false;
      setValue(record, showFinal ? record.end : 0);
    }
  }
  function advance(now) {
    frame = 0;
    let running = false;
    for (const record of records.values()) {
      if (record.started === null) continue;
      const progress = Math.max(0, Math.min(1, (now - record.started) / duration));
      setValue(record, Math.floor(record.end * progress));
      if (progress < 1) running = true;
      else record.started = null;
    }
    if (running) frame = requestAnimationFrame(advance);
  }
  function configure(preferenceChanged = false) {
    cards?.disconnect();
    boundary?.disconnect();
    reset(true);
    if (reduced.matches) return;

    const trigger = .15;
    cards = new IntersectionObserver(entries => {
      if (reduced.matches) return;
      for (const entry of entries) {
        const record = records.get(entry.target);
        if (record.played || !entry.isIntersecting || entry.intersectionRatio < trigger) continue;
        record.played = true;
        record.started = performance.now();
        setValue(record, 0);
      }
      if (!frame && [...records.values()].some(record => record.started !== null)) {
        frame = requestAnimationFrame(advance);
      }
    }, {threshold: trigger});

    boundary = new IntersectionObserver(([entry]) => {
      if (!reduced.matches && !entry.isIntersecting && entry.boundingClientRect.top >= innerHeight) {
        // Arm a new downward visit only after the entire section is below view.
        reset(false);
      }
    });
    for (const [card, record] of records) {
      const rect = card.getBoundingClientRect();
      if (rect.top >= innerHeight) setValue(record, 0);
      else if (preferenceChanged && rect.bottom > 0) record.played = true;
      cards.observe(card);
    }
    boundary.observe(section);
  }
  reduced.addEventListener('change', () => configure(true));
  configure();
})();
