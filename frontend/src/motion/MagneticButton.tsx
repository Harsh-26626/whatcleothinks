import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { MOTION_EASE, MOTION_SPRING } from './config';
import { useHoverCapable } from './hooks';

interface MagneticLinkProps {
  to: string;
  children: React.ReactNode;
  className?: string;
  /** Subtle periodic attention pulse (~5s) that stops permanently once hovered. */
  attentionPulse?: boolean;
}

/**
 * Interactive CTA link with subtle magnetic pull on hover-capable devices,
 * sliding arrow reveal on hover, and crisp 0.97 press scale.
 */
export const MagneticLink: React.FC<MagneticLinkProps> = ({
  to,
  children,
  className = '',
  attentionPulse = false,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const [hasHovered, setHasHovered] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 24, mass: 0.6 });
  const y = useSpring(rawY, { stiffness: 320, damping: 24, mass: 0.6 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover || shouldReduceMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    rawX.set(Math.max(-1, Math.min(1, relX)) * 6);
    rawY.set(Math.max(-1, Math.min(1, relY)) * 4);
  };

  const handleMouseEnter = () => {
    if (!canHover) return;
    setIsHovered(true);
    setHasHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    rawX.set(0);
    rawY.set(0);
  };

  const shouldPulse = attentionPulse && !hasHovered && !shouldReduceMotion;

  return (
    <motion.div
      ref={ref}
      style={canHover && !shouldReduceMotion ? { x, y } : undefined}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
      transition={MOTION_SPRING}
      className="relative inline-flex w-full sm:w-auto"
    >
      {shouldPulse && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/60"
          initial={{ opacity: 0, scale: 1 }}
          animate={{ opacity: [0, 0.55, 0], scale: [1, 1.07, 1.11] }}
          transition={{
            duration: 0.65,
            ease: MOTION_EASE,
            repeat: Infinity,
            repeatDelay: 4.5,
          }}
        />
      )}

      <Link to={to} className={`group relative overflow-hidden ${className}`}>
        <span className="inline-flex items-center justify-center">
          <span>{children}</span>
          {canHover && !shouldReduceMotion && (
            <motion.span
              aria-hidden="true"
              className="inline-flex items-center overflow-hidden"
              initial={false}
              animate={{
                width: isHovered ? 20 : 0,
                opacity: isHovered ? 1 : 0,
                x: isHovered ? 4 : -4,
              }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
            >
              <ArrowRight className="w-4 h-4 shrink-0" />
            </motion.span>
          )}
        </span>
      </Link>
    </motion.div>
  );
};
