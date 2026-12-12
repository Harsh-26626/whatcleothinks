import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api, ApiRequestError } from '../lib/api';
import { Report } from '../types';
import { CleoAvatar } from '../components/CleoAvatar';
import { GrainOverlay } from '../components/GrainOverlay';

export const ProcessingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [report, setReport] = useState<Report | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pollCount, setPollCount] = useState<number>(0);

  useEffect(() => {
    if (!id) return;

    let isMounted = true;
    let timer: any;

    const checkStatus = async () => {
      try {
        const data = await api.getReport(id);
        if (!isMounted) return;

        setReport(data);

        if (data.status === 'done') {
          navigate(`/reports/${id}/wrapped`, { replace: true, state: { justFinished: true } });
          return;
        }

        if (data.status === 'failed') {
          setErrorMsg(data.errorCode || 'Report generation could not be completed.');
          return;
        }

        // Poll again in 3 seconds
        timer = setTimeout(() => {
          setPollCount((prev) => prev + 1);
        }, 3000);
      } catch (err: any) {
        if (!isMounted) return;
        if (err instanceof ApiRequestError && err.status === 404) {
          setErrorMsg('Report nahi mili. Either it was deleted, or it lives on another account.');
        } else {
          timer = setTimeout(() => {
            setPollCount((prev) => prev + 1);
          }, 3000);
        }
      }
    };

    checkStatus();

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [id, pollCount, navigate]);

  // Derive checklist stage states
  // Stages: 'queued' -> 'parsing' -> 'computing_stats' -> 'reading_months' -> 'writing_report' -> 'done'
  const stage = report?.stage || 'queued';

  const step1State: 'done' | 'current' | 'waiting' =
    stage === 'reading_months' || stage === 'writing_report' || stage === 'done'
      ? 'done'
      : stage === 'parsing' || stage === 'computing_stats' || stage === 'queued'
        ? 'current'
        : 'waiting';

  const step2State: 'done' | 'current' | 'waiting' =
    stage === 'writing_report' || stage === 'done'
      ? 'done'
      : stage === 'reading_months'
        ? 'current'
        : 'waiting';

  const step3State: 'done' | 'current' | 'waiting' =
    stage === 'done' ? 'done' : stage === 'writing_report' ? 'current' : 'waiting';

  const renderStatusIcon = (status: 'done' | 'current' | 'waiting') => {
    if (status === 'done') {
      return (
        <div className="w-6 h-6 rounded-full bg-[#1F7A4D] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
          ✓
        </div>
      );
    }
    if (status === 'current') {
      return (
        <div className="w-6 h-6 rounded-full bg-[#FFE0E8] flex items-center justify-center shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-[#CF3A26] animate-pulse"></span>
        </div>
      );
    }
    return (
      <div className="w-6 h-6 rounded-full bg-[#E7E5F0] flex items-center justify-center shrink-0">
        <span className="w-2 h-2 rounded-full bg-[#8A889D]"></span>
      </div>
    );
  };

  return (
    <div className="w-full flex-1 flex items-center justify-center px-4 py-8 sm:py-16 md:py-20">
      {errorMsg ? (
        /* Failure State: Peach Callout (#FFE5D6) with Cleo Avatar (32) */
        <div className="relative overflow-hidden bg-[#FFE5D6] max-w-[560px] w-full p-6 sm:p-10 rounded-[22px] sm:rounded-[28px] border border-[#CF3A26]/20 flex flex-col items-start gap-4 sm:gap-5 shadow-sm">
          <GrainOverlay />
          <div className="relative z-10 flex items-center gap-3">
            <CleoAvatar size={32} />
            <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">
              Something went wrong
            </h2>
          </div>
          <p className="relative z-10 text-sm sm:text-base text-[#1C1A33] leading-normal font-medium">
            {report?.errorCode === 'timeout'
              ? "This one timed out. That's on us, not you. Tension mat lo, your chat file is still deleted."
              : report?.errorCode === 'chat_too_large'
                ? 'Too much history for one pass. Try a shorter date range. Your chat file is still deleted.'
                : 'Something broke while Cleo was reading, kuch gadbad ho gayi. Your chat file is deleted either way. Try again?'}
          </p>
          <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full mt-2">
            <Link
              to="/new"
              className="btn-chunky-coral w-full sm:w-auto min-h-[48px] px-7 py-3 bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-base rounded-full transition-colors duration-150 inline-flex items-center justify-center"
            >
              Try another chat
            </Link>
            <Link
              to="/dashboard"
              className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 bg-white border-[1.5px] border-[#1C1A33] text-[#1C1A33] font-semibold text-base rounded-full hover:bg-[#F1EDFF] transition-colors duration-150 inline-flex items-center justify-center"
            >
              Go to reports
            </Link>
          </div>
        </div>
      ) : (
        /* Processing Center on Lilac Panel (28px radius on desktop, 22px on mobile) */
        <div className="relative overflow-hidden bg-[#E9E3FF] max-w-[560px] w-full p-6 sm:p-12 rounded-[22px] sm:rounded-[28px] flex flex-col items-center text-center shadow-sm">
          <GrainOverlay />
          {/* Cleo Avatar with 3 typing dots underneath */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="scale-90 sm:scale-100">
              <CleoAvatar size={80} />
            </div>
            <div className="flex items-center gap-2 mt-3.5" aria-label="Processing animation">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1C1A33] typing-dot"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#1C1A33] typing-dot"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#1C1A33] typing-dot"></span>
            </div>
          </div>

          <h1 className="relative z-10 font-heading font-bold text-[24px] sm:text-[34px] text-[#1C1A33] tracking-tight mt-5 sm:mt-6 mb-2 leading-tight">
            Cleo&apos;s reading your chat…
          </h1>
          <p className="relative z-10 text-sm sm:text-base text-[#5A5873] max-w-[400px] mb-6 sm:mb-8">
            Usually takes 20–40 seconds. Chai break? ☕
          </p>

          {/* Plain Checklist on White Panel */}
          <div className="relative z-10 w-full bg-white rounded-[18px] sm:rounded-[20px] p-4 sm:p-6 border border-[#E7E5F0] flex flex-col gap-3.5 sm:gap-4 text-left">
            <div className="flex items-center gap-3">
              {renderStatusIcon(step1State)}
              <span className={`text-sm sm:text-base font-semibold ${step1State === 'waiting' ? 'text-[#5A5873]' : 'text-[#1C1A33]'}`}>
                Skimming through the chat
              </span>
            </div>
            <div className="flex items-center gap-3">
              {renderStatusIcon(step2State)}
              <span className={`text-sm sm:text-base font-semibold ${step2State === 'waiting' ? 'text-[#5A5873]' : 'text-[#1C1A33]'}`}>
                Tracking how the vibe shifted over time
              </span>
            </div>
            <div className="flex items-center gap-3">
              {renderStatusIcon(step3State)}
              <span className={`text-sm sm:text-base font-semibold ${step3State === 'waiting' ? 'text-[#5A5873]' : 'text-[#1C1A33]'}`}>
                Writing Cleo&apos;s honest read
              </span>
            </div>
          </div>

          {/* Reassurance text */}
          <div className="mt-6 sm:mt-8 text-xs sm:text-sm text-[#5A5873] leading-relaxed max-w-[440px]">
            Your chat file is deleted the second this finishes. Feel free to close this tab - your report will be waiting in Reports.
          </div>
        </div>
      )}
    </div>
  );
};