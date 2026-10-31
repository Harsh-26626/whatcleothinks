import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useDomainTheme } from '../../theme/DomainThemeProvider';
import { MOTION_SPRING, useHoverCapable } from '../../motion';
import { Burst } from './Burst';

export interface ReactionBarProps {
  sectionKey: string;
  selectedEmojis: string[];
  onToggle: (sectionKey: string, emoji: string) => void;
  /** Warm sections trigger a playful domain burst; hard/intense sections stay calm. */
  isWarm?: boolean;
}

export const ReactionBar: React.FC<ReactionBarProps> = ({
  sectionKey,
  selectedEmojis,
  onToggle,
  isWarm = true,
}) => {
  const { theme } = useDomainTheme();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();
  const [burstKey, setBurstKey] = useState(0);

  const handleClick = (emoji: string) => {
    const isAdding = !selectedEmojis.includes(emoji);
    onToggle(sectionKey, emoji);
    if (isAdding && isWarm && !shouldReduceMotion) {
      setBurstKey((k) => k + 1);
    }
  };

  return (
    <div className="relative flex flex-wrap items-center gap-1.5 pt-2 no-print">
      <Burst triggerKey={burstKey} calm={!isWarm} />
      <span className="text-[11px] font-semibold text-[#5A5873] mr-1">
        React:
      </span>
      {theme.reactions.map((emoji) => {
        const active = selectedEmojis.includes(emoji);
        return (
          <motion.button
            key={emoji}
            type="button"
            onClick={() => handleClick(emoji)}
            aria-pressed={active}
            aria-label={`React with ${emoji}`}
            whileHover={canHover && !shouldReduceMotion ? { scale: 1.12, y: -1 } : undefined}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
            transition={MOTION_SPRING}
            style={
              active
                ? { backgroundColor: theme.tint, borderColor: theme.tintBorder }
                : undefined
            }
            className={`min-h-[34px] px-2.5 py-1 rounded-full text-sm border transition-colors duration-150 inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1A33] ${
              active
                ? 'text-[#1C1A33] font-semibold shadow-2xs'
                : `bg-white border-[#E7E5F0] text-[#5A5873] ${
                    canHover ? 'hover:border-[#1C1A33]/25' : ''
                  }`
            }`}
          >
            <span aria-hidden="true">{emoji}</span>
            {active && <span className="text-[11px] font-bold">1</span>}
          </motion.button>
        );
      })}
    </div>
  );
};
