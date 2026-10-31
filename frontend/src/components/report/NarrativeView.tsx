import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll } from 'motion/react';
import { Bookmark, Check, Copy, Heart } from 'lucide-react';
import { Narrative, Participant } from '../../types';
import { ChatBubble } from './ChatBubble';
import { CleoAvatar } from '../CleoAvatar';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_SPRING, Reveal, useHoverCapable } from '../../motion';
import { GrainOverlay } from '../GrainOverlay';
import { Sticker } from '../Sticker';
import {
  AmbientLayer,
  Burst,
  DomainMotif,
  ReactionBar,
  ToneIcon,
  useDomainTheme,
} from '../shared';

interface NarrativeViewProps {
  reportId: string;
  narrative: Narrative;
  participants: Participant[];
  /** When embedded inside LandingPage showcase, uses an inline chip bar instead of sticky + progress bar. */
  embedded?: boolean;
}

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export const NarrativeView: React.FC<NarrativeViewProps> = ({
  reportId,
  narrative,
  participants,
  embedded = false,
}) => {
  const { theme, isCalm } = useDomainTheme();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();

  const [isPaused, setIsPaused] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [copiedThesis, setCopiedThesis] = useState(false);
  const [reactions, setReactions] = useState<Record<string, string[]>>(() =>
    loadStoredJson<Record<string, string[]>>(`whatcleo_reactions_${reportId}`, {})
  );
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    loadStoredJson<string[]>(`whatcleo_bookmarks_${reportId}`, [])
  );
  const [feltExchanges, setFeltExchanges] = useState<string[]>(() =>
    loadStoredJson<string[]>(`whatcleo_felt_${reportId}`, [])
  );
  const [selectedVibe, setSelectedVibe] = useState<string | null>(() =>
    loadStoredJson<string | null>(`whatcleo_vibecheck_${reportId}`, null)
  );
  const [quipIndex, setQuipIndex] = useState<number>(-1);
  const [cleoBurstKey, setCleoBurstKey] = useState<number>(0);
  const [thesisBurstKey, setThesisBurstKey] = useState<number>(0);
  const [vibeBurstKey, setVibeBurstKey] = useState<number>(0);
  const [activeSectionId, setActiveSectionId] = useState<string>('section-opening');

  const myParticipant = participants.find((p) => p.isMe);
  const sectionRef = useRef<HTMLElement>(null);
  const sectionNodeRefs = useRef<Record<string, HTMLElement | null>>({});

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 140px', 'end end'],
  });

  const isV2 = Boolean(narrative.chapters && narrative.chapters.length > 0);
  const hasSafetyConcern = Boolean(narrative.safetyNote);

  const opening = narrative.opening;
  const verifiedPattern =
    narrative.patterns?.find((p) => p.id === opening?.patternId) ||
    (narrative.patterns && narrative.patterns[0]);

  const patternLine = opening?.patternLine || verifiedPattern?.line;
  const evidenceQuotes = verifiedPattern?.evidence || [];

  // Build ordered navigation chips for the sticky section chip row
  const navChips = useMemo(() => {
    const chips: { id: string; label: string }[] = [];
    if (isV2) {
      if (opening || narrative.thesis) {
        chips.push({ id: 'section-opening', label: 'The read' });
      }
      narrative.chapters?.forEach((ch, idx) => {
        chips.push({ id: `section-chapter-${idx}`, label: ch.title });
      });
      if (narrative.closing && narrative.closing.length > 0) {
        chips.push({ id: 'section-closing', label: 'Closing' });
      }
    } else {
      if (narrative.intro && narrative.intro.length > 0) {
        chips.push({ id: 'section-opening', label: 'Intro' });
      }
      narrative.sections.forEach((sec, idx) => {
        chips.push({ id: `section-v1-${idx}`, label: sec.heading });
      });
      if (narrative.closing && narrative.closing.length > 0) {
        chips.push({ id: 'section-closing', label: 'Closing' });
      }
    }
    return chips;
  }, [isV2, opening, narrative]);

  // Track which section is currently in view to update the active sticky chip
  useEffect(() => {
    if (isPaused || navChips.length === 0 || typeof IntersectionObserver === 'undefined') return;
    setActiveSectionId(navChips[0].id);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-section-id');
          if (id) setActiveSectionId(id);
        }
      },
      { rootMargin: '-140px 0px -55% 0px', threshold: 0.05 }
    );

    navChips.forEach((c) => {
      const node = sectionNodeRefs.current[c.id];
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [isPaused, navChips]);

  const scrollToSection = (id: string) => {
    setActiveSectionId(id);
    const el = sectionNodeRefs.current[id];
    if (el) {
      el.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  const handleToggleReaction = (sectionKey: string, emoji: string) => {
    setReactions((prev) => {
      const current = prev[sectionKey] || [];
      const nextList = current.includes(emoji)
        ? current.filter((e) => e !== emoji)
        : [...current, emoji];
      const next = { ...prev, [sectionKey]: nextList };
      try {
        localStorage.setItem(`whatcleo_reactions_${reportId}`, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleCopyThesis = async () => {
    if (!narrative.thesis) return;
    try {
      await navigator.clipboard.writeText(`"${narrative.thesis}"`);
      setCopiedThesis(true);
      window.setTimeout(() => setCopiedThesis(false), 1800);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleToggleBookmark = (secKey: string, isWarmSection: boolean) => {
    setBookmarks((prev) => {
      const adding = !prev.includes(secKey);
      const next = adding ? [...prev, secKey] : prev.filter((k) => k !== secKey);
      try {
        localStorage.setItem(`whatcleo_bookmarks_${reportId}`, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      if (adding && isWarmSection && !shouldReduceMotion) {
        setCleoBurstKey((k) => k + 1);
      }
      return next;
    });
  };

  const handleToggleFeltExchange = (exKey: string) => {
    setFeltExchanges((prev) => {
      const next = prev.includes(exKey) ? prev.filter((k) => k !== exKey) : [...prev, exKey];
      try {
        localStorage.setItem(`whatcleo_felt_${reportId}`, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSelectVibe = (optionId: string, optionCalm?: boolean) => {
    setSelectedVibe(optionId);
    try {
      localStorage.setItem(`whatcleo_vibecheck_${reportId}`, JSON.stringify(optionId));
    } catch {
      // Ignore storage errors
    }
    if (!shouldReduceMotion && !optionCalm && !hasSafetyConcern && !isCalm) {
      setVibeBurstKey((k) => k + 1);
    }
  };

  const activeQuips = hasSafetyConcern || isCalm ? theme.calmQuips : theme.cleoQuips;
  const activeQuipText = quipIndex >= 0 ? activeQuips[quipIndex % activeQuips.length] : null;
  const handleTapCleo = () => {
    setQuipIndex((prev) => (prev < 0 ? 0 : (prev + 1) % activeQuips.length));
    if (!shouldReduceMotion) {
      setCleoBurstKey((k) => k + 1);
    }
  };

  const thesisResonated = (reactions['thesis'] || []).length > 0;
  const handleToggleThesisResonate = () => {
    const nextAdding = !thesisResonated;
    handleToggleReaction('thesis', theme.reactions[0] || '✨');
    if (nextAdding && !hasSafetyConcern && !isCalm && !shouldReduceMotion) {
      setThesisBurstKey((k) => k + 1);
    }
  };

  const formatDate = (ts: string) => {
    try {
      const d = new Date(ts);
      if (isNaN(d.getTime())) return ts;
      return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return ts;
    }
  };

  const isHardChapter = (kind?: string) => {
    if (hasSafetyConcern || isCalm) return true;
    const k = (kind || '').toLowerCase();
    return k.includes('conflict') || k.includes('intense') || k.includes('hard') || k.includes('distance');
  };

  const renderChapterKindBadge = (kind: string) => {
    const k = kind.toLowerCase();
    if (k.includes('well')) {
      return (
        <Sticker seed="What you did well">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EBF7EE] text-[#1E7E34] border border-[#C3E6CB]">
            What you did well
          </span>
        </Sticker>
      );
    }
    if (k.includes('conflict') || k.includes('intense')) {
      return (
        <Sticker seed="Intense moment">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFE0E8] text-[#CF3A26] border border-[#F5C2C7]">
            Intense moment
          </span>
        </Sticker>
      );
    }
    if (k.includes('turn') || k.includes('shift')) {
      return (
        <Sticker seed="Turning point">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF3C9] text-[#B58105] border border-[#FDE68A]">
            Turning point
          </span>
        </Sticker>
      );
    }
    const label = kind.replace(/_/g, ' ');
    return (
      <Sticker seed={label}>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1EDFF] text-[#5A5873] border border-[#E7E5F0] capitalize">
          {label}
        </span>
      </Sticker>
    );
  };

  return (
    <section
      ref={sectionRef}
      id="cleos-read"
      style={{ scrollMarginTop: 'calc(var(--header-height) + 4rem)' }}
      className="w-full max-w-[680px] mx-auto flex flex-col gap-6 sm:gap-8 relative"
    >
      {/* Sticky Reading Progress + Section Chip Row */}
      {!isPaused && (
        <div
          style={embedded ? undefined : { top: 'calc(var(--header-height) + 48px)' }}
          className={
            embedded
              ? 'relative z-20 -mt-2 bg-white/95 pt-1 pb-2.5 border-b border-[#E7E5F0]/70 no-print'
              : 'sticky z-20 -mt-2 bg-white/95 backdrop-blur-sm pt-1.5 pb-2.5 border-b border-[#E7E5F0]/70 no-print'
          }
        >
          {!embedded && (
            <div
              aria-hidden="true"
              className="h-[2.5px] w-full bg-[#E7E5F0]/70 rounded-full overflow-hidden mb-2.5"
            >
              <motion.div
                className="h-full w-full bg-[#CF3A26] origin-left"
                style={{ scaleX: shouldReduceMotion ? 0 : scrollYProgress }}
              />
            </div>
          )}

          {navChips.length > 1 && (
            <nav aria-label="Cleo's read sections" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {navChips.map((chip) => {
                const isActive = activeSectionId === chip.id;
                const isChipBookmarked = bookmarks.includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => scrollToSection(chip.id)}
                    style={isActive ? { backgroundColor: theme.tint, borderColor: theme.tintBorder } : undefined}
                    className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] ${
                      isActive
                        ? 'text-[#1C1A33] border'
                        : `text-[#5A5873] bg-[#F6F6F4] border border-transparent ${
                            canHover ? 'hover:text-[#1C1A33]' : ''
                          }`
                    }`}
                  >
                    {isChipBookmarked && (
                      <Bookmark className="w-3 h-3 fill-current text-[#CF3A26]" aria-hidden="true" />
                    )}
                    <span>{chip.label}</span>
                  </button>
                );
              })}
              {bookmarks.length > 0 && (
                <span
                  style={{ backgroundColor: theme.accentSoft, borderColor: theme.tintBorder }}
                  className="shrink-0 ml-auto px-2.5 py-1 rounded-full text-[11px] font-bold text-[#1C1A33] border inline-flex items-center gap-1"
                >
                  <Bookmark className="w-3 h-3 fill-current text-[#CF3A26]" aria-hidden="true" />
                  {bookmarks.length} saved
                </span>
              )}
            </nav>
          )}
        </div>
      )}

      {/* Domain-Tinted Cleo's Read Hero Banner */}
      <Reveal distance={16}>
        <div
          style={{ backgroundColor: theme.tint, borderColor: theme.tintBorder }}
          className="relative overflow-hidden rounded-[22px] sm:rounded-[26px] border p-5 sm:p-6 flex flex-col gap-3"
        >
          <GrainOverlay />
          <AmbientLayer variant="subtle" calm={hasSafetyConcern || isCalm} />
          <Burst triggerKey={cleoBurstKey} calm={hasSafetyConcern || isCalm} />

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 sm:gap-3.5">
              <motion.button
                type="button"
                onClick={handleTapCleo}
                whileHover={canHover && !shouldReduceMotion ? { scale: 1.07, rotate: -4 } : undefined}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                transition={MOTION_SPRING}
                aria-label="Tap Cleo for a quick side note"
                title="Tap Cleo"
                className="relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] focus-visible:ring-offset-2 cursor-pointer shrink-0"
              >
                <div className="scale-95 sm:scale-100">
                  <CleoAvatar size={44} />
                </div>
              </motion.button>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-heading font-bold text-[22px] sm:text-[30px] text-[#1C1A33] leading-tight">
                    Cleo&apos;s read
                  </h2>
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/80 border border-[#1C1A33]/10">
                    <DomainMotif calm={hasSafetyConcern || isCalm} size={13} />
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#5A5873] mt-0.5 font-medium">
                  {theme.microcopy.narrativeIntro}
                </p>
              </div>
            </div>

            {!isPaused && (
              <button
                onClick={() => setIsPaused(true)}
                className="px-3 py-1.5 rounded-full bg-white/80 border border-[#1C1A33]/15 text-xs sm:text-sm font-semibold text-[#1C1A33] hover:bg-white transition-colors duration-150 shrink-0 no-print cursor-pointer"
              >
                Take a break
              </button>
            )}
          </div>

          <AnimatePresence mode="wait">
            {activeQuipText ? (
              <motion.div
                key={activeQuipText}
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -2 }}
                transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                className="relative z-10 self-start bg-white/95 border border-[#E7E5F0] bubble-in px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1C1A33] shadow-2xs"
              >
                {activeQuipText}
              </motion.div>
            ) : (
              <div className="relative z-10 text-[11px] font-semibold text-[#5A5873]/80 no-print">
                Tip: tap Cleo&apos;s icon, react under any section, or bookmark moments you want to remember.
              </div>
            )}
          </AnimatePresence>
        </div>
      </Reveal>

      {/* Paused State */}
      {isPaused ? (
        <motion.div
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION_DURATIONS.base, ease: MOTION_EASE }}
          className="relative overflow-hidden bg-[#FFE5D6] rounded-[22px] sm:rounded-[28px] p-6 sm:p-10 flex flex-col items-start gap-4 sm:gap-5 shadow-sm no-print"
        >
          <GrainOverlay />
          <div className="relative z-10 flex flex-col items-start gap-4 sm:gap-5">
            <CleoAvatar size={44} />
            <h3 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">
              Reading paused
            </h3>
            <p className="text-base sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33] font-medium">
              Taking in old conversations can bring up a lot. Take all the time you need.
            </p>
            <button
              onClick={() => setIsPaused(false)}
              className="w-full sm:w-auto mt-2 min-h-[48px] px-7 py-2.5 bg-white border-[1.5px] border-[#1C1A33] text-[#1C1A33] font-semibold text-base rounded-full hover:bg-[#F1EDFF] transition-colors duration-150 flex items-center justify-center cursor-pointer"
            >
              Continue reading
            </button>
          </div>
        </motion.div>
      ) : (
        <div className="flex flex-col gap-6 sm:gap-8">
          {/* 1. Safety Note */}
          {narrative.safetyNote && (
            <Reveal distance={16}>
              <div className="relative overflow-hidden bg-[#FFE5D6] rounded-[18px] sm:rounded-[20px] p-4 sm:p-6 flex items-start gap-3 sm:gap-4 border border-[#FFD0B8]">
                <GrainOverlay />
                <div className="relative z-10 shrink-0 mt-0.5">
                  <CleoAvatar size={30} />
                </div>
                <div className="relative z-10 text-sm sm:text-[16px] leading-[1.6] text-[#1C1A33]">
                  <strong className="font-heading font-bold block mb-1 text-[#1C1A33]">
                    A note from Cleo:
                  </strong>
                  {narrative.safetyNote}
                </div>
              </div>
            </Reveal>
          )}

          {/* ============================================================== */}
          {/* V2 NARRATIVE VIEW                                              */}
          {/* ============================================================== */}
          {isV2 ? (
            <div className="flex flex-col gap-6 sm:gap-8">
              {/* Domain-Themed Thesis Spotlight Card */}
              {narrative.thesis && (
                <Reveal distance={18} duration={MOTION_DURATIONS.slow}>
                  <div
                    style={{
                      backgroundColor: hasSafetyConcern || isCalm ? '#F6F6F4' : theme.accentSoft,
                      borderLeftColor: hasSafetyConcern || isCalm ? '#6D63B5' : theme.accent,
                      borderColor: hasSafetyConcern || isCalm ? '#E7E5F0' : theme.tintBorder,
                    }}
                    className="relative overflow-hidden p-5 sm:p-6 rounded-[20px] border border-l-4"
                  >
                    <GrainOverlay />
                    <AmbientLayer variant="subtle" calm={hasSafetyConcern || isCalm} />
                    <Burst triggerKey={thesisBurstKey} calm={hasSafetyConcern || isCalm} />

                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span
                        style={{ color: hasSafetyConcern || isCalm ? '#5A5873' : theme.accent }}
                        className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider"
                      >
                        <DomainMotif calm={hasSafetyConcern || isCalm} size={12} />
                        Central thesis
                      </span>
                      <div className="flex items-center gap-1.5 no-print">
                        <motion.button
                          type="button"
                          onClick={handleToggleThesisResonate}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                          style={
                            thesisResonated
                              ? { backgroundColor: theme.tint, borderColor: theme.tintBorder }
                              : undefined
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] ${
                            thesisResonated
                              ? 'text-[#1C1A33]'
                              : `border-[#E7E5F0] bg-white text-[#5A5873] ${
                                  canHover ? 'hover:text-[#1C1A33]' : ''
                                }`
                          }`}
                        >
                          <span>{theme.reactions[0] || '✨'}</span>
                          <span>{thesisResonated ? 'Felt this' : 'Resonates'}</span>
                        </motion.button>

                        <button
                          type="button"
                          onClick={handleCopyThesis}
                          aria-label="Copy central thesis quote"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-[#E7E5F0] bg-white text-[#5A5873] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] cursor-pointer ${
                            canHover ? 'hover:text-[#1C1A33] hover:bg-[#F1EDFF]' : ''
                          }`}
                        >
                          {copiedThesis ? (
                            <>
                              <Check className="w-3 h-3 text-[#1F7A4D]" aria-hidden="true" />
                              <span className="text-[#1F7A4D]">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy quote</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <p className="relative z-10 font-heading font-bold text-lg sm:text-[21px] text-[#1C1A33] leading-snug">
                      &ldquo;{narrative.thesis}&rdquo;
                    </p>
                  </div>
                </Reveal>
              )}

              {/* Opening Block */}
              {opening && (
                <div
                  ref={(el) => {
                    sectionNodeRefs.current['section-opening'] = el;
                  }}
                  data-section-id="section-opening"
                  style={{ scrollMarginTop: 'calc(var(--header-height) + 7rem)' }}
                >
                  <Reveal distance={18} delay={0.05}>
                    <div className="flex flex-col gap-5 sm:gap-6 pt-1">
                      {patternLine && (
                        <div className="flex flex-col gap-3">
                          <h3 className="font-heading font-bold text-[22px] sm:text-[28px] md:text-[32px] text-[#1C1A33] leading-tight tracking-tight">
                            {patternLine}
                          </h3>

                          {evidenceQuotes.length > 0 && (
                            <div className="mt-1">
                              <button
                                type="button"
                                onClick={() => setEvidenceOpen((prev) => !prev)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setEvidenceOpen((prev) => !prev);
                                  }
                                }}
                                aria-expanded={evidenceOpen}
                                aria-controls="evidence-drawer"
                                className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#CF3A26] hover:text-[#B32F1D] focus:outline-hidden focus:ring-2 focus:ring-[#CF3A26]/30 rounded-lg px-2.5 py-1.5 -ml-2 transition-colors cursor-pointer select-none"
                              >
                                <span>Show me the receipts</span>
                                <span className="text-[11px] bg-[#FFE0E8] px-2 py-0.5 rounded-full font-bold">
                                  {evidenceQuotes.length} moments
                                </span>
                                <svg
                                  className={`w-4 h-4 transition-transform duration-200 ${
                                    evidenceOpen ? 'rotate-180' : ''
                                  }`}
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                  strokeWidth="2.5"
                                >
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                </svg>
                              </button>

                              <AnimatePresence>
                                {evidenceOpen && (
                                  <motion.div
                                    id="evidence-drawer"
                                    role="region"
                                    aria-label="Evidence quotes"
                                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                                    transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                                    className="mt-3 p-4 sm:p-5 bg-[#F6F6F4] border border-[#E7E5F0] rounded-[18px] flex flex-col gap-3.5"
                                  >
                                    <div className="text-xs font-bold text-[#5A5873] uppercase tracking-wider">
                                      Receipts from the chat ({evidenceQuotes.length} distinct moments)
                                    </div>

                                    {verifiedPattern?.looksLike && (
                                      <p className="text-xs sm:text-sm text-[#1C1A33] font-medium leading-relaxed">
                                        <strong>What it looks like:</strong> {verifiedPattern.looksLike}
                                      </p>
                                    )}
                                    {verifiedPattern?.protectsFrom && (
                                      <p className="text-xs sm:text-sm text-[#5A5873] italic leading-relaxed">
                                        <strong>My read:</strong> {verifiedPattern.protectsFrom}
                                      </p>
                                    )}

                                    <div
                                      style={{ backgroundColor: theme.bubbleTint }}
                                      className="p-3.5 sm:p-4 rounded-[18px] flex flex-col gap-2.5 mt-1"
                                    >
                                      {evidenceQuotes.map((q, qIdx) => {
                                        const isMe = myParticipant ? q.sender === myParticipant.name : false;
                                        return (
                                          <div key={q.id || qIdx} className="flex flex-col gap-1">
                                            <span className="self-center bg-white px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-[#5A5873] border border-[#E7E5F0]">
                                              {formatDate(q.ts)}
                                            </span>
                                            <ChatBubble quote={q} isMe={isMe} delay={qIdx * 0.05} />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          )}
                        </div>
                      )}

                      {opening.proof && opening.proof.length > 0 && (
                        <div className="flex flex-col gap-4 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                          {opening.proof.map((p, i) => (
                            <p key={i}>{p}</p>
                          ))}
                        </div>
                      )}

                      {opening.turn && (
                        <div
                          style={{
                            backgroundColor: hasSafetyConcern || isCalm ? '#F1EDFF' : theme.bubbleTint,
                            borderLeftColor: hasSafetyConcern || isCalm ? '#8B7FD7' : theme.accent,
                          }}
                          className="p-4 sm:p-5 rounded-[18px] border-l-4 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33] font-medium"
                        >
                          {opening.turn}
                        </div>
                      )}

                      {opening.whyYoureHere && (
                        <p className="text-[15px] sm:text-[17px] leading-[1.65] text-[#5A5873] italic">
                          {opening.whyYoureHere}
                        </p>
                      )}

                      <ReactionBar
                        sectionKey="opening"
                        selectedEmojis={reactions['opening'] || []}
                        onToggle={handleToggleReaction}
                        isWarm={!hasSafetyConcern && !isCalm}
                      />
                    </div>
                  </Reveal>
                </div>
              )}

              {/* Chapters with Domain Surfaces, Bookmark Highlights, Dividers & ReactionBar */}
              {narrative.chapters?.map((chapter, idx) => {
                const secId = `section-chapter-${idx}`;
                const hardSection = isHardChapter(chapter.kind);
                const isBookmarked = bookmarks.includes(secId);

                return (
                  <div
                    key={idx}
                    ref={(el) => {
                      sectionNodeRefs.current[secId] = el;
                    }}
                    data-section-id={secId}
                    style={{ scrollMarginTop: 'calc(var(--header-height) + 7rem)' }}
                  >
                    {/* Domain Motif Divider */}
                    <div aria-hidden="true" className="flex items-center gap-3 pb-6 sm:pb-7">
                      <div className="h-px flex-1 bg-[#E7E5F0]" />
                      <span
                        style={{ backgroundColor: hardSection ? '#F6F6F4' : theme.accentSoft }}
                        className="w-7 h-7 rounded-full border border-[#E7E5F0] inline-flex items-center justify-center"
                      >
                        {hardSection ? (
                          <ToneIcon tone={42} size={13} />
                        ) : (
                          <DomainMotif size={13} />
                        )}
                      </span>
                      <div className="h-px flex-1 bg-[#E7E5F0]" />
                    </div>

                    <Reveal distance={18} delay={0.04}>
                      <motion.div
                        whileHover={canHover && !shouldReduceMotion ? { y: -2 } : undefined}
                        transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                        style={{
                          backgroundColor: hardSection
                            ? '#FFFFFF'
                            : isBookmarked
                            ? theme.accentSoft
                            : '#FFFFFF',
                          borderColor: isBookmarked
                            ? theme.tintBorder
                            : hardSection
                            ? '#E7E5F0'
                            : theme.tintBorder,
                        }}
                        className="relative overflow-hidden rounded-[22px] border p-5 sm:p-7 flex flex-col gap-4 transition-colors duration-200"
                      >
                        {!hardSection && <GrainOverlay />}

                        <div className="relative z-10 flex flex-wrap items-start justify-between gap-2.5">
                          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                            <h3 className="font-heading font-bold text-xl sm:text-[26px] text-[#1C1A33] leading-snug">
                              {chapter.title}
                            </h3>
                            {chapter.kind && renderChapterKindBadge(chapter.kind)}
                          </div>

                          <div className="flex items-center gap-2 shrink-0 no-print">
                            {isBookmarked && (
                              <Sticker seed={secId}>
                                <span
                                  style={{ backgroundColor: theme.tint, borderColor: theme.tintBorder }}
                                  className="px-2 py-0.5 rounded-full text-[10px] font-bold text-[#1C1A33] border"
                                >
                                  Saved ✨
                                </span>
                              </Sticker>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleBookmark(secId, !hardSection)}
                              aria-pressed={isBookmarked}
                              aria-label={isBookmarked ? 'Remove saved highlight' : 'Save this chapter highlight'}
                              className={`min-h-[32px] px-2.5 py-1 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] ${
                                isBookmarked
                                  ? 'bg-[#1C1A33] text-white border-[#1C1A33]'
                                  : `bg-white border-[#E7E5F0] text-[#5A5873] ${
                                      canHover ? 'hover:text-[#1C1A33]' : ''
                                    }`
                              }`}
                            >
                              <Bookmark
                                className={`w-3 h-3 ${isBookmarked ? 'fill-current' : ''}`}
                                aria-hidden="true"
                              />
                              <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="relative z-10 flex flex-col gap-4 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                          {chapter.paragraphs.map((p, pIdx) => (
                            <p key={pIdx}>{p}</p>
                          ))}
                        </div>

                        {chapter.exchanges && chapter.exchanges.length > 0 && (
                          <div className="relative z-10 my-1 sm:my-2 flex flex-col gap-4">
                            {chapter.exchanges.map((ex, exIdx) => {
                              const exKey = `${secId}-ex-${exIdx}`;
                              const isFelt = feltExchanges.includes(exKey);
                              return (
                                <div
                                  key={exIdx}
                                  style={{
                                    backgroundColor: hardSection ? '#F6F6F4' : theme.bubbleTint,
                                  }}
                                  className="p-4 sm:p-6 rounded-[22px] sm:rounded-[26px] border border-[#E7E5F0]/80 flex flex-col gap-2.5 sm:gap-3"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="w-6 shrink-0" aria-hidden="true" />
                                    <div className="bg-white px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold text-[#5A5873] border border-[#E7E5F0] shadow-xs">
                                      {ex.label}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleFeltExchange(exKey)}
                                      aria-pressed={isFelt}
                                      aria-label="Mark exchange as memorable"
                                      className={`min-h-[28px] px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors inline-flex items-center gap-1 no-print cursor-pointer ${
                                        isFelt
                                          ? 'bg-white border-[#CF3A26]/40 text-[#CF3A26]'
                                          : 'bg-white/80 border-[#E7E5F0] text-[#5A5873] hover:text-[#1C1A33]'
                                      }`}
                                    >
                                      {hardSection ? (
                                        <ToneIcon tone={42} size={11} />
                                      ) : (
                                        <Heart
                                          className={`w-3 h-3 ${isFelt ? 'fill-current' : ''}`}
                                          aria-hidden="true"
                                        />
                                      )}
                                      <span>{isFelt ? 'Marked' : 'Mark'}</span>
                                    </button>
                                  </div>

                                  {ex.messages.map((quote, qIdx) => {
                                    const isMe = myParticipant
                                      ? quote.sender === myParticipant.name
                                      : false;
                                    return <ChatBubble key={quote.id} quote={quote} isMe={isMe} delay={qIdx * 0.05} />;
                                  })}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="relative z-10">
                          <ReactionBar
                            sectionKey={`chapter-${idx}`}
                            selectedEmojis={reactions[`chapter-${idx}`] || []}
                            onToggle={handleToggleReaction}
                            isWarm={!hardSection}
                          />
                        </div>
                      </motion.div>
                    </Reveal>
                  </div>
                );
              })}

              {/* Domain-Themed Closing Card + Interactive Vibe Check */}
              {narrative.closing && narrative.closing.length > 0 && (
                <div
                  ref={(el) => {
                    sectionNodeRefs.current['section-closing'] = el;
                  }}
                  data-section-id="section-closing"
                  style={{ scrollMarginTop: 'calc(var(--header-height) + 7rem)' }}
                >
                  <Reveal distance={18}>
                    <div
                      style={{
                        backgroundColor: hasSafetyConcern || isCalm ? '#F6F6F4' : theme.tint,
                        borderColor: hasSafetyConcern || isCalm ? '#E7E5F0' : theme.tintBorder,
                      }}
                      className="relative overflow-hidden rounded-[22px] sm:rounded-[26px] border p-5 sm:p-8 flex flex-col gap-4 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]"
                    >
                      <GrainOverlay />
                      <AmbientLayer variant="subtle" calm={hasSafetyConcern || isCalm} />
                      <Burst triggerKey={vibeBurstKey} calm={hasSafetyConcern || isCalm} />

                      <div className="relative z-10 flex items-center gap-2 text-xs font-bold text-[#5A5873] uppercase tracking-wider">
                        <DomainMotif calm={hasSafetyConcern || isCalm} size={13} />
                        <span>Cleo&apos;s closing thoughts</span>
                      </div>

                      <div className="relative z-10 flex flex-col gap-4">
                        {narrative.closing.map((para, i) => (
                          <p key={i}>{para}</p>
                        ))}
                      </div>

                      <div className="relative z-10">
                        <ReactionBar
                          sectionKey="closing"
                          selectedEmojis={reactions['closing'] || []}
                          onToggle={handleToggleReaction}
                          isWarm={!hasSafetyConcern && !isCalm}
                        />
                      </div>

                      {/* Interactive Vibe Check */}
                      <div className="relative z-10 mt-2 pt-4 border-t border-[#1C1A33]/10 flex flex-col gap-2.5 no-print">
                        <div className="text-xs font-bold text-[#1C1A33]">
                          {theme.vibeCheck.prompt}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {theme.vibeCheck.options.map((opt) => {
                            const isChosen = selectedVibe === opt.id;
                            return (
                              <motion.button
                                key={opt.id}
                                type="button"
                                onClick={() => handleSelectVibe(opt.id, opt.calm)}
                                aria-pressed={isChosen}
                                whileHover={canHover && !shouldReduceMotion ? { y: -1 } : undefined}
                                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                                transition={MOTION_SPRING}
                                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] ${
                                  isChosen
                                    ? 'bg-[#1C1A33] text-white border-[#1C1A33]'
                                    : 'bg-white/90 border-[#1C1A33]/15 text-[#1C1A33] hover:bg-white'
                                }`}
                              >
                                {opt.label}
                              </motion.button>
                            );
                          })}
                        </div>
                        <AnimatePresence mode="wait">
                          {selectedVibe && (
                            <motion.div
                              key={selectedVibe}
                              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                              className="text-xs sm:text-sm font-medium text-[#1C1A33] bg-white/85 border border-[#E7E5F0] rounded-xl px-3.5 py-2.5 self-start"
                            >
                              {theme.vibeCheck.options.find((o) => o.id === selectedVibe)?.reply}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </Reveal>
                </div>
              )}
            </div>
          ) : (
            /* ============================================================== */
            /* LEGACY V1 NARRATIVE VIEW FALLBACK                              */
            /* ============================================================== */
            <div className="flex flex-col gap-6 sm:gap-8">
              {narrative.intro && narrative.intro.length > 0 && (
                <div
                  ref={(el) => {
                    sectionNodeRefs.current['section-opening'] = el;
                  }}
                  data-section-id="section-opening"
                  style={{ scrollMarginTop: 'calc(var(--header-height) + 7rem)' }}
                >
                  <Reveal distance={16}>
                    <div className="flex flex-col gap-4 sm:gap-5 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                      {narrative.intro.map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                      <ReactionBar
                        sectionKey="v1-intro"
                        selectedEmojis={reactions['v1-intro'] || []}
                        onToggle={handleToggleReaction}
                        isWarm={!hasSafetyConcern && !isCalm}
                      />
                    </div>
                  </Reveal>
                </div>
              )}

              {narrative.sections.map((section, idx) => {
                const secId = `section-v1-${idx}`;
                return (
                  <div
                    key={idx}
                    ref={(el) => {
                      sectionNodeRefs.current[secId] = el;
                    }}
                    data-section-id={secId}
                    style={{ scrollMarginTop: 'calc(var(--header-height) + 7rem)' }}
                  >
                    <Reveal distance={18}>
                      <div className="flex flex-col gap-3.5 sm:gap-4 pt-6 sm:pt-8 border-t border-[#E7E5F0]">
                        <h3 className="font-heading font-bold text-xl sm:text-[28px] text-[#1C1A33]">
                          {section.heading}
                        </h3>

                        <div className="flex flex-col gap-4 sm:gap-5 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                          {section.paragraphs.map((p, pIdx) => (
                            <p key={pIdx}>{p}</p>
                          ))}
                        </div>

                        {section.quotes && section.quotes.length > 0 && (
                          <div className="my-4 sm:my-6 p-4 sm:p-8 bg-[#F1EDFF] rounded-[22px] sm:rounded-[28px] flex flex-col gap-2.5 sm:gap-3">
                            <div className="bg-white px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold text-[#5A5873] border border-[#E7E5F0] self-center mb-2 shadow-xs">
                              {formatDate(section.quotes[0].ts)}
                            </div>
                            {section.quotes.map((quote, qIdx) => {
                              const isMe = myParticipant
                                ? quote.sender === myParticipant.name
                                : false;
                              return <ChatBubble key={quote.id} quote={quote} isMe={isMe} delay={qIdx * 0.05} />;
                            })}
                          </div>
                        )}

                        <ReactionBar
                          sectionKey={`v1-section-${idx}`}
                          selectedEmojis={reactions[`v1-section-${idx}`] || []}
                          onToggle={handleToggleReaction}
                          isWarm={!hasSafetyConcern && !isCalm}
                        />
                      </div>
                    </Reveal>
                  </div>
                );
              })}

              {narrative.closing && narrative.closing.length > 0 && (
                <div
                  ref={(el) => {
                    sectionNodeRefs.current['section-closing'] = el;
                  }}
                  data-section-id="section-closing"
                  style={{ scrollMarginTop: 'calc(var(--header-height) + 7rem)' }}
                >
                  <Reveal distance={18}>
                    <div className="pt-6 sm:pt-8 border-t border-[#E7E5F0] flex flex-col gap-4 sm:gap-5 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                      {narrative.closing.map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                      <ReactionBar
                        sectionKey="closing"
                        selectedEmojis={reactions['closing'] || []}
                        onToggle={handleToggleReaction}
                        isWarm={!hasSafetyConcern && !isCalm}
                      />
                    </div>
                  </Reveal>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
