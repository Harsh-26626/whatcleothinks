import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Copy, Link2, Share2, ShieldCheck, Trash2, X } from 'lucide-react';
import type { Report } from '../types';
import { api } from '../lib/api';
import { MOTION_DURATIONS, MOTION_SPRING } from '../motion';
import {
  buildWrappedSnapshot,
  formatParticipantsLine,
  type DisplayNameMode,
} from './wrappedSnapshot';
import { WRAPPED_SHARE_COPY } from './wrappedCopy';

export interface WrappedShareState {
  token: string;
  url: string;
  nameMode: DisplayNameMode;
  createdAt: string;
}

interface WrappedShareModalProps {
  open: boolean;
  onClose: () => void;
  report: Report;
}

function getStorageKey(reportId: string): string {
  return `whatcleo_wrapped_share_${reportId}`;
}

function loadLocalShare(reportId: string): WrappedShareState | null {
  try {
    const raw = localStorage.getItem(getStorageKey(reportId));
    if (!raw) return null;
    return JSON.parse(raw) as WrappedShareState;
  } catch {
    return null;
  }
}

function saveLocalShare(reportId: string, share: WrappedShareState | null): void {
  try {
    if (share) {
      localStorage.setItem(getStorageKey(reportId), JSON.stringify(share));
    } else {
      localStorage.removeItem(getStorageKey(reportId));
    }
  } catch {
    // Ignore storage failures
  }
}

function generateLocalToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const NAME_MODES: { key: DisplayNameMode; label: string }[] = [
  { key: 'report', label: 'As in report' },
  { key: 'first', label: 'First names' },
  { key: 'initials', label: 'Initials' },
  { key: 'generic', label: 'Two friends' },
];

