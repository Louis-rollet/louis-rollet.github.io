/**
 * Homepage journey animation: each connector segment's dotted route is
 * revealed by scrubbing a solid mask-path's dash offset as it scrolls
 * through the viewport; waypoint nodes pop once their segment arrives.
 *
 * CSS default = fully drawn (no-JS / reduced-motion users see the whole
 * route); this module first hides, then reveals on scroll.
 */
import { gsap, ScrollTrigger } from './motion';

export function initJourney(): void {
  const journey = document.querySelector('[data-journey]');
  if (!journey) return;

  journey.classList.add('js-anim');

  const segments = journey.querySelectorAll<SVGPathElement>('[data-journey-reveal]');
  segments.forEach((maskPath) => {
    const row = maskPath.closest('[data-journey-row]');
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
          // bright route always reaches the pin before the eye does
          start: 'top 92%',
          end: 'center 62%',
          scrub: 0.4,
        },
      }
    );
  });

  const nodes = journey.querySelectorAll('[data-journey-node]');
  nodes.forEach((node) => {
    ScrollTrigger.create({
      trigger: node,
      start: 'top 72%',
      onEnter: () => node.classList.add('is-arrived'),
      once: true,
    });
  });
}
