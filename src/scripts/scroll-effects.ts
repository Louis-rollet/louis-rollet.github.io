/**
 * Generic scroll-effect registry. Elements opt in with data attributes:
 *
 *   data-route            container of an animated dotted route
 *     data-route-pin      waypoint markers the route travels through
 *     data-route-layer    SVG overlay where the runtime path is drawn
 *     data-route-traveler marker that follows the route with scroll
 *     data-route-node     content that pops in when the route reaches it
 *   data-scrub="draw"     SVG path with pathLength="1" — draws on scroll
 *   data-scrub="fog"      image/box — circular fog-of-war reveal
 *   data-scrub="rise"     fade-up on enter
 *   data-pulse            pulses (class toggle) when it enters
 *
 * The route works in two layers: server-rendered static curves are the
 * no-JS / reduced-motion baseline (always fully drawn). When JS arms a
 * container (.js-anim), a single continuous path is computed through every
 * pin's real position and animated instead: a faint ghost shows the whole
 * road, a bright trail draws with scroll, and a traveler marker rides the
 * path. Rebuilt on resize.
 */
import { gsap, ScrollTrigger } from './motion';

let maskCounter = 0;
const cleanups: (() => void)[] = [];
let cleanupHooked = false;

function registerCleanup(fn: () => void): void {
  cleanups.push(fn);
  if (!cleanupHooked) {
    cleanupHooked = true;
    document.addEventListener('astro:before-swap', () => {
      cleanups.splice(0).forEach((cleanup) => cleanup());
    });
  }
}

function buildTravelRoute(container: HTMLElement): void {
  const pins = [...container.querySelectorAll<HTMLElement>('[data-route-pin]')];
  const layer = container.querySelector<SVGSVGElement>('[data-route-layer]');
  const traveler = container.querySelector<HTMLElement>('[data-route-traveler]');
  if (pins.length < 2 || !layer || !traveler) return;

  const ghost = layer.querySelector<SVGPathElement>('[data-route-ghost]');
  const bright = layer.querySelector<SVGPathElement>('[data-route-bright]');
  const maskPath = layer.querySelector<SVGPathElement>('[data-route-maskpath]');
  const mask = layer.querySelector<SVGMaskElement>('mask');
  if (!ghost || !bright || !maskPath || !mask) return;

  mask.id = `route-mask-${maskCounter++}`;
  bright.setAttribute('mask', `url(#${mask.id})`);

  // switch from the static server-rendered curves to the dynamic layer
  container.classList.add('js-anim');

  let length = 0;
  let lastProgress = 0;

  const rebuild = () => {
    const crect = container.getBoundingClientRect();
    if (crect.width === 0) return;
    const points = pins.map((pin) => {
      const r = pin.getBoundingClientRect();
      return {
        x: r.left - crect.left + r.width / 2,
        y: r.top - crect.top + r.height / 2,
      };
    });

    let d = `M ${points[0]!.x} ${points[0]!.y}`;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      const dy = Math.max((b.y - a.y) * 0.55, 24);
      d += ` C ${a.x} ${a.y + dy}, ${b.x} ${b.y - dy}, ${b.x} ${b.y}`;
    }

    layer.setAttribute('viewBox', `0 0 ${container.clientWidth} ${container.scrollHeight}`);
    ghost.setAttribute('d', d);
    bright.setAttribute('d', d);
    maskPath.setAttribute('d', d);
    length = bright.getTotalLength();
    maskPath.style.strokeDasharray = `${length}`;
    apply(lastProgress);
  };

  const apply = (progress: number) => {
    lastProgress = progress;
    maskPath.style.strokeDashoffset = `${length * (1 - progress)}`;
    const point = bright.getPointAtLength(length * progress);
    traveler.style.transform = `translate(${point.x}px, ${point.y}px)`;
  };

  rebuild();

  // identical start/end viewport lines keep the trail tip pinned at 62% of
  // the viewport for the whole traversal - the route never runs ahead of
  // (or behind) the reader, however tall the timeline is
  ScrollTrigger.create({
    trigger: container,
    start: 'top 62%',
    end: 'bottom 62%',
    scrub: 0.5,
    onUpdate: (self) => apply(self.progress),
  });

  const observer = new ResizeObserver(() => rebuild());
  observer.observe(container);
  registerCleanup(() => observer.disconnect());

  // pins light up as the trail passes them
  container.querySelectorAll('[data-route-node]').forEach((node) => {
    ScrollTrigger.create({
      trigger: node,
      start: 'top 82%',
      onEnter: () => node.classList.add('is-arrived'),
      once: true,
    });
  });
}

export function initScrollEffects(): void {
  document.querySelectorAll<HTMLElement>('[data-route]').forEach(buildTravelRoute);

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

  // decorative elements that rotate with scroll (compasses, gears, stars)
  document.querySelectorAll<HTMLElement>('[data-scrub="spin"]').forEach((el) => {
    gsap.to(el, {
      rotation: 360,
      ease: 'none',
      scrollTrigger: {
        trigger: el.closest('section') ?? el,
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.6,
      },
    });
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

  // numbers count up when they enter the viewport ("824K+" → 0..824K+).
  // The full value is server-rendered, so no-JS readers see the real number.
  document.querySelectorAll<HTMLElement>('[data-countup]').forEach((el) => {
    const original = el.textContent ?? '';
    const match = original.match(/(\d[\d,.]*)/);
    if (!match) return;
    const numText = match[1]!;
    const clean = numText.replace(/,/g, '');
    const target = parseFloat(clean);
    if (!Number.isFinite(target) || target === 0) return;

    const decimals = clean.includes('.') ? (clean.split('.')[1]?.length ?? 0) : 0;
    const grouped = numText.includes(',');
    const format = (value: number) => {
      let s = value.toFixed(decimals);
      if (grouped) {
        const [int, dec] = s.split('.');
        s = int!.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (dec ? `.${dec}` : '');
      }
      return s;
    };

    const counter = { value: 0 };
    gsap.to(counter, {
      value: target,
      duration: 1.6,
      ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
      onUpdate: () => {
        el.textContent = original.replace(numText, format(counter.value));
      },
      onComplete: () => {
        el.textContent = original;
      },
    });
  });
}
