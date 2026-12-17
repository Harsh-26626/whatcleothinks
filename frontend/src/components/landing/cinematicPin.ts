import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function setupCinematicPin(
  scope: HTMLElement,
  setPinned: (pinned: boolean) => void,
  registerStop: (stop: (() => void) | null) => void,
) {
  const stage = scope.querySelector<HTMLElement>('[data-stage]');
  const track = scope.querySelector<HTMLElement>('[data-track]');
  const pinner = scope.querySelector<HTMLElement>('[data-pinner]');
  const faces = pinner ? Array.from(pinner.querySelectorAll<HTMLElement>('[data-flip]')) : [];
  const dots = pinner ? Array.from(pinner.querySelectorAll<HTMLElement>('[data-stage-dot]')) : [];
  if (!stage || !track || !pinner || !faces.length ||
      stage.contains(document.activeElement) || stage.getBoundingClientRect().top < window.innerHeight * .6) return;

  stage.dataset.pinned = '';
  const sequence = gsap.context(() => {
    const timeline = gsap.timeline({ scrollTrigger: {
      trigger: pinner, pin: pinner, pinSpacing: false, start: 'top 12%', end: () => `+=${track.offsetHeight - pinner.offsetHeight}`,
      scrub: .2, invalidateOnRefresh: true,
    } });
    faces.forEach((face, i) => {
      timeline.set(face, { visibility: 'visible' }, i)
        .set(dots[i], { backgroundColor: '#1c1a33' }, i)
        .to(face, { rotationY: 180, duration: .26, ease: 'sine.inOut' }, i + .42)
        .to(face, { rotationY: 180, duration: .32, ease: 'none' }, i + .68);
      if (i < faces.length - 1) {
        timeline.set(face, { visibility: 'hidden' }, i + 1);
        timeline.set(dots[i], { backgroundColor: '#5a58736b' }, i + 1);
      }
    });
  }, stage);
  setPinned(true);
  let stopped = false;
  void document.fonts?.ready.then(() => { if (!stopped) ScrollTrigger.refresh(); });
  function stop() {
    if (stopped || !stage) return;
    stopped = true;
    sequence.revert();
    delete stage.dataset.pinned;
    setPinned(false);
    registerStop(null);
    ScrollTrigger.refresh();
  }
  registerStop(stop);
  return stop;
}
