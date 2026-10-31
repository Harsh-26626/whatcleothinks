import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MoreHorizontal, Trash2 } from 'lucide-react';
import { ReportSummary, ChatType } from '../types';
import { api } from '../lib/api';
import { CleoAvatar } from '../components/CleoAvatar';
import { formatDateRange } from '../utils/formatters';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_SPRING, useHoverCapable } from '../motion';
import { GrainOverlay } from '../components/GrainOverlay';
import { Sticker } from '../components/Sticker';

const ToneSparkline: React.FC<{ series?: (number | null)[]; isProcessing?: boolean }> = ({
  series,
  isProcessing = false,
}) => {
  const numericPoints = (series || [])
    .map((v, idx) => ({ idx, v }))
    .filter((pt): pt is { idx: number; v: number } => typeof pt.v === 'number');

  const w = 132;
  const h = 34;
  const padX = 4;
  const padY = 5;

  if (numericPoints.length < 2) {
    return (
      <div
        className="w-[132px] h-[38px] rounded-xl bg-[#F6F6F4] border border-[#E7E5F0] px-2.5 flex items-center justify-center shrink-0"
        title={isProcessing ? 'Tone sparkline generating' : 'Tone sparkline unavailable'}
      >
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible" aria-hidden="true">
          <line
            x1={padX}
            y1={h / 2}
            x2={w - padX}
            y2={h / 2}
            stroke="#CFC3FF"
            strokeWidth="2"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  const totalSlots = Math.max(1, (series?.length || numericPoints.length) - 1);
  const coords = numericPoints.map((pt) => {
    const x = padX + (pt.idx / totalSlots) * (w - padX * 2);
    const clamped = Math.max(0, Math.min(100, pt.v));
    const y = padY + (1 - clamped / 100) * (h - padY * 2);
    return { x, y };
  });

  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaD = `${pathD} L ${coords[coords.length - 1].x.toFixed(1)},${h - 2} L ${coords[0].x.toFixed(1)},${h - 2} Z`;
  const last = coords[coords.length - 1];

  return (
    <div
      className="w-[132px] h-[38px] rounded-xl bg-[#F1EDFF]/70 border border-[#E7E5F0] px-2 flex items-center shrink-0"
      title="Tone over time"
    >
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible" aria-hidden="true">
        <path d={areaD} fill="#CF3A26" fillOpacity="0.09" />
        <path
          d={pathD}
          fill="none"
          stroke="#CF3A26"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={last.x} cy={last.y} r="2.75" fill="#FFFFFF" stroke="#CF3A26" strokeWidth="1.75" />
      </svg>
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const navigate = useNavigate();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();
  const activeMenuRef = useRef<HTMLDivElement>(null);

  const loadReports = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await api.getReports();
      setReports(data);
    } catch (err: any) {
      setErrorMsg(
        err.message || "Couldn't fetch your reports. Network ka mood off hai. Refresh karke dekho?"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  useEffect(() => {
    if (!openMenuId) return;
    function handleOutside(e: MouseEvent | TouchEvent) {
      if (activeMenuRef.current && !activeMenuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpenMenuId(null);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openMenuId]);

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await api.deleteReport(deletingId);
      setReports((prev) => prev.filter((r) => r.id !== deletingId));
      setShowDeleteModal(false);
      setDeletingId(null);
    } catch (err: any) {
      alert(err.message || 'Failed to delete report.');
    }
  };

  const getChatTypeChip = (type?: ChatType) => {
    switch (type) {
      case 'romance':
        return (
          <Sticker seed="Romance">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-[#FFE0E8] text-[#1C1A33] shrink-0">
              Romance
            </span>
          </Sticker>
        );
      case 'group':
        return (
          <Sticker seed="Student group">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-[#FFF3C9] text-[#1C1A33] shrink-0">
              Student group
            </span>
          </Sticker>
        );
      case 'friends':
      default:
        return (
          <Sticker seed="Friends">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-[#DCEBFF] text-[#1C1A33] shrink-0">
              Friends
            </span>
          </Sticker>
        );
    }
  };

  const getStatusChip = (status: ReportSummary['status']) => {
    if (status === 'done') {
      return (
        <Sticker seed="Ready">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-[#EBF7EE] text-[#1F7A4D] shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1F7A4D]" />
            Ready
          </span>
        </Sticker>
      );
    }
    if (status === 'queued' || status === 'processing') {
      return (
        <Sticker seed="Processing">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-[#FFF3C9] text-[#B58105] shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#CF3A26]" />
            Processing
          </span>
        </Sticker>
      );
    }
    return (
      <Sticker seed="Failed">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-[#FFE0E8] text-[#B42318] shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#B42318]" />
          Failed
        </span>
      </Sticker>
    );
  };

  return (
    <div className="w-full max-w-[1100px] mx-auto px-4 sm:px-6 py-6 sm:py-10 md:py-14">
      {/* Header (primary "New report" CTA lives in the navbar; no duplicate here) */}
      <div className="pb-6 sm:pb-8 mb-6 sm:mb-8 border-b border-[#E7E5F0]">
        <h1 className="font-heading font-bold text-[28px] xs:text-[34px] sm:text-[44px] text-[#1C1A33] tracking-tight leading-tight">
          Your reports
        </h1>
        <p className="text-sm sm:text-base text-[#5A5873] mt-1">
          Your saved reads — revisit the highs, the pauses, and everything in between.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 bg-[#FFE0E8] border border-[#CF3A26]/30 text-[#CF3A26] text-sm rounded-[16px] flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={loadReports} className="underline font-semibold ml-4">
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="p-5 sm:p-6 bg-white border border-[#E7E5F0] rounded-[22px] flex flex-col gap-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="w-44 h-6 bg-[#E9E3FF]/50 rounded-lg" />
                <div className="w-16 h-5 bg-[#F1EDFF] rounded-full" />
              </div>
              <div className="w-56 h-4 bg-[#F1EDFF] rounded-lg" />
              <div className="flex items-center justify-between pt-3 border-t border-[#E7E5F0]">
                <div className="w-32 h-9 bg-[#F6F6F4] rounded-xl" />
                <div className="w-20 h-10 bg-[#E7E5F0] rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : reports.length === 0 ? (
        /* Empty State on Lilac Panel */
        <div className="relative overflow-hidden bg-[#E9E3FF] rounded-[22px] sm:rounded-[28px] p-6 sm:p-14 text-center flex flex-col items-center justify-center max-w-[680px] mx-auto my-4 sm:my-6">
          <GrainOverlay />
          <div className="relative z-10 flex flex-col items-center">
            <div className="scale-90 sm:scale-100">
              <CleoAvatar size={80} />
            </div>
            <h2 className="font-heading font-bold text-[22px] sm:text-[30px] text-[#1C1A33] mt-5 mb-2">
              No reports yet. Yahan sannata hai 🦗
            </h2>
            <p className="text-sm sm:text-base text-[#5A5873] max-w-[420px] mb-6 sm:mb-8 leading-relaxed">
              Drop a WhatsApp chat and Cleo will spot the turning points, the late-night spirals, and whatever you&apos;ve been pretending not to notice.
            </p>
            <Link
              to="/new"
              className="btn-chunky-coral w-full sm:w-auto min-h-[48px] px-8 py-3 bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-base rounded-full transition-colors duration-150 inline-flex items-center justify-center"
            >
              Spill the chat ✨
            </Link>
          </div>
        </div>
      ) : (
        /* Cards Grid with Staggered Entrance & Hover Lift */
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: {
                staggerChildren: shouldReduceMotion ? 0 : 0.06,
              },
            },
          }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5"
        >
          {reports.map((report) => {
            const isProcessing = report.status === 'queued' || report.status === 'processing';
            const participantsText =
              report.participants?.map((p) => p.name).join(' and ') || 'Aarav and Meera';
            const formattedRange = report.dateRange
              ? formatDateRange(report.dateRange.start, report.dateRange.end)
              : '';
            const isMenuOpen = openMenuId === report.id;

            return (
              <motion.article
                key={report.id}
                variants={{
                  hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 16 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE },
                  },
                }}
                whileHover={
                  canHover && !shouldReduceMotion && !isMenuOpen
                    ? {
                        y: -4,
                        boxShadow: '0 14px 30px -14px rgba(28, 26, 51, 0.14)',
                      }
                    : undefined
                }
                transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
                className={`relative bg-white border border-[#E7E5F0] rounded-[22px] p-5 sm:p-6 flex flex-col justify-between gap-4 transition-colors duration-150 ${
                  canHover ? 'hover:border-[#1C1A33]/20' : ''
                }`}
              >
                {/* Top Row: Title on top + Status chip + "..." overflow menu */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-heading font-bold text-lg sm:text-xl text-[#1C1A33] leading-snug truncate">
                      {report.title || participantsText}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      {getChatTypeChip(report.chatType)}
                      {getStatusChip(report.status)}
                    </div>
                  </div>

                  {/* "..." Menu */}
                  <div
                    className="relative shrink-0"
                    ref={isMenuOpen ? activeMenuRef : undefined}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(isMenuOpen ? null : report.id)}
                      aria-label={`More actions for ${report.title || participantsText}`}
                      aria-expanded={isMenuOpen}
                      aria-haspopup="menu"
                      className={`min-h-[40px] min-w-[40px] rounded-full border border-[#E7E5F0] bg-white text-[#5A5873] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] ${
                        canHover ? 'hover:bg-[#F1EDFF] hover:text-[#1C1A33]' : ''
                      }`}
                    >
                      <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <AnimatePresence>
                      {isMenuOpen && (
                        <motion.div
                          role="menu"
                          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={
                            shouldReduceMotion
                              ? { opacity: 0 }
                              : { opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } }
                          }
                          transition={shouldReduceMotion ? { duration: 0.12 } : MOTION_SPRING}
                          style={{ transformOrigin: 'top right' }}
                          className="absolute right-0 mt-1.5 w-44 bg-white border border-[#E7E5F0] rounded-2xl shadow-[0_12px_28px_rgba(28,26,51,0.12)] p-1.5 z-30"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              setDeletingId(report.id);
                              setShowDeleteModal(true);
                            }}
                            className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs sm:text-sm font-semibold text-[#B42318] flex items-center gap-2 transition-colors ${
                              canHover ? 'hover:bg-[#FFE0E8]' : ''
                            }`}
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                            <span>Delete report</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Middle Row: Participants + Formatted Dates + Tone Sparkline */}
                <div className="flex items-end justify-between gap-3 pt-1">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-[#1C1A33] truncate">
                      {participantsText}
                    </div>
                    {formattedRange && (
                      <div className="text-xs sm:text-sm text-[#5A5873] mt-0.5">
                        {formattedRange}
                      </div>
                    )}
                    <div className="text-[11px] text-[#5A5873]/80 mt-1">
                      Created{' '}
                      {new Date(report.createdAt).toLocaleDateString([], {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                  </div>

                  <ToneSparkline series={report.toneSeries} isProcessing={isProcessing} />
                </div>

                {/* Bottom Bar: "Open" as the sole primary action */}
                <div className="pt-3 border-t border-[#E7E5F0] flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(isProcessing ? `/processing/${report.id}` : `/reports/${report.id}`)
                    }
                    className={`btn-chunky-ink w-full sm:w-auto min-h-[44px] px-6 py-2 bg-[#1C1A33] text-white font-semibold text-sm rounded-full transition-colors duration-150 inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] focus-visible:ring-offset-2 ${
                      canHover ? 'hover:bg-[#2C294D]' : ''
                    }`}
                  >
                    Open
                  </button>
                </div>
              </motion.article>
            );
          })}
        </motion.div>
      )}

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATIONS.fast }}
            className="fixed inset-0 bg-[#1C1A33]/40 backdrop-blur-[2px] z-50 flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-report-title"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
              transition={shouldReduceMotion ? { duration: 0.12 } : MOTION_SPRING}
              className="bg-white max-w-[480px] w-full p-6 sm:p-8 rounded-[24px] sm:rounded-[28px] border border-[#E7E5F0] shadow-2xl flex flex-col gap-4"
            >
              <h2 id="delete-report-title" className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">
                Delete this report?
              </h2>
              <p className="text-sm sm:text-base text-[#5A5873] leading-normal">
                This report will be permanently removed from your account. Your original chat file was already deleted right after the report was created.
              </p>
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-4">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeletingId(null);
                  }}
                  className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 border-[1.5px] border-[#1C1A33] rounded-full sm:rounded-xl text-sm font-semibold text-[#1C1A33] hover:bg-[#F1EDFF] transition-colors duration-150 flex items-center justify-center"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 bg-[#B42318] text-white rounded-full sm:rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity duration-150 flex items-center justify-center"
                >
                  Delete permanently
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
