/* StudyLab Mobile Home Page Controller (v3 Rebuild)
 * Strictly scoped to html[data-sl-phone].
 * 1. Syncs announcement carousel count & controls dynamically with Supabase posts.
 * 2. Adds smooth horizontal touch-swipe navigation on #slDiscoveryCarousel.
 * 3. Runs a non-freezing safety auto-rotation fallback honoring admin display_seconds.
 * 4. Keeps Profile progress metric labels crisp ("Batch Daily", "Tasks Done").
 */
(function () {
  'use strict';

  var METRIC_LABELS = {
    batchDaily: 'Batch Daily',
    tasks: 'Tasks Done'
  };

  var autoTimer = null;
  var swipePauseUntil = 0;

  function isPhone() {
    return document.documentElement.hasAttribute('data-sl-phone');
  }

  function getCard() {
    return document.getElementById('slDiscoveryCarousel');
  }

  function getSlideCount(card) {
    if (!card) return 0;
    var api = window.StudyLabAnnouncements;
    if (api && typeof api.getState === 'function') {
      var st = api.getState();
      if (st && typeof st.count === 'number') return st.count;
    }
    return card.querySelectorAll('.sl-discovery-dot').length;
  }

  function syncAnnouncementCount(card) {
    if (!card) return;
    var count = getSlideCount(card);
    card.dataset.slAnnCount = String(count);
  }

  function scheduleMobileAutoRotate() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    if (!isPhone()) return;
    var card = getCard();
    if (!card || card.hidden) return;
    var count = getSlideCount(card);
    if (count < 2) return;

    var api = window.StudyLabAnnouncements;
    var sec = 4;
    if (api && typeof api.getState === 'function') {
      sec = Math.min(10, Math.max(1, Number(api.getState()?.displaySeconds) || 4));
    }

    autoTimer = setTimeout(function () {
      autoTimer = null;
      if (!isPhone() || document.hidden || Date.now() < swipePauseUntil) {
        scheduleMobileAutoRotate();
        return;
      }
      // Only nudge forward if the carousel hasn't already changed on its own.
      var beforeIdx = api?.getState?.()?.current;
      var beforeAt = Number(card.dataset.slAnnLastChange || 0);
      if (Date.now() - beforeAt >= (sec * 1000) - 250) {
        if (api && typeof api.next === 'function') api.next();
        else card.querySelector('[data-discovery-next]')?.click();
      }
      void beforeIdx;
      scheduleMobileAutoRotate();
    }, sec * 1000 + 350);
  }

  function initCarousel() {
    var card = getCard();
    if (!card) return;
    syncAnnouncementCount(card);

    if (card.dataset.slPhoneHomeBound === '3') return;
    card.dataset.slPhoneHomeBound = '3';

    var dotsWrap = card.querySelector('[data-discovery-dots]');
    if (dotsWrap && 'MutationObserver' in window) {
      new MutationObserver(function () {
        card.dataset.slAnnLastChange = String(Date.now());
        syncAnnouncementCount(card);
        scheduleMobileAutoRotate();
      }).observe(dotsWrap, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    }

    if ('MutationObserver' in window) {
      new MutationObserver(function () {
        syncAnnouncementCount(card);
      }).observe(card, { childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    }

    // Horizontal touch swipe -> uses StudyLabAnnouncements API or clicks native prev/next buttons
    var startX = 0;
    var startY = 0;
    var tracking = false;

    card.addEventListener('touchstart', function (e) {
      if (!isPhone() || !e.touches || e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
      swipePauseUntil = Date.now() + 2600;
    }, { passive: true });

    card.addEventListener('touchend', function (e) {
      if (!tracking || !isPhone() || !e.changedTouches || !e.changedTouches.length) return;
      tracking = false;
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      if (getSlideCount(card) < 2) return;
      swipePauseUntil = Date.now() + 2600;
      card.dataset.slAnnLastChange = String(Date.now());
      var api = window.StudyLabAnnouncements;
      if (dx < 0) {
        if (api && typeof api.next === 'function') api.next();
        else card.querySelector('[data-discovery-next]')?.click();
      } else {
        if (api && typeof api.prev === 'function') api.prev();
        else card.querySelector('[data-discovery-prev]')?.click();
      }
      scheduleMobileAutoRotate();
    }, { passive: true });

    scheduleMobileAutoRotate();
  }

  /* ---- Shorten truncated Profile Progress labels safely (preserving SVG icon) ---- */
  function tidyMetricLabels() {
    if (!isPhone()) return;
    var metrics = document.querySelectorAll('#home-overview .sl-phone-home-metrics > div[data-phone-metric]');
    metrics.forEach(function (tile) {
      var key = tile.getAttribute('data-phone-metric');
      var target = METRIC_LABELS[key];
      if (!target) return;
      var dt = tile.querySelector('dt');
      if (!dt) return;
      var textNodes = [];
      for (var i = 0; i < dt.childNodes.length; i++) {
        if (dt.childNodes[i].nodeType === 3 && dt.childNodes[i].textContent.trim()) {
          textNodes.push(dt.childNodes[i]);
        }
      }
      if (textNodes.length) {
        var last = textNodes[textNodes.length - 1];
        if (last.textContent.trim() !== target) {
          last.textContent = target;
        }
      }
    });
  }

  function boot() {
    initCarousel();
    tidyMetricLabels();

    document.addEventListener('studylab:announcements-updated', function (ev) {
      var card = getCard();
      if (!card) return;
      card.dataset.slAnnLastChange = String(Date.now());
      if (ev?.detail && typeof ev.detail.count === 'number') {
        card.dataset.slAnnCount = String(ev.detail.count);
      } else {
        syncAnnouncementCount(card);
      }
      scheduleMobileAutoRotate();
    });

    document.addEventListener('studylab:announcements-ready', function () {
      initCarousel();
      scheduleMobileAutoRotate();
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) scheduleMobileAutoRotate();
    });

    var home = document.getElementById('home-overview');
    if (home && 'MutationObserver' in window) {
      var scheduled = false;
      new MutationObserver(function () {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(function () {
          scheduled = false;
          initCarousel();
          tidyMetricLabels();
        });
      }).observe(home, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
