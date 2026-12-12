import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { api, ApiRequestError } from '../lib/api';
import { Report, ChatType } from '../types';
import { StatsDashboard } from '../components/report/StatsDashboard';
import { MonthlyEvolution } from '../components/report/MonthlyEvolution';
import { NarrativeView } from '../components/report/NarrativeView';
import { formatDateRange } from '../utils/formatters';
import { GrainOverlay } from '../components/GrainOverlay';
import { Sticker } from '../components/Sticker';
import { AmbientLayer, Burst, DomainTheme } from '../components/shared';
import { getDomainTheme } from '../theme/domainThemes';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_SPRING } from '../motion';
import { WrappedShareModal } from '../wrapped/WrappedShareModal';

type ReportTab = 'stats' | 'monthly' | 'narrative';

const TAB_TO_HASH: Record<ReportTab, string> = {
  stats: '#stats',
  monthly: '#over-time',
  narrative: '#cleos-read',
};

function parseHashToTab(hash: string): ReportTab {
  if (hash === '#over-time') return 'monthly';
  if (hash === '#cleos-read') return 'narrative';
  return 'stats';
}

function checkIsFirstVisit(reportId: string, justFinished: boolean): boolean {
  if (justFinished) return true;
  try {
    const key = `whatcleo_seen_report_${reportId}`;
    const seen = localStorage.getItem(key);
    return !seen;
  } catch {
    return false;
  }
}

function markReportSeen(reportId: string): void {
  try {
    localStorage.setItem(`whatcleo_seen_report_${reportId}`, '1');
  } catch {
    // Ignore storage failures safely
  }
}

