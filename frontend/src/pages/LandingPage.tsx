import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Squiggle } from '../components/Squiggle';
import { GrainOverlay } from '../components/GrainOverlay';
import { HeroSampleCard } from '../components/landing/HeroSampleCard';
import { LiveReportShowcase } from '../components/landing/LiveReportShowcase';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { ReportFeatureCards } from '../components/landing/ReportFeatureCards';
import { Sticker } from '../components/Sticker';
import { AmbientLayer, DomainMotif, DomainTheme } from '../components/shared';
import {
  MagneticLink,
  MOTION_DURATIONS,
  MOTION_EASE,
  MOTION_VIEWPORT,
  Reveal,
  useHoverCapable,
} from '../motion';

const PRIVACY_TRUTHS = [
  'Your chat file is deleted right after your report is created.',
  'Your report is saved to your account until you delete it.',
  'Reports can include short quotes from your chat.',
  'You can delete any report, or your whole account, at any time.',
  'Nothing is shared unless you create a Wrapped link, which you can turn off at any time - and nothing is ever sold.',
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();

  return (
    <DomainTheme domain="romance">
      <div className="w-full flex flex-col">
        {/* 1. HERO BAND ON ROMANCE BLUSH GRADIENT (#FFE0E8 -> #FFF6F9) */}
        <section className="relative overflow-hidden w-full bg-gradient-to-br from-[#FFE0E8] via-[#FFEBF1] to-[#FFF7F9] border-b border-[#F5B8C8]/60 pt-24 sm:pt-28 md:pt-32 pb-10 sm:pb-16 md:pb-24">
          <GrainOverlay />
          <AmbientLayer domain="romance" variant="header" />
          <div className="relative z-10 max-w-[1100px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-center">
            {/* Left Column: Sticker Eyebrow, Heading, Subtitle, CTAs */}
            <div className="lg:col-span-7 flex flex-col items-start">
              <Reveal immediate delay={0.02} distance={10}>
                <div className="mb-3 sm:mb-4">
                  <Sticker seed="hero-romance">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#F5B8C8] text-xs font-semibold text-[#1C1A33] shadow-2xs">
                      <DomainMotif domain="romance" size={12} />
                      <span>Zero-bias WhatsApp reads · Romance, Friends &amp; Groups</span>
                    </span>
                  </Sticker>
                </div>
              </Reveal>

              <h1 className="text-[30px] xs:text-[34px] sm:text-[44px] lg:text-[52px] font-heading font-bold leading-[1.15] text-[#1C1A33] tracking-tight">
                <span className="inline-block overflow-hidden align-bottom">
                  <motion.span
                    className="inline-block"
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: '100%' }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: shouldReduceMotion ? MOTION_DURATIONS.base : 0.45,
                      ease: MOTION_EASE,
                      delay: 0.04,
                    }}
                  >
                    See how your chat changed,
                  </motion.span>
                </span>{' '}
                <span className="inline-block overflow-hidden align-bottom pb-3 -mb-3">
                  <motion.span
                    className="relative inline-block"
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: '100%' }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: shouldReduceMotion ? MOTION_DURATIONS.base : 0.45,
                      ease: MOTION_EASE,
                      delay: shouldReduceMotion ? 0.08 : 0.16,
                    }}
                  >
                    month by month.
                    <Squiggle
                      className="absolute -bottom-1.5 sm:-bottom-2.5 left-0 w-full"
                      delay={0.44}
                    />
                  </motion.span>
                </span>
              </h1>

              <Reveal immediate delay={0.28} distance={16}>
                <p className="text-base sm:text-lg md:text-xl text-[#5A5873] mt-4 sm:mt-6 leading-relaxed max-w-[540px]">
                  Drop a WhatsApp chat. Cleo reads between the lines and gives you an honest, bias-free read.
                </p>
              </Reveal>

              {/* Mobile-optimized action buttons (full width on mobile, inline on desktop) */}
              <Reveal immediate delay={0.38} distance={16} className="w-full sm:w-auto">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 mt-6 sm:mt-8 w-full sm:w-auto">
                  <MagneticLink
                    to={user ? '/new' : '/signup'}
                    className="btn-chunky-coral w-full sm:w-auto min-h-[48px] px-8 py-3 bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-base rounded-full transition-colors duration-150 inline-flex items-center justify-center"
                  >
                    Upload a chat
                  </MagneticLink>
                  <Link
                    to="/privacy"
                    className="hover-fill-ink min-h-[48px] px-6 py-3 bg-white/95 border-[1.5px] border-[#1C1A33] text-[#1C1A33] font-semibold text-base rounded-full transition-colors duration-150 inline-flex items-center justify-center"
                  >
                    How privacy works
                  </Link>
                </div>
              </Reveal>
            </div>

            {/* Right Column: Interactive Sample Report Card */}
            <HeroSampleCard />
          </div>
        </section>

        {/* 2. LIVE INTERACTIVE ROMANCE REPORT PREVIEW ON WHITE */}
        <LiveReportShowcase />

        {/* 3. HOW IT WORKS BAND ON SOFT CREAM #FFF9EB */}
        <HowItWorksSection />

        {/* 4. WHAT'S IN YOUR REPORT BAND ON SKY #DCEBFF */}
        <ReportFeatureCards />

        {/* 4. YOUR PRIVACY BAND ON LILAC #E9E3FF */}
        <section className="relative overflow-hidden w-full bg-[#E9E3FF] py-14 sm:py-20 md:py-24">
          <GrainOverlay />
          <div className="relative z-10 max-w-[1100px] mx-auto px-4 sm:px-6">
            <Reveal distance={22} duration={MOTION_DURATIONS.slow}>
              <div className="max-w-[760px] mx-auto bg-white border border-[#E7E5F0] rounded-[22px] sm:rounded-[28px] p-6 sm:p-12">
                <h2 className="text-[24px] sm:text-[30px] md:text-[34px] font-heading font-bold text-[#1C1A33] mb-4 sm:mb-6">
                  Your privacy
                </h2>
                <motion.ol
                  initial="hidden"
                  whileInView="visible"
                  viewport={MOTION_VIEWPORT}
                  variants={{
                    hidden: {},
                    visible: {
                      transition: {
                        staggerChildren: shouldReduceMotion ? 0 : 0.08,
                        delayChildren: shouldReduceMotion ? 0 : 0.1,
                      },
                    },
                  }}
                  className="list-decimal pl-5 space-y-3 sm:space-y-4 text-sm sm:text-base text-[#1C1A33] leading-relaxed"
                >
                  {PRIVACY_TRUTHS.map((truth, idx) => (
                    <motion.li
                      key={idx}
                      variants={{
                        hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 12 },
                        visible: {
                          opacity: 1,
                          y: 0,
                          transition: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE },
                        },
                      }}
                    >
                      {truth}
                    </motion.li>
                  ))}
                </motion.ol>
                <div className="mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-[#E7E5F0]">
                  <Link
                    to="/privacy"
                    className={`group inline-flex items-center gap-1.5 text-sm sm:text-base text-[#1C1A33] hover:text-[#CF3A26] font-semibold transition-colors duration-150 ${canHover ? 'hover-underline-slide' : 'underline underline-offset-4'
                      }`}
                  >
                    <span>Read the full privacy page</span>
                    <ArrowRight
                      aria-hidden="true"
                      className={`w-4 h-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${canHover ? 'group-hover:translate-x-1' : ''
                        }`}
                    />
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 5. FINAL CTA BAND ON CORAL #CF3A26 */}
        <section className="relative overflow-hidden w-full bg-[#CF3A26] text-white py-12 sm:py-16 md:py-20">
          <div className="relative z-10 max-w-[1100px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-6 sm:gap-8 text-center sm:text-left">
            <Reveal distance={18}>
              <div>
                <h2 className="text-[28px] sm:text-[36px] md:text-[40px] font-heading font-bold text-white tracking-tight leading-tight">
                  Ready for the real read?
                </h2>
                <p className="text-white/85 text-sm sm:text-base md:text-lg mt-2 max-w-[500px]">
                  Export without media, drop it in, and let Cleo take a look.
                </p>
              </div>
            </Reveal>
            <Reveal distance={18} delay={0.12} className="w-full sm:w-auto">
              <MagneticLink
                to={user ? '/new' : '/signup'}
                attentionPulse
                className="btn-chunky-white w-full sm:w-auto min-h-[48px] px-8 py-3 bg-white text-[#1C1A33] hover:bg-[#FFE0E8] font-semibold text-base rounded-full transition-colors duration-150 inline-flex items-center justify-center shrink-0"
              >
                Upload a chat
              </MagneticLink>
            </Reveal>
          </div>
        </section>
      </div>
    </DomainTheme>
  );
};
