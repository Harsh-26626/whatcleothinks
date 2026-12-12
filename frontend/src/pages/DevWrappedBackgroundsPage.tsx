import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { WrappedBackdrop, type CountPhase } from '../wrapped/WrappedBackdrop';
import type { WrappedBackgroundDomain, WrappedScene } from '../wrapped/backgroundThemes';

const DOMAINS: WrappedBackgroundDomain[] = ['romance', 'friendship', 'group'];
const SCENES: { key: WrappedScene; label: string }[] = [
  { key: 'intro', label: 'Intro' },
  { key: 'countup', label: 'Count-up' },
  { key: 'lateNight', label: 'Late-night' },
  { key: 'sparks', label: 'Streak / Busiest' },
  { key: 'closing', label: 'Closing' },
];

export const DevWrappedBackgroundsPage: React.FC = () => {
  const [reportId, setReportId] = useState('aarav-meera-2026');
  const [countPhase, setCountPhase] = useState<CountPhase>('landed');

  if (!import.meta.env.DEV) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-[#111022] text-white p-6 sm:p-10 flex flex-col gap-6">
      <div className="max-w-[1320px] w-full mx-auto flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-bold text-2xl sm:text-3xl">
            Wrapped Backgrounds - 3 × 5 Review Grid
          </h1>
          <p className="text-xs sm:text-sm text-white/70 mt-1">
            Dev-only matrix (3 domains × 5 scenes). Disabled in production builds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-semibold text-white/80 flex items-center gap-2">
            <span>Seed ID:</span>
            <input
              type="text"
              value={reportId}
              onChange={(e) => setReportId(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white"
            />
          </label>
          <div className="flex items-center gap-1 bg-white/10 p-1 rounded-lg">
            {(['climbing', 'hold', 'landed'] as CountPhase[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCountPhase(p)}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${countPhase === p ? 'bg-white text-[#1C1A33]' : 'text-white/75'
                  }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-[1320px] w-full mx-auto flex flex-col gap-8">
        {DOMAINS.map((domain) => (
          <div key={domain} className="flex flex-col gap-3">
            <h2 className="font-heading font-bold text-lg capitalize text-[#FFE0E8]">
              {domain}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {SCENES.map((scene) => (
                <div
                  key={`${domain}-${scene.key}`}
                  className="relative h-64 rounded-2xl overflow-hidden border border-white/15 flex flex-col items-center justify-center p-4 text-center"
                >
                  <WrappedBackdrop
                    contained
                    domain={domain}
                    reportId={`${reportId}-${domain}`}
                    scene={scene.key}
                    countPhase={scene.key === 'countup' ? countPhase : 'idle'}
                    active
                  />
                  <div className="relative z-10 flex flex-col items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                      {scene.key === 'countup' ? `${scene.label} (${countPhase})` : scene.label}
                    </span>
                    <div className="font-heading font-bold text-3xl text-[#FFF8D6]">
                      3,518
                    </div>
                    <span className="text-xs text-white/85">
                      messages
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DevWrappedBackgroundsPage;