export const ReportPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  const justFinished = Boolean(
    (location.state as { justFinished?: boolean } | null)?.justFinished
  );

  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ReportTab>(() =>
    parseHashToTab(typeof window !== 'undefined' ? window.location.hash : '')
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showWrappedShareModal, setShowWrappedShareModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isFirstOpen, setIsFirstOpen] = useState<boolean>(false);
  const [headerBurstActive, setHeaderBurstActive] = useState<boolean>(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const tabButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const scrollByTabRef = useRef<Record<ReportTab, number>>({
    stats: 0,
    monthly: 0,
    narrative: 0,
  });

  // Clear route state once read
  useEffect(() => {
    if (justFinished) {
      window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
    }
  }, [justFinished]);

  // Sync URL hash changes (back/forward or manual hash edits)
  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(parseHashToTab(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!id) return;

    async function loadReport() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await api.getReport(id!);
        if (data.status === 'processing' || data.status === 'queued') {
          navigate(`/processing/${id}`, { replace: true });
          return;
        }
        setReport(data);

        const firstVisit = checkIsFirstVisit(id!, justFinished);
        setIsFirstOpen(firstVisit);
        if (firstVisit) {
          markReportSeen(id!);
          if (!shouldReduceMotion) {
            window.setTimeout(() => setHeaderBurstActive(true), 320);
          }
        }
      } catch (err: any) {
        if (err instanceof ApiRequestError && err.status === 404) {
          setErrorMsg('Report nahi mili. Either it was deleted, or it lives on another account.');
        } else {
          setErrorMsg(err.message || 'Could not load report.');
        }
      } finally {
        setLoading(false);
      }
    }

    loadReport();
  }, [id, navigate, justFinished, shouldReduceMotion]);

  const switchTab = (nextTab: ReportTab) => {
    if (nextTab === activeTab) return;
    scrollByTabRef.current[activeTab] = window.scrollY;
    setActiveTab(nextTab);
    const targetHash = TAB_TO_HASH[nextTab];
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
    const savedScroll = scrollByTabRef.current[nextTab] ?? 0;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: savedScroll, behavior: 'auto' });
    });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number, tabsCount: number) => {
    const order: ReportTab[] = ['stats', 'monthly', 'narrative'];
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextIdx = (idx + 1) % tabsCount;
      switchTab(order[nextIdx]);
      tabButtonRefs.current[nextIdx]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevIdx = (idx - 1 + tabsCount) % tabsCount;
      switchTab(order[prevIdx]);
      tabButtonRefs.current[prevIdx]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      switchTab(order[0]);
      tabButtonRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = tabsCount - 1;
      switchTab(order[last]);
      tabButtonRefs.current[last]?.focus();
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    setIsDeleting(true);
    try {
      await api.deleteReport(id);
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      alert(err.message || 'Failed to delete report.');
      setIsDeleting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const isCalmReport = useMemo(() => {
    if (!report) return false;
    if (report.narrative?.safetyNote) return true;
    const toneNums: number[] = [];
    report.periods?.forEach((p) => {
      if (typeof p.tone === 'number') toneNums.push(p.tone);
    });
    if (toneNums.length === 0) {
      report.monthly?.forEach((m) => {
        if (typeof m.closeness === 'number') toneNums.push(m.closeness);
      });
    }
    if (toneNums.length === 0) return false;
    const avg = toneNums.reduce((a, b) => a + b, 0) / toneNums.length;
    return avg < 48;
  }, [report]);

  const theme = getDomainTheme(report?.chatType);

  const getChatTypeChip = (type?: ChatType) => {
    switch (type) {
      case 'romance':
        return (
          <Sticker seed="Romance">
            <span className="inline-flex items-center px-2.5 sm:px-3 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-white/85 border border-[#1C1A33]/10 text-[#1C1A33] shrink-0">
              Romance
            </span>
          </Sticker>
        );
      case 'group':
        return (
          <Sticker seed="Student group">
            <span className="inline-flex items-center px-2.5 sm:px-3 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-white/85 border border-[#1C1A33]/10 text-[#1C1A33] shrink-0">
              Student group
            </span>
          </Sticker>
        );
      case 'friends':
      default:
        return (
          <Sticker seed="Friends">
            <span className="inline-flex items-center px-2.5 sm:px-3 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-white/85 border border-[#1C1A33]/10 text-[#1C1A33] shrink-0">
              Friends
            </span>
          </Sticker>
        );
    }
  };

  if (loading) {
    return (
      <div className="w-full max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col gap-5 sm:gap-6 animate-pulse">
        <div className="h-10 sm:h-12 bg-[#E9E3FF] rounded-[18px] sm:rounded-[20px] w-3/4 sm:w-2/3"></div>
        <div className="h-5 sm:h-6 bg-[#F1EDFF] rounded-lg w-1/2 sm:w-1/3"></div>
        <div className="h-56 sm:h-64 bg-[#F6F6F4] rounded-[22px] sm:rounded-[28px] mt-4"></div>
      </div>
    );
  }

  if (errorMsg || !report) {
    return (
      <div className="w-full max-w-[500px] mx-auto py-16 sm:py-20 px-4 text-center flex flex-col items-center gap-4">
        <h1 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">Unable to load report</h1>
        <p className="text-sm sm:text-base text-[#5A5873]">{errorMsg}</p>
        <Link
          to="/dashboard"
          className="btn-chunky-coral w-full sm:w-auto min-h-[48px] px-7 py-3 bg-[#CF3A26] text-white font-semibold text-base rounded-full inline-flex items-center justify-center hover:bg-[#B32F1D] transition-colors"
        >
          Return to reports
        </Link>
      </div>
    );
  }

  const participantsText =
    report.participants?.map((p) => p.name).join(' and ') || 'Aarav and Meera';

  const dateRangeText = report.dateRange
    ? formatDateRange(report.dateRange.start, report.dateRange.end)
    : '13 Jul to 25 Dec 2024';

  const tabs: { key: ReportTab; label: string; panelId: string }[] = [
    { key: 'stats', label: 'Stats', panelId: 'panel-stats' },
    {
      key: 'monthly',
      label: report.periods && report.periods.length > 0 ? 'Over time' : 'Month by month',
      panelId: 'panel-monthly',
    },
    { key: 'narrative', label: "Cleo's read", panelId: 'panel-narrative' },
  ];

  const hasOverTime = Boolean(
    (report.periods && report.periods.length > 0) || (report.monthly && report.monthly.length > 0)
  );

  return (
    <DomainTheme domain={report.chatType} calm={isCalmReport}>
      <div className="w-full flex flex-col overflow-x-hidden">
        {/* Domain-tinted Header with AmbientLayer & First-Open Sequence */}
        <header
          style={{ backgroundColor: theme.tint }}
          className="relative z-40 w-full border-b border-[#E7E5F0] py-6 sm:py-10 md:py-12"
        >
          <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
            <GrainOverlay />
            <AmbientLayer calm={isCalmReport} />
          </div>
          <div className="relative z-10 max-w-[1100px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6">
            <div className="relative">
              <Burst
                active={headerBurstActive}
                calm={isCalmReport}
                className="top-2"
              />

              <motion.div
                initial={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : isFirstOpen
                    ? { opacity: 0, y: 14 }
                    : { opacity: 0 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: shouldReduceMotion ? 0.18 : isFirstOpen ? MOTION_DURATIONS.base : 0.2,
                  ease: MOTION_EASE,
                }}
                className="flex flex-wrap items-center gap-2 sm:gap-3 mb-1.5 sm:mb-2"
              >
                <h1 className="font-heading font-bold text-[24px] xs:text-[28px] sm:text-[36px] md:text-[42px] text-[#1C1A33] tracking-tight leading-tight">
                  {report.title || participantsText}
                </h1>
                {getChatTypeChip(report.chatType)}
              </motion.div>

              <motion.p
                initial={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : isFirstOpen
                    ? { opacity: 0, y: 10 }
                    : { opacity: 0 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: shouldReduceMotion ? 0.18 : MOTION_DURATIONS.base,
                  delay: shouldReduceMotion ? 0 : isFirstOpen ? 0.14 : 0.04,
                  ease: MOTION_EASE,
                }}
                className="text-xs sm:text-sm md:text-base text-[#5A5873] font-medium"
              >
                {participantsText} · {dateRangeText}
              </motion.p>
            </div>

            {/* Actions: Play Wrapped, Print and ... menu */}
            <div className="flex items-center gap-2 sm:gap-3 no-print shrink-0 self-end sm:self-auto">
              <Link
                to={`/reports/${report.id}/wrapped`}
                onClick={() => {
                  if (typeof document !== 'undefined' && !document.fullscreenElement) {
                    document.documentElement.requestFullscreen?.().catch(() => {});
                  }
                }}
                className="btn-chunky-coral min-h-[40px] sm:min-h-[44px] px-4 sm:px-5 py-1.5 bg-[#CF3A26] hover:bg-[#B32F1D] rounded-full text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center transition-colors"
              >
                Play Wrapped
              </Link>

              <button
                onClick={handlePrint}
                className="min-h-[40px] sm:min-h-[44px] px-4 sm:px-5 py-1.5 bg-white border-[1.5px] border-[#1C1A33] rounded-full text-xs sm:text-sm font-semibold text-[#1C1A33] hover:bg-[#F1EDFF] transition-colors"
              >
                Print
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label="More options"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="min-h-[40px] sm:min-h-[44px] min-w-[40px] sm:min-w-[44px] px-2.5 sm:px-3 py-1.5 bg-white border-[1.5px] border-[#1C1A33] rounded-full text-sm sm:text-base font-bold text-[#1C1A33] hover:bg-[#F1EDFF] transition-colors flex items-center justify-center"
                >
                  ···
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-48 bg-white border border-[#E7E5F0] rounded-xl shadow-[0_8px_24px_rgba(28,26,51,0.08)] py-1.5 z-50"
                  >
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setShowWrappedShareModal(true);
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1C1A33] hover:bg-[#F1EDFF] transition-colors"
                    >
                      Wrapped link
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setShowDeleteModal(true);
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#B42318] hover:bg-[#FFE0E8] transition-colors"
                    >
                      Delete report
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Sticky Tab Nav: Offset cleanly by --header-height, hash-backed, keyboard accessible */}
        <nav
          aria-label="Report sections"
          style={{ top: 'var(--header-height)' }}
          className="sticky bg-white/95 backdrop-blur-sm z-30 border-b border-[#E7E5F0] no-print"
        >
          <div
            role="tablist"
            className="max-w-[1100px] mx-auto px-2 sm:px-6 flex items-center justify-between sm:justify-start sm:gap-8"
          >
            {tabs.map((tab, idx) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => {
                    tabButtonRefs.current[idx] = el;
                  }}
                  role="tab"
                  id={`tab-${tab.key}`}
                  aria-selected={isActive}
                  aria-controls={tab.panelId}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => switchTab(tab.key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx, tabs.length)}
                  className={`flex-1 sm:flex-none text-center py-3 sm:py-3.5 px-2 text-xs xs:text-sm sm:text-base font-semibold transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] rounded-t-md ${
                    isActive ? 'text-[#1C1A33]' : 'text-[#5A5873] hover:text-[#1C1A33]'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <motion.span
                      layoutId="report-tab-indicator"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                      style={{ backgroundColor: isCalmReport ? '#6D63B5' : theme.accent }}
                      className="absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Main Content: Cross-fade active tab on screen; show all in print */}
        <main className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6 sm:py-10 md:py-14 w-full flex flex-col gap-8 sm:gap-12">
          <AnimatePresence mode="wait">
            {activeTab === 'stats' && report.stats && (
              <motion.div
                key="tab-stats"
                role="tabpanel"
                id="panel-stats"
                aria-labelledby="tab-stats"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: MOTION_EASE }}
                className="print:hidden"
              >
                <StatsDashboard
                  stats={report.stats}
                  participants={report.participants || []}
                  dateRange={report.dateRange}
                />
              </motion.div>
            )}

            {activeTab === 'monthly' && hasOverTime && (
              <motion.div
                key="tab-monthly"
                role="tabpanel"
                id="panel-monthly"
                aria-labelledby="tab-monthly"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: MOTION_EASE }}
                className="print:hidden"
              >
                <MonthlyEvolution
                  periods={report.periods}
                  monthly={report.monthly}
                  silences={report.stats?.silences}
                  turningPoints={report.narrative?.turningPoints || []}
                  narrative={report.narrative}
                />
              </motion.div>
            )}

            {activeTab === 'narrative' && report.narrative && (
              <motion.div
                key="tab-narrative"
                role="tabpanel"
                id="panel-narrative"
                aria-labelledby="tab-narrative"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: MOTION_EASE }}
                className="print:hidden"
              >
                <NarrativeView
                  reportId={report.id}
                  narrative={report.narrative}
                  participants={report.participants || []}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Print-only full layout */}
          <div className="hidden print:flex flex-col gap-10">
            {report.stats && (
              <StatsDashboard
                stats={report.stats}
                participants={report.participants || []}
                dateRange={report.dateRange}
              />
            )}
            {hasOverTime && (
              <MonthlyEvolution
                periods={report.periods}
                monthly={report.monthly}
                silences={report.stats?.silences}
                turningPoints={report.narrative?.turningPoints || []}
                narrative={report.narrative}
              />
            )}
            {report.narrative && (
              <NarrativeView
                reportId={report.id}
                narrative={report.narrative}
                participants={report.participants || []}
              />
            )}
          </div>
        </main>

        <WrappedShareModal
          open={showWrappedShareModal}
          onClose={() => setShowWrappedShareModal(false)}
          report={report}
        />

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {showDeleteModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: MOTION_DURATIONS.fast }}
              className="fixed inset-0 bg-[#1C1A33]/40 z-50 flex items-center justify-center p-4"
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
                transition={shouldReduceMotion ? { duration: 0.12 } : MOTION_SPRING}
                className="bg-white max-w-[480px] w-full p-6 sm:p-8 rounded-[24px] sm:rounded-[28px] border border-[#E7E5F0] shadow-2xl flex flex-col gap-4"
              >
                <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">
                  Delete this report?
                </h2>
                <p className="text-sm sm:text-base text-[#5A5873] leading-normal">
                  This report will be permanently removed from your account. Your original chat file was already deleted right after the report was created.
                </p>
                <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-4">
                  <button
                    disabled={isDeleting}
                    onClick={() => setShowDeleteModal(false)}
                    className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 border-[1.5px] border-[#1C1A33] rounded-full sm:rounded-xl text-sm font-semibold text-[#1C1A33] hover:bg-[#F1EDFF] transition-colors flex items-center justify-center"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={isDeleting}
                    onClick={handleDelete}
                    className="btn-chunky-danger w-full sm:w-auto min-h-[48px] px-6 py-2.5 bg-[#B42318] text-white rounded-full sm:rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity flex items-center justify-center"
                  >
                    {isDeleting ? 'Deleting…' : 'Delete permanently'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </DomainTheme>
  );
};
