import React, { useState } from 'react';
import { Narrative, Participant } from '../../types';
import { ChatBubble } from './ChatBubble';
import { CleoAvatar } from '../CleoAvatar';

interface NarrativeViewProps {
  narrative: Narrative;
  participants: Participant[];
}

export const NarrativeView: React.FC<NarrativeViewProps> = ({
  narrative,
  participants,
}) => {
  const [isPaused, setIsPaused] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const myParticipant = participants.find((p) => p.isMe);

  // Check if this is a V2 report
  const isV2 = Boolean(narrative.chapters && narrative.chapters.length > 0);

  // Extract V2 opening & pattern evidence
  const opening = narrative.opening;
  const verifiedPattern =
    narrative.patterns?.find((p) => p.id === opening?.patternId) ||
    (narrative.patterns && narrative.patterns[0]);

  const patternLine = opening?.patternLine || verifiedPattern?.line;
  const evidenceQuotes = verifiedPattern?.evidence || [];

  const formatDate = (ts: string) => {
    try {
      const d = new Date(ts);
      if (isNaN(d.getTime())) return ts;
      return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return ts;
    }
  };

  const renderChapterKindBadge = (kind: string) => {
    const k = kind.toLowerCase();
    if (k.includes('well')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EBF7EE] text-[#1E7E34] border border-[#C3E6CB]">
          What you did well
        </span>
      );
    }
    if (k.includes('conflict') || k.includes('intense')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFE0E8] text-[#CF3A26] border border-[#F5C2C7]">
          Intense moment
        </span>
      );
    }
    if (k.includes('turn') || k.includes('shift')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF3C9] text-[#B58105] border border-[#FDE68A]">
          Turning point
        </span>
      );
    }
    const label = kind.replace(/_/g, ' ');
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1EDFF] text-[#5A5873] border border-[#E7E5F0] capitalize">
        {label}
      </span>
    );
  };

  return (
    <section
      id="cleos-read"
      className="w-full max-w-[680px] mx-auto flex flex-col gap-6 sm:gap-8 scroll-mt-24"
    >
      {/* Top Bar: Cleo Avatar + "Cleo's read" + "Take a break" */}
      <div className="flex items-center justify-between pb-4 sm:pb-6 border-b border-[#E7E5F0]">
        <div className="flex items-center gap-3 sm:gap-3.5">
          <div className="scale-90 sm:scale-100">
            <CleoAvatar size={40} />
          </div>
          <h2 className="font-heading font-bold text-[22px] sm:text-[32px] text-[#1C1A33]">
            Cleo&apos;s read
          </h2>
        </div>
        {!isPaused && (
          <button
            onClick={() => setIsPaused(true)}
            className="text-xs sm:text-sm font-semibold text-[#5A5873] hover:text-[#CF3A26] underline underline-offset-4 transition-colors duration-150 p-1 no-print"
          >
            Take a break
          </button>
        )}
      </div>

      {/* Paused State */}
      {isPaused ? (
        <div className="bg-[#FFE5D6] rounded-[22px] sm:rounded-[28px] p-6 sm:p-10 flex flex-col items-start gap-4 sm:gap-5 shadow-sm no-print">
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
      ) : (
        <div className="flex flex-col gap-6 sm:gap-8">
          {/* 1. Safety Note (Appears gently at the very top of report if present) */}
          {narrative.safetyNote && (
            <div className="bg-[#FFE5D6] rounded-[18px] sm:rounded-[20px] p-4 sm:p-6 flex items-start gap-3 sm:gap-4 border border-[#FFD0B8]">
              <div className="shrink-0 mt-0.5">
                <CleoAvatar size={30} />
              </div>
              <div className="text-sm sm:text-[16px] leading-[1.6] text-[#1C1A33]">
                <strong className="font-heading font-bold block mb-1 text-[#1C1A33]">
                  A note from Cleo:
                </strong>
                {narrative.safetyNote}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* V2 NARRATIVE VIEW                                              */}
          {/* ============================================================== */}
          {isV2 ? (
            <div className="flex flex-col gap-6 sm:gap-8">
              {/* Thesis Callout (if present) */}
              {narrative.thesis && (
                <div className="p-4 sm:p-5 bg-[#F6F6F4] rounded-[18px] border-l-4 border-[#CF3A26]">
                  <span className="text-[10px] sm:text-[11px] font-bold text-[#CF3A26] uppercase tracking-wider block mb-1">
                    Central thesis
                  </span>
                  <p className="font-heading font-bold text-lg sm:text-[21px] text-[#1C1A33] leading-snug">
                    &ldquo;{narrative.thesis}&rdquo;
                  </p>
                </div>
              )}

              {/* Opening Block: Pattern line + Evidence reveal + Proof + Turn + Why you're here */}
              {opening && (
                <div className="flex flex-col gap-5 sm:gap-6 pt-1">
                  {/* Pattern line (large & prominent) */}
                  {patternLine && (
                    <div className="flex flex-col gap-3">
                      <h3 className="font-heading font-bold text-[22px] sm:text-[28px] md:text-[32px] text-[#1C1A33] leading-tight tracking-tight">
                        {patternLine}
                      </h3>

                      {/* Expandable "Why I'm saying this" button (Keyboard accessible) */}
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
                            <span>Why I&apos;m saying this</span>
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

                          {/* Evidence Reveal Drawer */}
                          {evidenceOpen && (
                            <div
                              id="evidence-drawer"
                              role="region"
                              aria-label="Evidence quotes"
                              className="mt-3 p-4 sm:p-5 bg-[#F6F6F4] border border-[#E7E5F0] rounded-[18px] flex flex-col gap-3.5 animate-in fade-in duration-150"
                            >
                              <div className="text-xs font-bold text-[#5A5873] uppercase tracking-wider">
                                Evidence from the chat ({evidenceQuotes.length} distinct moments)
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

                              <div className="flex flex-col gap-2.5 mt-1 pt-2 border-t border-[#E7E5F0]">
                                {evidenceQuotes.map((q, qIdx) => {
                                  const isMe = myParticipant ? q.sender === myParticipant.name : false;
                                  return (
                                    <div
                                      key={q.id || qIdx}
                                      className="p-3 bg-white border border-[#E7E5F0] rounded-xl flex flex-col gap-1 shadow-xs"
                                    >
                                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#5A5873]">
                                        <span className={isMe ? 'text-[#3B5BDB]' : 'text-[#F28C28]'}>
                                          {isMe ? 'You' : q.sender}
                                        </span>
                                        <span>{formatDate(q.ts)}</span>
                                      </div>
                                      <p className="text-xs sm:text-sm text-[#1C1A33] leading-relaxed font-sans">
                                        &ldquo;{q.text}&rdquo;
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Proof paragraph(s) */}
                  {opening.proof && opening.proof.length > 0 && (
                    <div className="flex flex-col gap-4 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                      {opening.proof.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>
                  )}

                  {/* The Turn */}
                  {opening.turn && (
                    <div className="p-4 sm:p-5 bg-[#F1EDFF] rounded-[18px] border-l-4 border-[#8B7FD7] text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33] font-medium">
                      {opening.turn}
                    </div>
                  )}

                  {/* Why you're here */}
                  {opening.whyYoureHere && (
                    <p className="text-[15px] sm:text-[17px] leading-[1.65] text-[#5A5873] italic">
                      {opening.whyYoureHere}
                    </p>
                  )}
                </div>
              )}

              {/* Chapters with specific titles, paragraphs, and exchange blocks */}
              {narrative.chapters?.map((chapter, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-4 pt-8 sm:pt-10 border-t border-[#E7E5F0]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading font-bold text-xl sm:text-[26px] text-[#1C1A33] leading-snug">
                      {chapter.title}
                    </h3>
                    {chapter.kind && renderChapterKindBadge(chapter.kind)}
                  </div>

                  {/* Paragraphs */}
                  <div className="flex flex-col gap-4 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                    {chapter.paragraphs.map((p, pIdx) => (
                      <p key={pIdx}>{p}</p>
                    ))}
                  </div>

                  {/* Exchange blocks */}
                  {chapter.exchanges && chapter.exchanges.length > 0 && (
                    <div className="my-2 sm:my-3 flex flex-col gap-4">
                      {chapter.exchanges.map((ex, exIdx) => (
                        <div
                          key={exIdx}
                          className="p-4 sm:p-6 bg-[#F1EDFF] rounded-[22px] sm:rounded-[28px] flex flex-col gap-2.5 sm:gap-3"
                        >
                          {/* Date chip above */}
                          <div className="bg-white px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold text-[#5A5873] border border-[#E7E5F0] self-center shadow-xs">
                            {ex.label}
                          </div>

                          {/* Messages in chronological order */}
                          {ex.messages.map((quote) => {
                            const isMe = myParticipant
                              ? quote.sender === myParticipant.name
                              : false;
                            return <ChatBubble key={quote.id} quote={quote} isMe={isMe} />;
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Closing */}
              {narrative.closing && narrative.closing.length > 0 && (
                <div className="pt-8 sm:pt-10 border-t border-[#E7E5F0] flex flex-col gap-4 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                  <div className="text-xs font-bold text-[#5A5873] uppercase tracking-wider">
                    Cleo&apos;s closing thoughts
                  </div>
                  {narrative.closing.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* ============================================================== */
            /* LEGACY V1 NARRATIVE VIEW FALLBACK                              */
            /* ============================================================== */
            <div className="flex flex-col gap-6 sm:gap-8">
              {/* Intro Paragraphs */}
              {narrative.intro && narrative.intro.length > 0 && (
                <div className="flex flex-col gap-4 sm:gap-5 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                  {narrative.intro.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              )}

              {/* Sections with Headings & WhatsApp-style quote exchanges */}
              {narrative.sections.map((section, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-3.5 sm:gap-4 pt-6 sm:pt-8 border-t border-[#E7E5F0]"
                >
                  <h3 className="font-heading font-bold text-xl sm:text-[28px] text-[#1C1A33]">
                    {section.heading}
                  </h3>

                  <div className="flex flex-col gap-4 sm:gap-5 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                    {section.paragraphs.map((p, pIdx) => (
                      <p key={pIdx}>{p}</p>
                    ))}
                  </div>

                  {/* Grouped Quote Exchange */}
                  {section.quotes && section.quotes.length > 0 && (
                    <div className="my-4 sm:my-6 p-4 sm:p-8 bg-[#F1EDFF] rounded-[22px] sm:rounded-[28px] flex flex-col gap-2.5 sm:gap-3">
                      <div className="bg-white px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold text-[#5A5873] border border-[#E7E5F0] self-center mb-2 shadow-xs">
                        {formatDate(section.quotes[0].ts)}
                      </div>
                      {section.quotes.map((quote) => {
                        const isMe = myParticipant
                          ? quote.sender === myParticipant.name
                          : false;
                        return <ChatBubble key={quote.id} quote={quote} isMe={isMe} />;
                      })}
                    </div>
                  )}
                </div>
              ))}

              {/* Closing Reflection */}
              {narrative.closing && narrative.closing.length > 0 && (
                <div className="pt-6 sm:pt-8 border-t border-[#E7E5F0] flex flex-col gap-4 sm:gap-5 text-[16px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-[#1C1A33]">
                  {narrative.closing.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
