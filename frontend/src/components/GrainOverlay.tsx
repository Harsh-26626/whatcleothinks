import React from 'react';

const GRAIN_SVG_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/**
 * Subtle ~4% opacity SVG noise grain overlay for pastel sections.
 * Parent container should have `relative overflow-hidden` (or `rounded-[...]`).
 */
export const GrainOverlay: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 rounded-[inherit] opacity-[0.04] z-0 ${className}`}
      style={{ backgroundImage: GRAIN_SVG_URI }}
    />
  );
};
