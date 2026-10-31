import React from 'react';
import { MOTION_DURATIONS, useCountUp } from '../../motion';

export interface CountUpProps {
  value: number;
  format?: boolean;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}

export const CountUp: React.FC<CountUpProps> = ({
  value,
  format = false,
  prefix = '',
  suffix = '',
  duration = MOTION_DURATIONS.slow,
  className = '',
}) => {
  const { ref, value: current } = useCountUp<HTMLSpanElement>(value, { duration });

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {format ? current.toLocaleString() : current}
      {suffix}
    </span>
  );
};
