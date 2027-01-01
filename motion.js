'use strict';

const Motion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Cambia el contenido con una salida suave de lo anterior, si el navegador lo permite.
  function swap(update) {
    if (reduced.matches || !document.startViewTransition) {
      update();
      return Promise.resolve();
    }
    const transition = document.startViewTransition(update);
    transition.ready.catch(() => {});
    return transition.updateCallbackDone;
  }

  document.addEventListener('click', event => {
    const summary = event.target.closest('summary');
    const details = summary?.parentElement;
    if (!details?.open || reduced.matches || !details.animate) return;
    event.preventDefault();
    if (details.dataset.closing) return;
    details.dataset.closing = 'true';
    const animations = [...details.children].filter(child => child !== summary).map(child => child.animate(
      [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }],
      { duration: 200, easing: 'ease-in', fill: 'forwards' }
    ));
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      details.open = false;
      animations.forEach(animation => animation.cancel());
      delete details.dataset.closing;
    });
  });

  return { swap };
})();
