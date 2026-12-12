import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Cpu, Database, Lock, Trash2 } from 'lucide-react';
import { GrainOverlay } from '../components/GrainOverlay';
import { Sticker } from '../components/Sticker';
import { CleoAvatar } from '../components/CleoAvatar';
import { AmbientLayer, DomainTheme } from '../components/shared';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_VIEWPORT, Reveal, useHoverCapable } from '../motion';

export const PrivacyPage: React.FC = () => {
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();

  const privacyRules = [
    'Your chat file is deleted right after your report is created.',
    'Your report is saved to your account until you delete it.',
    'Reports can include short quotes from your chat.',
    'You can delete any report, or your whole account, at any time.',
    'Nothing from your report is ever shared with the people in the chat unless you explicitly create a Wrapped share link, which only includes headline stats and positive highlights and can be turned off at any time — and nothing is ever sold.',
  ];

  return (
    <DomainTheme domain="neutral" calm>
      <div className="w-full flex flex-col overflow-x-hidden">
        {/* Header Band: Soft Lilac gradient with calm ambient visuals */}
        <header className="relative overflow-hidden w-full bg-gradient-to-br from-[#E9E3FF] via-[#F2EEFF] to-[#FAF9FF] border-b border-[#E7E5F0] py-10 sm:py-14 md:py-16">
          <GrainOverlay />
          <AmbientLayer calm variant="header" />

          <div className="relative z-10 max-w-[680px] mx-auto px-4 sm:px-6">
            <Reveal immediate distance={14}>
              <div className="mb-3">
                <Sticker seed="privacy-trust">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#DDD5FB] text-xs font-semibold text-[#1C1A33] shadow-2xs">
                    <Lock className="w-3.5 h-3.5 text-[#6D63B5]" aria-hidden="true" />
                    <span>Zero raw-chat storage</span>
                  </span>
                </Sticker>
              </div>
              <div className="flex items-center gap-3">
                <h1 className="font-heading font-bold text-[28px] xs:text-[34px] sm:text-[44px] text-[#1C1A33] tracking-tight leading-tight">
                  Privacy, in plain words
                </h1>
              </div>
              <p className="text-sm sm:text-base text-[#5A5873] mt-2">
                No long legal text. Here is how your chats, data, and reports are handled.
              </p>
            </Reveal>
          </div>
        </header>

        {/* Main Content: Single 680px column, mobile-responsive reading type */}
        <main className="max-w-[680px] mx-auto px-4 sm:px-6 py-8 sm:py-14 md:py-16 flex flex-col gap-8 sm:gap-10 text-[#1C1A33]">
          {/* Section 1: The Five Rules (Prominent numbered cards with tilted Sticker badges) */}
          <section className="flex flex-col gap-4 sm:gap-5">
            <Reveal distance={16}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">
                  The five privacy rules
                </h2>
                <CleoAvatar size={30} />
              </div>
            </Reveal>

            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={MOTION_VIEWPORT}
              variants={{
                hidden: {},
                visible: {
                  transition: { staggerChildren: shouldReduceMotion ? 0 : 0.06 },
                },
              }}
              className="flex flex-col gap-3 sm:gap-4"
            >
              {privacyRules.map((rule, idx) => (
                <motion.div
                  key={idx}
                  variants={{
                    hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 12 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: MOTION_DURATIONS.base, ease: MOTION_EASE },
                    },
                  }}
                  whileHover={canHover && !shouldReduceMotion ? { y: -2 } : undefined}
                  className="relative overflow-hidden flex items-center gap-3.5 sm:gap-5 p-4 sm:p-5 bg-[#F1EDFF] border border-[#E7E5F0] rounded-[18px] sm:rounded-[20px] transition-shadow"
                >
                  <GrainOverlay />
                  <div className="relative z-10 shrink-0">
                    <Sticker seed={`privacy-rule-${idx + 1}`}>
                      <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#DDD5FB] font-heading font-bold text-lg sm:text-xl text-[#CF3A26] inline-flex items-center justify-center shadow-2xs">
                        {idx + 1}
                      </span>
                    </Sticker>
                  </div>
                  <p className="relative z-10 text-[15px] sm:text-[17px] leading-[1.6] text-[#1C1A33] font-medium">
                    {rule}
                  </p>
                </motion.div>
              ))}
            </motion.div>
          </section>

          {/* Section 2: What we store */}
          <Reveal distance={16}>
            <section className="p-5 sm:p-7 bg-white border border-[#E7E5F0] rounded-[22px] flex flex-col gap-3 sm:gap-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-[#DCEBFF] text-[#3B5BDB] inline-flex items-center justify-center shrink-0">
                  <Database className="w-4 h-4" aria-hidden="true" />
                </span>
                <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">
                  What we store
                </h2>
              </div>
              <p className="text-[15px] sm:text-[17px] leading-[1.65] text-[#1C1A33]">
                We keep only what is required to provide your account and reports:
              </p>
              <ul className="list-disc pl-5 sm:pl-6 space-y-2 text-[15px] sm:text-[17px] leading-[1.65] text-[#1C1A33]">
                <li>
                  <strong>Your email:</strong> to identify your account and log you in.
                </li>
                <li>
                  <strong>A hashed password:</strong> stored using standard password hashing, never in plain text.
                </li>
                <li>
                  <strong>Your reports:</strong> saved so you can read them whenever you log in, until you choose to delete them.
                </li>
              </ul>
            </section>
          </Reveal>

          {/* Section 3: What we send to an AI provider */}
          <Reveal distance={16}>
            <section className="p-5 sm:p-7 bg-white border border-[#E7E5F0] rounded-[22px] flex flex-col gap-3 sm:gap-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-[#FFF3C9] text-[#B58105] inline-flex items-center justify-center shrink-0">
                  <Cpu className="w-4 h-4" aria-hidden="true" />
                </span>
                <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">
                  What we send to an AI provider
                </h2>
              </div>
              <p className="text-[15px] sm:text-[17px] leading-[1.65] text-[#1C1A33]">
                To generate the written observations and identify turning points, the chat text is sent to an AI provider. This happens under commercial API terms where data is processed to generate your report.
              </p>
              <p className="text-[15px] sm:text-[17px] leading-[1.65] text-[#1C1A33]">
                If you add a note, it is sent to the AI provider together with your chat. It isn&apos;t stored after your report is made, and your report may refer to it.
              </p>
            </section>
          </Reveal>

          {/* Section 4: Delete your data */}
          <Reveal distance={16}>
            <section className="relative overflow-hidden p-5 sm:p-7 bg-[#FFE5D6]/55 border border-[#FFD0B8] rounded-[22px] flex flex-col gap-3 sm:gap-4">
              <GrainOverlay />
              <div className="relative z-10 flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-white text-[#CF3A26] border border-[#FFD0B8] inline-flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </span>
                <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#1C1A33]">
                  Delete your data
                </h2>
              </div>
              <p className="relative z-10 text-[15px] sm:text-[17px] leading-[1.65] text-[#1C1A33]">
                You have full control over what is kept. You can delete individual reports from your dashboard, delete all reports at once in your account settings, or permanently delete your whole account.
              </p>
              <div className="relative z-10 mt-1">
                <Link
                  to="/settings"
                  className="btn-chunky-ink w-full sm:w-auto min-h-[48px] px-6 py-2.5 bg-[#1C1A33] hover:bg-[#2C294D] rounded-full text-sm sm:text-base font-semibold text-white transition-colors inline-flex items-center justify-center"
                >
                  Manage your data in Settings
                </Link>
              </div>
            </section>
          </Reveal>
        </main>
      </div>
    </DomainTheme>
  );
};
