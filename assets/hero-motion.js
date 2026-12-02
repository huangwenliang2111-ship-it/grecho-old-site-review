(() => {
    'use strict';

    const hero = document.querySelector('.gv-hero');
    if (!hero) return;

    const slides = Array.from(hero.querySelectorAll('.gv-slide'));
    const dots = Array.from(hero.querySelectorAll('[data-to]'));
    const previous = hero.querySelector('.gv-prev');
    const next = hero.querySelector('.gv-next');
    const dialog = document.querySelector('.gv-local-dialog');
    if (slides.length !== 8 || dots.length !== slides.length || !previous || !next) return;

    // Public reference samples record onset-to-onset, distinct from the blend itself.
    const onsetInterval = 4250;
    const fadeTime = 1200;
    const settleTime = 3000;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let activeIndex = 0;
    let outgoing;
    let fadeTimer;
    let copyTimer;
    let autoplayTimer;
    let playbackDue = 0;
    let lastManualTime = -Infinity;
    let pausedByVisitor = false;
    let lastGesture;
    let suppressClickUntil = 0;

    const playback = document.createElement('button');
    playback.type = 'button';
    playback.className = 'gv-playback';
    playback.setAttribute('aria-label', 'Pause automatic slides');
    playback.setAttribute('aria-pressed', 'false');
    hero.append(playback);
    hero.style.setProperty('--gv-fade-time', fadeTime + 'ms');

    function setActive(panel, isActive) {
        panel.inert = !isActive;
        if (isActive) panel.removeAttribute('aria-hidden');
        else panel.setAttribute('aria-hidden', 'true');
    }

    function settleCopy() {
        slides[activeIndex].classList.remove('gv-hero-incoming', 'gv-hero-initial');
        hero.dataset.motionState = 'settled';
    }

    function removeOutgoing() {
        if (!outgoing) return;
        outgoing.classList.remove('gv-hero-outgoing');
        outgoing.hidden = true;
        outgoing.style.removeProperty('--gv-outgoing-transform');
        outgoing = undefined;
    }

    function updateArrowState() {
        previous.setAttribute('aria-disabled', String(activeIndex === 0));
        next.setAttribute('aria-disabled', String(activeIndex === slides.length - 1));
    }

    function select(requestedIndex, cause) {
        const selected = (requestedIndex + slides.length) % slides.length;
        const manual = cause !== 'autoplay';
        const now = performance.now();
        // Rapid manual steps belong to one interaction. Resume at the group's deadline.
        const keepPlaybackDue = manual && !!outgoing && now - lastManualTime < fadeTime && playbackDue > now;
        const delay = keepPlaybackDue ? playbackDue - now : onsetInterval;
        if (manual && !keepPlaybackDue) lastManualTime = now;
        if (selected === activeIndex) {
            schedulePlayback(delay);
            return;
        }

        const retiring = slides[activeIndex];
        const incoming = slides[selected];
        const retiringPhoto = retiring.querySelector('.gv-slide-photo');
        const retiringTransform = retiringPhoto ? getComputedStyle(retiringPhoto).transform : 'none';
        const keyboardWillLeavePanel = retiring.contains(document.activeElement);
        // Controls that initiated a change retain focus. A focusable old CTA must not.
        if (keyboardWillLeavePanel) dots[selected].focus({preventScroll: true});

        clearTimeout(fadeTimer);
        clearTimeout(copyTimer);
        removeOutgoing();
        retiring.classList.remove('gv-hero-incoming', 'gv-hero-initial');
        setActive(retiring, false);
        activeIndex = selected;
        setActive(incoming, true);
        incoming.hidden = false;
        hero.dataset.slide = String(selected + 1);
        hero.dataset.motionCause = cause;
        dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === selected)));
        updateArrowState();

        if (reducedMotion.matches) {
            retiring.hidden = true;
            settleCopy();
        } else {
            outgoing = retiring;
            retiring.style.setProperty('--gv-outgoing-transform', retiringTransform);
            retiring.classList.add('gv-hero-outgoing');
            incoming.classList.add('gv-hero-incoming');
            hero.dataset.motionState = 'blending';
            fadeTimer = setTimeout(() => {
                removeOutgoing();
                hero.dataset.motionState = 'copy-entering';
            }, fadeTime);
            copyTimer = setTimeout(settleCopy, settleTime);
        }
        schedulePlayback(delay);
    }

    function playbackAllowed() {
        return !pausedByVisitor && !reducedMotion.matches && !document.hidden &&
            !dialog?.open && !hero.querySelector(':focus-visible');
    }

    function schedulePlayback(delay = onsetInterval) {
        clearTimeout(autoplayTimer);
        autoplayTimer = undefined;
        playbackDue = 0;
        if (playbackAllowed()) {
            playbackDue = performance.now() + delay;
            autoplayTimer = setTimeout(() => {
                autoplayTimer = undefined;
                if (playbackAllowed()) select(activeIndex + 1, 'autoplay');
            }, delay);
        }
    }

    function syncFocus() {
        if (!playbackAllowed() || !autoplayTimer) schedulePlayback();
    }

    function updatePlaybackControl() {
        playback.hidden = reducedMotion.matches;
        playback.title = pausedByVisitor ? 'Resume automatic slides' : 'Pause automatic slides';
        playback.setAttribute('aria-pressed', String(pausedByVisitor));
    }

    slides.forEach((panel, i) => {
        setActive(panel, i === activeIndex);
        panel.setAttribute('role', 'group');
        panel.setAttribute('aria-roledescription', 'slide');
        panel.setAttribute('aria-label', (i + 1) + ' of ' + slides.length);
        dots[i].setAttribute('aria-controls', panel.id);
    });

    previous.addEventListener('click', () => {
        if (activeIndex > 0) select(activeIndex - 1, 'previous');
    });
    next.addEventListener('click', () => {
        if (activeIndex < slides.length - 1) select(activeIndex + 1, 'next');
    });
    for (const [i, dot] of dots.entries()) {
        dot.addEventListener('click', () => select(i, 'dot'));
    }
    playback.addEventListener('click', () => {
        pausedByVisitor = !pausedByVisitor;
        updatePlaybackControl();
        schedulePlayback();
    });

    hero.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key) ||
            event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        select(activeIndex + (event.key === 'ArrowRight' ? 1 : -1), 'keyboard');
    });
    hero.addEventListener('focusin', syncFocus);
    hero.addEventListener('focusout', () => queueMicrotask(syncFocus));
    document.addEventListener('visibilitychange', () => schedulePlayback());
    dialog?.addEventListener('close', () => schedulePlayback());

    hero.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch' && event.isPrimary) {
            lastGesture = {id: event.pointerId, x: event.clientX, y: event.clientY};
        }
    });
    hero.addEventListener('pointercancel', () => { lastGesture = undefined; });
    hero.addEventListener('pointerup', event => {
        if (!lastGesture || event.pointerId !== lastGesture.id) return;
        const dx = event.clientX - lastGesture.x;
        const dy = event.clientY - lastGesture.y;
        lastGesture = undefined;
        if (Math.abs(dx) <= 40 || Math.abs(dx) <= Math.abs(dy)) return;
        suppressClickUntil = performance.now() + 550;
        select(activeIndex + (dx < 0 ? 1 : -1), 'swipe');
    });
    hero.addEventListener('click', event => {
        if (event.detail && performance.now() < suppressClickUntil) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }, true);

    reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) {
            clearTimeout(fadeTimer);
            clearTimeout(copyTimer);
            removeOutgoing();
            settleCopy();
            if (document.activeElement === playback) dots[activeIndex].focus({preventScroll: true});
        }
        updatePlaybackControl();
        schedulePlayback();
    });

    updatePlaybackControl();
    updateArrowState();
    hero.dataset.motionReady = '';
    if (reducedMotion.matches) {
        hero.dataset.motionState = 'settled';
    } else {
        slides[0].classList.add('gv-hero-initial');
        hero.dataset.motionState = 'first-entering';
        copyTimer = setTimeout(settleCopy, settleTime);
    }
    schedulePlayback();
})();
