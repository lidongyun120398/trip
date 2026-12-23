(() => {
  const root = document.documentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active;
  let generation = 0;

  reducedMotion.addEventListener?.('change', () => {
    if (reducedMotion.matches) active?.skipTransition();
  });

  window.revealTheme = (applyTheme) => {
    if (active) {
      const previous = active;
      const request = ++generation;
      previous.skipTransition();
      Promise.allSettled([previous.updateCallbackDone, previous.finished]).then(() => {
        if (request === generation) window.revealTheme(applyTheme);
      }, () => {
        if (request !== generation) return;
        root.classList.remove('ink-reveal');
        active = null;
        applyTheme();
      });
      return;
    }

    if (reducedMotion.matches || !document.startViewTransition || !CSS.supports('mask-image', 'url(ink)')) {
      generation++;
      active?.skipTransition();
      active = null;
      root.classList.remove('ink-reveal');
      applyTheme();
      return;
    }

    const request = ++generation;
    root.classList.add('ink-reveal');
    let transition;
    try {
      transition = document.startViewTransition(applyTheme);
    } catch {
      root.classList.remove('ink-reveal');
      active = null;
      applyTheme();
      return;
    }
    active = transition;
    transition.ready.catch(() => {
      if (request === generation) root.classList.remove('ink-reveal');
    });
    const clearTransition = () => {
      if (active === transition) active = null;
      if (request !== generation) return;
      root.classList.remove('ink-reveal');
    };
    transition.finished.then(clearTransition, clearTransition);
  };
})();
