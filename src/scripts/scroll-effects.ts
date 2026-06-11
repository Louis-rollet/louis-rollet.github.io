/**
 * Generic scroll-effect registry. Elements opt in with data attributes:
 *
 *   data-route          container of an animated dotted route
 *     data-route-row    one segment row inside it (trigger for the scrub)
 *     data-route-reveal the masked path that draws the bright trail
 *     data-route-node   content that pops in when the route reaches it
 *   data-scrub="draw"   SVG path with pathLength="1" — draws on scroll
 *   data-scrub="fog"    image/box — circular fog-of-war reveal
 *   data-scrub="rise"   fade-up on enter
 *   data-pulse          pulses (class toggle) when it enters
 *
 * CSS defaults are the *revealed* state everywhere, so no-JS and
 * reduced-motion users simply see finished pages (motion.ts skips setup
 * when reduced motion is preferred).
 */
import { gsap, ScrollTrigger } from './motion';

function initRoutes(): void {
  document.querySelectorAll<HTMLElement>('[data-route]').forEach((container) => {
    container.classList.add('js-anim');

    container.querySelectorAll<SVGPathElement>('[data-route-reveal]').forEach((maskPath) => {
      const row = maskPath.closest('[data-route-row]');
      if (!row) return;
      gsap.fromTo(
        maskPath,
        { strokeDashoffset: 1 },
        {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: row,
            // finish while the row is still high in the viewport so the
            // bright trail always reaches its pin before the eye does
            start: 'top 95%',
            end: 'center 60%',
            scrub: 0.4,
          },
        }
      );
    });

    container.querySelectorAll('[data-route-node]').forEach((node) => {
      ScrollTrigger.create({
        trigger: node,
        start: 'top 80%',
        onEnter: () => node.classList.add('is-arrived'),
        once: true,
      });
    });
  });
}

export function initScrollEffects(): void {
  initRoutes();

  document.querySelectorAll<SVGPathElement>('[data-scrub="draw"]').forEach((path) => {
    const trigger = path.closest('section') ?? path;
    gsap.fromTo(
      path,
      { strokeDasharray: 1, strokeDashoffset: 1 },
      {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: { trigger, start: 'top 78%', end: 'center 45%', scrub: 0.5 },
      }
    );
  });

  document.querySelectorAll<HTMLElement>('[data-scrub="fog"]').forEach((el) => {
    const mask =
      'radial-gradient(ellipse at 50% 45%, #000 calc(var(--fog) * 1%), transparent calc(var(--fog) * 1% + 28%))';
    el.style.webkitMaskImage = mask;
    el.style.maskImage = mask;
    gsap.fromTo(
      el,
      { '--fog': 6 },
      {
        '--fog': 120,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 85%', end: 'center 50%', scrub: 0.4 },
      }
    );
  });

  const risers = document.querySelectorAll<HTMLElement>('[data-scrub="rise"]');
  risers.forEach((el, index) => {
    gsap.fromTo(
      el,
      { autoAlpha: 0, y: 24 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.55,
        ease: 'power2.out',
        delay: (index % 3) * 0.08,
        scrollTrigger: { trigger: el, start: 'top 85%' },
      }
    );
  });

  document.querySelectorAll<HTMLElement>('[data-pulse]').forEach((el) => {
    ScrollTrigger.create({
      trigger: el,
      start: 'top 75%',
      onEnter: () => el.classList.add('is-pulsing'),
      once: true,
    });
  });
}
