(() => {
  'use strict';

  const root = document.documentElement;
  const THEME_KEY = 'jasonjliu-theme';

  /* ------------------------------------------------------------------------
     Theme Toggle (Light Default + Persisted Carbon Dark Mode)
     ------------------------------------------------------------------------ */
  const themeButtons = document.querySelectorAll('[data-theme-toggle]');

  const applyTheme = (theme) => {
    if (theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
    }
    const isDark = theme === 'dark';
    themeButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute(
        'aria-label',
        isDark ? 'Switch to light theme' : 'Switch to dark theme'
      );
      btn.setAttribute(
        'title',
        isDark ? 'Switch to light theme' : 'Switch to dark theme'
      );
    });
  };

  const currentTheme = () =>
    root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

  applyTheme(currentTheme());

  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (_) {
        // Ignore storage errors in restricted browsing contexts.
      }
    });
  });

  /* ------------------------------------------------------------------------
     Sticky Header Scroll State
     ------------------------------------------------------------------------ */
  const header = document.getElementById('site-header');
  const updateHeaderState = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 12);
  };
  updateHeaderState();
  window.addEventListener('scroll', updateHeaderState, { passive: true });

  /* ------------------------------------------------------------------------
     Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  const menuBtn = document.getElementById('mobile-menu-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  const setMenuOpen = (open) => {
    if (!menuBtn || !mobileMenu) return;
    mobileMenu.classList.toggle('is-open', open);
    mobileMenu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  };

  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => {
      const isOpen = mobileMenu.classList.contains('is-open');
      setMenuOpen(!isOpen);
    });

    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && mobileMenu.classList.contains('is-open')) {
        setMenuOpen(false);
        menuBtn.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 680 && mobileMenu.classList.contains('is-open')) {
        setMenuOpen(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Smooth Anchor Scrolling (Eased requestAnimationFrame Animation)
     ------------------------------------------------------------------------ */
  let scrollAnimFrame = null;

  const cancelScrollAnim = () => {
    if (scrollAnimFrame !== null) {
      cancelAnimationFrame(scrollAnimFrame);
      scrollAnimFrame = null;
    }
  };

  const easeInOutCubic = (t) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const smoothScrollTo = (targetY) => {
    cancelScrollAnim();
    const startY = window.scrollY;
    const maxY = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const clampedTarget = Math.max(0, Math.min(maxY, targetY));
    const delta = clampedTarget - startY;

    if (Math.abs(delta) < 1) {
      return;
    }

    const duration = Math.min(850, Math.max(480, 380 + Math.abs(delta) * 0.25));
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeInOutCubic(progress);
      window.scrollTo(0, startY + delta * eased);

      if (progress < 1) {
        scrollAnimFrame = requestAnimationFrame(step);
      } else {
        scrollAnimFrame = null;
      }
    };

    scrollAnimFrame = requestAnimationFrame(step);
  };

  ['wheel', 'touchstart', 'mousedown'].forEach((evt) => {
    window.addEventListener(evt, cancelScrollAnim, { passive: true });
  });

  window.addEventListener('keydown', (event) => {
    if (
      ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(
        event.key
      )
    ) {
      cancelScrollAnim();
    }
  });

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const hash = anchor.getAttribute('href');
      if (!hash || hash === '#' || hash === '#main-content') return;

      const target = document.querySelector(hash);
      if (!target) return;

      event.preventDefault();

      const headerOffset = header ? header.offsetHeight + 24 : 24;
      const targetY =
        hash === '#top'
          ? 0
          : target.getBoundingClientRect().top + window.scrollY - headerOffset;

      smoothScrollTo(targetY);

      if (history.pushState) {
        history.pushState(null, '', hash);
      }
    });
  });

  /* ------------------------------------------------------------------------
     Active Navigation Link Tracking
     ------------------------------------------------------------------------ */
  const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
  const trackedSections = navLinks
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && trackedSections.length > 0) {
    const setActiveLink = (sectionId) => {
      navLinks.forEach((link) => {
        const matches = link.getAttribute('href') === `#${sectionId}`;
        link.classList.toggle('is-active', matches);
      });
    };

    const navObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveLink(visible[0].target.id);
        }
      },
      {
        rootMargin: '-25% 0px -55% 0px',
        threshold: [0.1, 0.4, 0.7],
      }
    );

    trackedSections.forEach((section) => navObserver.observe(section));
  }

  /* ------------------------------------------------------------------------
     Subtle Scroll Reveal
     ------------------------------------------------------------------------ */
  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  const revealTargets = document.querySelectorAll('.reveal');
  if (!prefersReducedMotion && 'IntersectionObserver' in window && revealTargets.length > 0) {
    root.classList.add('js-enhanced');

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        rootMargin: '0px 0px -40px 0px',
        threshold: 0.08,
      }
    );

    revealTargets.forEach((el) => revealObserver.observe(el));
  }

  /* ------------------------------------------------------------------------
     One-Click Copy Email
     ------------------------------------------------------------------------ */
  const copyButtons = document.querySelectorAll('[data-copy-email]');
  const EMAIL = 'jliu1052@gmail.com';

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  };

  copyButtons.forEach((btn) => {
    const labelEl = btn.querySelector('[data-copy-label]');
    const defaultLabel = labelEl ? labelEl.textContent : btn.textContent;
    let resetTimer = null;

    btn.addEventListener('click', async () => {
      const ok = await copyText(EMAIL);
      if (!ok) {
        window.location.href = `mailto:${EMAIL}`;
        return;
      }
      if (labelEl) {
        labelEl.textContent = 'Copied email';
      } else {
        btn.textContent = 'Copied email';
      }
      btn.setAttribute('data-copied', 'true');

      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        if (labelEl) {
          labelEl.textContent = defaultLabel;
        } else {
          btn.textContent = defaultLabel;
        }
        btn.removeAttribute('data-copied');
      }, 2200);
    });
  });

  /* ------------------------------------------------------------------------
     Dynamic Footer Copyright Year
     ------------------------------------------------------------------------ */
  const copyrightYear = document.getElementById('copyright-year');
  if (copyrightYear) {
    copyrightYear.textContent = String(new Date().getFullYear());
  }
})();
