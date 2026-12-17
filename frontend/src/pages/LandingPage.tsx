import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileCheck2, FileUp, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { tourCards as cards, tourChat as chat, tourCopy, tourNumber as number, tourStats as stats, tourTrend as trend } from '../components/landing/cinematicContent';
import aarav from '../assets/tour/aarav.svg';
import meera from '../assets/tour/meera.svg';
import './LandingPage.css';

function Trend() {
  const points = trend.map(({ closeness }, i) => [16 + i * 61, 100 - (closeness ?? 0) * .76]);
  return (
    <div className="tour-trend">
      <p>AI interpretation, not a relationship score.</p>
      <svg viewBox="0 0 336 108" aria-hidden="true">
        <path d="M16 24H321M16 62H321M16 100H321" className="tour-gridlines" />
        <polyline points={points.map(p => p.join(',')).join(' ')} className="tour-trend-line" />
        {points.map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="4" className="tour-trend-dot" />)}
      </svg>
      <div className="tour-months" aria-hidden="true">{trend.map(({ month }) => <span key={month}>{month}</span>)}</div>
      <p className="sr-only">Sample monthly AI tone reading, out of 100: {trend.map(m => `${m.month} ${m.closeness ?? 'unavailable'}`).join(', ')}.</p>
    </div>
  );
}

function CardValue({ index, back = false }: { index: number; back?: boolean }) {
  if (back) {
    if (index === 0) return <p className="tour-pair">Meera {stats.replyMedianMinutes.Meera} min · Aarav {stats.replyMedianMinutes.Aarav} min</p>;
    if (index === 1) return <p className="tour-pair">{stats.lateNightPct}% of messages</p>;
    return <p className="tour-pair tour-emoji-pair"><span>Meera {stats.topEmojis.Meera.join(' ')}</span><span>Aarav {stats.topEmojis.Aarav.join(' ')}</span></p>;
  }
  if (index === 0) return <><p className="tour-measured">Measured from the chat</p><p className="tour-total">{number.format(stats.totalMessages)}</p></>;
  if (index === 1) return <>
    <div className="tour-share" aria-hidden="true" style={{ gridTemplateColumns: `${stats.shareOfVoice.Meera}fr ${stats.shareOfVoice.Aarav}fr` }}><span /><span /></div>
    <p className="tour-pair">Meera {stats.shareOfVoice.Meera}% · Aarav {stats.shareOfVoice.Aarav}%</p>
  </>;
  return <Trend />;
}