export const WrappedShareModal: React.FC<WrappedShareModalProps> = ({
  open,
  onClose,
  report,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [share, setShare] = useState<WrappedShareState | null>(() => loadLocalShare(report.id));
  const [nameMode, setNameMode] = useState<DisplayNameMode>(() => share?.nameMode || 'report');
  const [confirmed, setConfirmed] = useState<boolean>(() => Boolean(share));
  const [serverActive, setServerActive] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    api
      .getWrappedShare(report.id)
      .then((res) => {
        if (!active) return;
        setServerActive(res.active);
        if (res.active && res.displayOptions?.nameMode) {
          setNameMode(res.displayOptions.nameMode);
          setConfirmed(true);
        } else if (!res.active) {
          saveLocalShare(report.id, null);
          setShare(null);
        }
      })
      .catch(() => {
        // Fallback to local state if offline
      });
    return () => {
      active = false;
    };
  }, [open, report.id]);

  const otherNames =
    report.participants?.filter((p) => !p.isMe).map((p) => p.name).join(', ') ||
    report.participants?.map((p) => p.name).join(' & ') ||
    'your chat';

  const previewSnapshot = useMemo(
    () => buildWrappedSnapshot(report, { nameMode, includeNamesInPreview: nameMode !== 'generic' }),
    [report, nameMode]
  );

  const previewNamesLine = formatParticipantsLine(
    previewSnapshot.participants,
    nameMode,
    previewSnapshot.domain
  );

  const handleCreateShare = async () => {
    setBusy(true);
    setShareError(null);
    try {
      const res = await api.upsertWrappedShare(report.id, {
        nameMode,
        includeNamesInPreview: nameMode !== 'generic',
        rotate: true,
      });
      const token = res.token || generateLocalToken();
      const url = `${window.location.origin}/w/${token}`;
      const next: WrappedShareState = {
        token,
        url,
        nameMode,
        createdAt: res.createdAt || new Date().toISOString(),
      };
      saveLocalShare(report.id, next);
      try {
        localStorage.setItem(`whatcleo_public_wrapped_${token}`, JSON.stringify(previewSnapshot));
      } catch {
        // Ignore storage failures
      }
      setShare(next);
      setServerActive(true);
      setConfirmed(true);
    } catch (err: any) {
      setShareError(err?.message || 'Could not create Wrapped link.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateMode = async (nextMode: DisplayNameMode) => {
    setNameMode(nextMode);
    setShareError(null);
    if (share || serverActive) {
      if (share) {
        const updated = { ...share, nameMode: nextMode };
        setShare(updated);
        saveLocalShare(report.id, updated);
        try {
          const snap = buildWrappedSnapshot(report, {
            nameMode: nextMode,
            includeNamesInPreview: nextMode !== 'generic',
          });
          localStorage.setItem(`whatcleo_public_wrapped_${share.token}`, JSON.stringify(snap));
        } catch {
          // Ignore storage failures
        }
      }
      try {
        await api.upsertWrappedShare(report.id, {
          nameMode: nextMode,
          includeNamesInPreview: nextMode !== 'generic',
        });
      } catch (err: any) {
        setShareError(err?.message || 'Could not update Wrapped link.');
      }
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    setShareError(null);
    try {
      await api.revokeWrappedShare(report.id);
      if (share) {
        try {
          localStorage.removeItem(`whatcleo_public_wrapped_${share.token}`);
        } catch {
          // Ignore
        }
      }
      saveLocalShare(report.id, null);
      setShare(null);
      setServerActive(false);
      setConfirmed(false);
    } catch (err: any) {
      setShareError(err?.message || 'Could not turn off Wrapped link.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleWebShare = async () => {
    if (!share || typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({
        title: 'Cleo Wrapped',
        text: 'A Cleo Wrapped. Open to see.',
        url: share.url,
      });
    } catch {
      // User canceled share
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: MOTION_DURATIONS.fast }}
          className="fixed inset-0 bg-[#1C1A33]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wrapped-share-title"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={shouldReduceMotion ? { duration: 0.12 } : MOTION_SPRING}
            className="bg-white text-[#1C1A33] max-w-[500px] w-full rounded-[24px] sm:rounded-[28px] border border-[#E7E5F0] shadow-2xl p-6 sm:p-7 flex flex-col gap-5 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-[#FFE0E8] text-[#CF3A26] inline-flex items-center justify-center shrink-0">
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="wrapped-share-title" className="font-heading font-bold text-xl text-[#1C1A33]">
                    {WRAPPED_SHARE_COPY.firstConfirmTitle}
                  </h2>
                  <p className="text-xs text-[#5A5873]">
                    {share ? 'Link is active' : 'Stats & positive highlights only'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close share dialog"
                className="w-9 h-9 rounded-full border border-[#E7E5F0] text-[#5A5873] hover:text-[#1C1A33] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {!confirmed && !share ? (
              <>
                <p className="text-sm text-[#1C1A33] leading-relaxed bg-[#FFF3C9]/60 border border-[#ECD996] rounded-2xl p-4">
                  {WRAPPED_SHARE_COPY.firstConfirmBody(otherNames)}
                </p>

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] px-5 py-2 rounded-full border-[1.5px] border-[#1C1A33] text-sm font-semibold text-[#1C1A33] hover:bg-[#F1EDFF] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateShare}
                    className="btn-chunky-coral min-h-[44px] px-6 py-2 rounded-full bg-[#CF3A26] hover:bg-[#B32F1D] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Create Wrapped link
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* Name Display Mode */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#5A5873]">
                    How names appear
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {NAME_MODES.map((m) => {
                      const active = nameMode === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => handleUpdateMode(m.key)}
                          className={`px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#F1EDFF] border-[#1C1A33] text-[#1C1A33]'
                              : 'bg-white border-[#E7E5F0] text-[#5A5873] hover:text-[#1C1A33]'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Snapshot Preview */}
                <div className="rounded-2xl bg-[#1C1A33] text-white p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFE0E8]">
                      Live guest preview
                    </span>
                    <span className="text-[11px] text-white/70">
                      {previewSnapshot.dateRangeLabel}
                    </span>
                  </div>
                  <div className="font-heading font-bold text-base">
                    {previewNamesLine}
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-white/85 pt-1">
                    <span className="px-2 py-0.5 rounded-full bg-white/10">
                      {previewSnapshot.totalMessages.toLocaleString('en-IN')} msgs
                    </span>
                    {previewSnapshot.peakMonth && (
                      <span className="px-2 py-0.5 rounded-full bg-white/10">
                        Peak: {previewSnapshot.peakMonth.label}
                      </span>
                    )}
                    {previewSnapshot.bestMoment && (
                      <span className="px-2 py-0.5 rounded-full bg-white/10">
                        1 warm moment
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-white/70 pt-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#EBF7EE] shrink-0" aria-hidden="true" />
                    <span>No raw messages, quotes, silences, or negative moments included.</span>
                  </div>
                </div>

                {shareError && (
                  <p className="text-xs font-semibold text-[#B42318]">{shareError}</p>
                )}

                {/* Link Actions */}
                {!share && serverActive && (
                  <div className="flex flex-col gap-2">
                    <p className="text-xs text-[#5A5873]">
                      A Wrapped link is active for this report. For security, the full URL is only shown when created — generate a fresh link to copy or rotate it.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleCreateShare}
                        className="btn-chunky-coral flex-1 min-h-[42px] px-4 py-2 rounded-full bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                      >
                        {busy ? 'Creating…' : 'Generate new link'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleRevoke}
                        className="px-4 py-2 rounded-full border border-[#E7E5F0] text-xs font-semibold text-[#B42318] hover:bg-[#FFE0E8]/60 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Turn off</span>
                      </button>
                    </div>
                  </div>
                )}

                {share && (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F6F6F4] border border-[#E7E5F0]">
                      <span className="text-xs font-mono text-[#1C1A33] truncate flex-1">
                        {share.url}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="px-3 py-1.5 rounded-lg bg-[#1C1A33] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy link</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                        <button
                          type="button"
                          onClick={handleWebShare}
                          className="min-h-[40px] px-4 py-2 rounded-full border border-[#1C1A33] text-xs font-semibold text-[#1C1A33] hover:bg-[#F1EDFF] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Share</span>
                        </button>
                      ) : (
                        <span />
                      )}

                      <button
                        type="button"
                        onClick={handleRevoke}
                        className="min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold text-[#B42318] hover:bg-[#FFE0E8] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Turn off link</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
