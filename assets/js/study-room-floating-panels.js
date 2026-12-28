/* Part 8: Escape closes every floating Study Room panel through its owning module. */
(() => {
  'use strict';
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    window.closeMusicModal?.();
    window.toggleChatPanel?.(false);
    window.toggleMiniTimer?.(false);
  });
})();
