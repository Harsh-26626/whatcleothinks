import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  MOTION_DURATIONS,
  MOTION_EASE,
  MOTION_SPRING,
  MOTION_VIEWPORT,
  Reveal,
  useHoverCapable,
} from '../../motion';

interface StepItem {
  number: string;
  title: string;
  description: string;
  baseBg: string;
  hoverBg: string;
}

const STEPS: StepItem[] = [
  {
    number: '1',
    title: 'Export your chat',
    description:
      'In WhatsApp, hit chat options → Export Chat → Without Media. Bas, one plain file ready to go.',
    baseBg: '#FFE5D6',
    hoverBg: '#FFD2B8',
  },
  {
    number: '2',
    title: 'Upload it and pick who you are',
    description:
      "Drop your file and pick your name so Cleo knows who she's talking to (still 100% neutral, promise).",
    baseBg: '#DCEBFF',
    hoverBg: '#C0DCFF',
  },
  {
    number: '3',
    title: 'Read your report',
    description:
      "Get your daily heatmap, reply speeds, month-by-month shifts, and Cleo's honest read with exact quotes.",
    baseBg: '#E9E3FF',
    hoverBg: '#D8CEFF',
  },
];

export const HowItWorksSection: React.FC = () => {
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();
  const [hoveredStep, setHoveredStep] = useState<string | null>(null);

  return (
    <section className="w-full bg-[#FFF9EB] border-y border-[#E7E5F0]/70 py-14 sm:py-20 md:py-24">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6">
        <Reveal distance={20}>
          <h2 className="text-[26px] sm:text-[32px] md:text-[36px] font-heading font-bold text-[#1C1A33] mb-8 sm:mb-12">
            How it works
          </h2>
        </Reveal>

        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10 lg:gap-12">
          {/* Thin connector line drawing left-to-right behind the numbered circles on desktop */}
          <div
            aria-hidden="true"
            className="hidden md:block absolute top-7 left-7 right-[calc(33.33%-8px)] h-[1.5px] pointer-events-none z-0 overflow-hidden"
          >
            <motion.div
              className="w-full h-full bg-[#E7E5F0] origin-left"
              initial={shouldReduceMotion ? { opacity: 0, scaleX: 1 } : { opacity: 1, scaleX: 0 }}
              whileInView={{ opacity: 1, scaleX: 1 }}
              viewport={MOTION_VIEWPORT}
              transition={{
                duration: shouldReduceMotion ? MOTION_DURATIONS.base : MOTION_DURATIONS.slow,
                ease: MOTION_EASE,
                delay: 0.15,
              }}
            />
          </div>

          {STEPS.map((step, idx) => {
            const isHovered = canHover && hoveredStep === step.number;
            return (
              <motion.div
                key={step.number}
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={MOTION_VIEWPORT}
                transition={{
                  duration: MOTION_DURATIONS.base,
                  ease: MOTION_EASE,
                  delay: shouldReduceMotion ? 0 : idx * 0.1,
                }}
                whileHover={canHover && !shouldReduceMotion ? { y: -4 } : undefined}
                onMouseEnter={() => canHover && setHoveredStep(step.number)}
                onMouseLeave={() => setHoveredStep((prev) => (prev === step.number ? null : prev))}
                className="relative z-10 flex flex-col items-start"
              >
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.72 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={MOTION_VIEWPORT}
                  animate={{
                    backgroundColor: isHovered ? step.hoverBg : step.baseBg,
                  }}
                  transition={{
                    scale: { ...MOTION_SPRING, delay: shouldReduceMotion ? 0 : 0.08 + idx * 0.1 },
                    opacity: { duration: MOTION_DURATIONS.fast, delay: shouldReduceMotion ? 0 : 0.08 + idx * 0.1 },
                    backgroundColor: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE },
                  }}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center font-heading font-bold text-xl sm:text-2xl text-[#1C1A33] mb-3 sm:mb-4 shrink-0"
                  style={{ backgroundColor: step.baseBg }}
                >
                  <motion.span
                    animate={
                      isHovered && !shouldReduceMotion
                        ? { y: [0, -3.5, 0], scale: [1, 1.14, 1] }
                        : { y: 0, scale: 1 }
                    }
                    transition={{ duration: 0.34, ease: MOTION_EASE }}
                  >
                    {step.number}
                  </motion.span>
                </motion.div>

                <h3 className="text-[20px] sm:text-[22px] font-heading font-bold text-[#1C1A33] mb-1.5 sm:mb-2">
                  {step.title}
                </h3>
                <p className="text-sm sm:text-base text-[#5A5873] leading-relaxed">
                  {step.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
