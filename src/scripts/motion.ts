/**
 * GSAP lifecycle glue for Astro's ClientRouter.
 *
 * - Setup callbacks run on every `astro:page-load` (fires on first load too).
 * - All ScrollTriggers are killed on `astro:before-swap` so view transitions
 *   never leave stale triggers behind.
 * - Users with prefers-reduced-motion get the no-JS experience: routes are
 *   fully drawn by default in CSS, so skipping setup means "show everything".
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

export const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let swapHandlerInstalled = false;

export function onPageLoad(setup: () => void): void {
  document.addEventListener('astro:page-load', () => {
    if (!prefersReducedMotion()) setup();
  });

  if (!swapHandlerInstalled) {
    swapHandlerInstalled = true;
    document.addEventListener('astro:before-swap', () => {
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    });
  }
}