export function LandingPage() {
  const { user } = useAuth();
  const root = useRef<HTMLDivElement>(null);
  const statsHeading = useRef<HTMLHeadingElement>(null);
  const [pinned, setPinned] = useState(false);
  const disablePin = useRef(false);
  const teardownPin = useRef<null | (() => void)>(null);

  useEffect(() => {
    if (!root.current) return;
    const scope = root.current;
    const motionAllowed = window.matchMedia('(prefers-reduced-motion: no-preference)');
    let discard = false;
    let cleanup: (() => void) | undefined;
    const load = () => {
      if (!motionAllowed.matches || cleanup) return;
      void import('../components/landing/cinematicMotion').then(({ setupCinematicMotion }) => {
        if (!discard && motionAllowed.matches && !cleanup) {
          cleanup = setupCinematicMotion(scope, () => !disablePin.current, setPinned, stop => { teardownPin.current = stop; });
        }
      }).catch(() => { /* Inline content stays available if optional animation cannot load. */ });
    };
    const onMotionChange = () => {
      if (motionAllowed.matches) load();
      else { cleanup?.(); cleanup = undefined; }
    };
    load();
    motionAllowed.addEventListener('change', onMotionChange);
    return () => {
      discard = true;
      motionAllowed.removeEventListener('change', onMotionChange);
      cleanup?.();
    };
  }, []);

  function useInlineCards(moveFocus: boolean) {
    disablePin.current = true;
    teardownPin.current?.();
    if (moveFocus) requestAnimationFrame(() => {
      statsHeading.current?.focus({ preventScroll: true });
      statsHeading.current?.scrollIntoView({ block: 'start' });
    });
  }

  return (
    <div className="cleo-tour" ref={root}>
      <section className="tour-hero" aria-labelledby="tour-heading">
        <header className="tour-nav">
          <span className="tour-wordmark">Cleo<span aria-hidden="true">.</span></span>
          <nav aria-label="Cleo"><Link to="/privacy">Privacy</Link><Link to={user ? '/dashboard' : '/login'}>{user ? 'Dashboard' : 'Log in'}</Link></nav>
        </header>
        <h1 id="tour-heading">{tourCopy.headline}</h1>
        <p className="tour-hero-sub">{tourCopy.intro}</p>
        <div className="tour-scene">
          <img className="tour-character tour-aarav" src={aarav} alt="" fetchPriority="low" width="320" height="370" />
          <img className="tour-character tour-meera" src={meera} alt="" fetchPriority="low" width="320" height="370" />
          <figure className="tour-phone">
            <figcaption>{tourCopy.caption}</figcaption>
            <ol className="tour-chat">
              {chat.map(([name, message]) => <li key={message} data-bubble><strong>{name}:</strong> {message}</li>)}
            </ol>
            <div data-typing className="tour-typing" aria-hidden="true"><i /><i /><i /></div>
          </figure>
        </div>
      </section>

      <section className="tour-stage" aria-labelledby="tour-stage-heading" data-stage>
        <h2 id="tour-stage-heading" ref={statsHeading} tabIndex={-1}>Inside the report</h2>
        <div className="tour-stage-track" data-track>
          <div className="tour-stage-pinner" data-pinner>
            <button className="tour-skip" type="button" hidden={!pinned} onClick={() => useInlineCards(true)}>Skip animation</button>
            <div className="tour-stage-visual" aria-hidden="true">
              {cards.map(([front, , back], i) => <div className="tour-flip" data-flip data-card={i} key={front}>
                <div className="tour-face tour-stat-front"><p className="tour-face-heading">{front}</p><CardValue index={i} /></div>
                <div className="tour-face tour-stat-back"><p className="tour-face-heading">{back}</p><CardValue index={i} back /></div>
              </div>)}
            </div>
            <div className="tour-stage-dots" aria-hidden="true"><i data-stage-dot /><i data-stage-dot /><i data-stage-dot /></div>
          </div>
        </div>
        <div className="tour-inline" onFocusCapture={() => { if (pinned) useInlineCards(false); }}>
          {cards.map(([front, control, back], i) => <article key={front} className="tour-stat" data-card={i}>
            <div className="tour-stat-front"><h3>{front}</h3><CardValue index={i} /></div>
            <details open className="tour-stat-back">
              <summary>{control}</summary>
              <div className="tour-back-value"><h4>{back}</h4><CardValue index={i} back /></div>
            </details>
          </article>)}
        </div>
      </section>

      <section className="tour-reading" aria-label="Cleo’s example interpretation">
        <div className="tour-thread-rule" aria-hidden="true" />
        <div className="tour-cleo-bubble" data-cleo-bubble>
          <p>Cleo · AI interpretation</p>
          <p>{tourCopy.interpretation}</p>
        </div>
      </section>

      <section className="tour-wrapped" aria-labelledby="tour-wrapped-heading">
        <h2 id="tour-wrapped-heading">Cleo Wrapped</h2>
        <p>The highlights, in one recap.</p>
        <div className="tour-cover">
          <p>Sample Wrapped</p>
          <div className="tour-cover-art" aria-hidden="true"><i /><i /><i /></div>
          <div data-wrap-shine className="tour-cover-shine" aria-hidden="true" />
          <p>Aarav &amp; Meera</p>
        </div>
      </section>

      <section className="tour-close" aria-label="Privacy and getting started">
        <div className="tour-privacy-icons" aria-hidden="true"><span><FileUp /></span><span><Sparkles /></span><span><FileCheck2 /></span></div>
        <p>{tourCopy.privacy}</p>
        <Link to={user ? '/new' : '/signup'} className="tour-cta">Start my report</Link>
        {!user && <p className="tour-account">Create an account to start.</p>}
        <footer><Link to="/privacy">Privacy policy</Link></footer>
      </section>
    </div>
  );
}
