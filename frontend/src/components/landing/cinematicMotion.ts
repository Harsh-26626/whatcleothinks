import { gsap } from 'gsap';

export function setupCinematicMotion(
  scope: HTMLElement,
  canPin: () => boolean,
  setPinned: (pinned: boolean) => void,
  registerStop: (stop: (() => void) | null) => void,
) {
  const media = gsap.matchMedia(scope);
  media.add({
    animate: '(prefers-reduced-motion: no-preference)',
    compact: '(max-width: 679px), (pointer: coarse)',
  }, (context) => {
    if (!context.conditions?.animate) return;
    const compact = context.conditions.compact;
    const select = gsap.utils.selector(scope);
    const callbacks = new Map<Element, () => void>();
    const watcher = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        const show = callbacks.get(target);
        watcher.unobserve(target);
        if (show) context.add(show);
      }
    }, { rootMargin: '0px 0px -18% 0px' });
    function onEntry(selector: string, show: () => void) {
      const [target] = select(selector);
      if (!target) return;
      callbacks.set(target, show);
      watcher.observe(target);
    }
    onEntry('.tour-phone', () => {
      const bubbles = select<HTMLElement>('[data-bubble]');
      const typingDots = select<HTMLElement>('[data-typing] i');
      const typing = select<HTMLElement>('[data-typing]');
      gsap.timeline().to(typing, { opacity: 1, duration: .07 })
        .fromTo(typingDots, { y: 0 }, { y: -3, repeat: 1, yoyo: true, duration: .075, stagger: .045 }, 0)
        .fromTo(compact ? bubbles.slice(0, 2) : bubbles, { y: 0, scale: 1 }, {
          y: compact ? -3 : -6, scale: 1.025, duration: .115, repeat: 1, yoyo: true,
          stagger: compact ? .09 : .11, ease: 'power1.inOut', clearProps: 'transform',
        }, .12)
        .to(typing, { opacity: 0, duration: .15 }, .28);
    });
    onEntry('.tour-thread-rule', () => {
      if (!compact) gsap.from(select('[data-cleo-bubble]'), { y: 8, duration: .2, clearProps: 'transform' });
    });
    onEntry('.tour-cover', () => {
      gsap.to(select('[data-wrap-shine]'), { xPercent: 220, duration: compact ? .16 : .26, ease: 'power2.out' });
    });
    return () => watcher.disconnect();
  });

  media.add('(min-width: 1024px) and (min-height: 760px) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    void import('./cinematicPin').then(({ setupCinematicPin }) => {
      if (!cancelled && canPin()) stop = setupCinematicPin(scope, setPinned, registerStop);
    }).catch(() => { /* Leave all cards in flow if ScrollTrigger cannot load. */ });
    return () => { cancelled = true; stop?.(); };
  });
  return () => media.revert();
}
