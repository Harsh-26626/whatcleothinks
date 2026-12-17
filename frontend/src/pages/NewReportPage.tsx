import React, { useState, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Pencil } from 'lucide-react';
import { ChatType, UploadPreview } from '../types';
import { api, ApiRequestError } from '../lib/api';
import { CleoAvatar } from '../components/CleoAvatar';
import { GrainOverlay } from '../components/GrainOverlay';
import { Sticker } from '../components/Sticker';
import { AmbientLayer, Burst, DomainMotif, DomainTheme } from '../components/shared';
import { getDomainTheme } from '../theme/domainThemes';
import { MOTION_DURATIONS, MOTION_EASE, MOTION_SPRING, useHoverCapable } from '../motion';

export const NewReportPage: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [chatType, setChatType] = useState<ChatType>('romance');
  const [guidePlatform, setGuidePlatform] = useState<'android' | 'iphone'>('android');
  const [vibeBurstKey, setVibeBurstKey] = useState<number>(0);
  const [uploadBurstKey, setUploadBurstKey] = useState<number>(0);

  // Upload state
  const [file, setFile] = useState<File | null>(null);
  const [isPreviewing, setIsPreviewing] = useState<boolean>(false);
  const [previewData, setPreviewData] = useState<UploadPreview | null>(null);
  const [myName, setMyName] = useState<string>('');
  const [participantAliases, setParticipantAliases] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState<boolean>(false);
  const [userNote, setUserNote] = useState<string>('');

  // Persona state
  const [selectedPersona, setSelectedPersona] = useState<string>('cleo');

  // Submission
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const canHover = useHoverCapable();
  const shouldReduceMotion = useReducedMotion();

  const theme = getDomainTheme(chatType);

  const hasDuplicateParticipantNames = useMemo(() => {
    if (!previewData) return false;
    const seen = new Set<string>();
    for (const orig of previewData.participants) {
      const resolved = (participantAliases[orig] ?? orig).trim().toLowerCase() || orig.toLowerCase();
      if (seen.has(resolved)) return true;
      seen.add(resolved);
    }
    return false;
  }, [previewData, participantAliases]);

  const handleSelectChatType = (nextType: ChatType) => {
    setChatType(nextType);
    if (!shouldReduceMotion) {
      setVibeBurstKey((k) => k + 1);
    }
  };

  const handleFileChange = async (selectedFile: File) => {
    if (!selectedFile || isPreviewing) return;
    setErrorMsg(null);
    setConsent(false);
    setFile(selectedFile);
    setIsPreviewing(true);
    setPreviewData(null);
    setMyName('');
    setParticipantAliases({});

    try {
      const preview = await api.previewUpload(selectedFile);
      setPreviewData(preview);
      if (preview.participants.length > 0) {
        setMyName(preview.participants[0]);
      }
      if (!shouldReduceMotion) {
        setUploadBurstKey((k) => k + 1);
      }
    } catch (err: any) {
      if (err instanceof ApiRequestError) {
        if (err.code === 'too_short') {
          setErrorMsg('Under 50 messages? Cleo needs more than a "hi, kaise ho". Upload a longer export.');
        } else if (err.code === 'unsupported_file') {
          setErrorMsg("That's not a WhatsApp export, yaar. Upload the .txt or .zip straight from Export Chat.");
        } else if (err.code === 'file_too_large') {
          setErrorMsg("That chat is huge, respect. Upload the .zip export instead of the .txt and it'll fit.");
        } else if (err.code === 'chat_too_large') {
          setErrorMsg(
            err.message || "150,000+ messages? That's a whole saga. Cleo can read up to 150,000, so try a shorter export."
          );
        } else {
          setErrorMsg(
            err.message || "Cleo squinted at that file and got nothing. Check it's a standard WhatsApp export (no media)."
          );
        }
      } else {
        setErrorMsg('Network just ghosted us. Ek baar aur try karo?');
      }
      setFile(null);
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async () => {
    if (!file || !myName || !consent) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const aliasesToSend: Record<string, string> = {};
      if (previewData) {
        for (const orig of previewData.participants) {
          const custom = (participantAliases[orig] ?? '').trim();
          if (custom && custom !== orig) {
            aliasesToSend[orig] = custom;
          }
        }
      }

      const res = await api.createReport({
        file,
        chatType,
        persona: selectedPersona,
        myName,
        consent: 'true',
        userNote: userNote.trim() || undefined,
        participantAliases: Object.keys(aliasesToSend).length > 0 ? aliasesToSend : undefined,
      });
      navigate(`/processing/${res.id}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not start report creation.');
      setIsSubmitting(false);
    }
  };

  const androidSteps = [
    'Open the conversation in WhatsApp.',
    'Tap the three dots (⋮) in the top-right corner.',
    'Select More, then tap Export chat.',
    'Without Media',
    'Save or share the exported .txt or .zip file to your device.',
  ];

  return (
    <DomainTheme domain={chatType}>
      <div className="w-full max-w-[740px] mx-auto px-4 sm:px-6 py-6 sm:py-10 md:py-14">
        {/* Domain-Tinted Progress Banner */}
        <div
          style={{ backgroundColor: theme.tint, borderColor: theme.tintBorder }}
          className="relative overflow-hidden rounded-[20px] sm:rounded-[22px] border p-4 sm:p-5 mb-6 sm:mb-8 transition-colors duration-300"
        >
          <GrainOverlay />
          <AmbientLayer domain={theme.key} variant="subtle" />

          <div className="relative z-10 flex items-center justify-between gap-3 mb-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1C1A33]">
              <span>Step {currentStep} of 4</span>
              <span className="text-[#5A5873] font-semibold">· {Math.round((currentStep / 4) * 100)}%</span>
            </div>

            <Sticker seed={`step-badge-${theme.key}`}>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/90 border border-[#1C1A33]/10 text-[11px] font-bold text-[#1C1A33]">
                <DomainMotif domain={theme.key} size={11} />
                <span>{theme.label}</span>
              </span>
            </Sticker>
          </div>

          <div className="relative z-10 w-full bg-white/80 h-2 rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: theme.accent }}
              initial={false}
              animate={{ width: `${(currentStep / 4) * 100}%` }}
              transition={shouldReduceMotion ? { duration: 0 } : MOTION_SPRING}
            />
          </div>
        </div>

        {errorMsg && (
          <div className="mb-6 p-4 bg-[#FFE0E8] border border-[#CF3A26]/30 text-[#CF3A26] text-sm rounded-[16px] font-medium">
            {errorMsg}
          </div>
        )}

        <AnimatePresence mode="wait">
          {/* STEP 1: What's the vibe of this chat? */}
          {currentStep === 1 && (
            <motion.div
              key="step-1"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
              className="relative"
            >
              <Burst triggerKey={vibeBurstKey} />
              <h1 className="font-heading font-bold text-[26px] xs:text-[30px] sm:text-[40px] text-[#1C1A33] tracking-tight mb-2 leading-tight">
                What&apos;s the vibe of this chat?
              </h1>
              <p className="text-sm sm:text-base text-[#5A5873] mb-6 sm:mb-8">
                Helps Cleo read the room right from the start.
              </p>

              <div className="flex flex-col gap-3.5 sm:gap-4">
                {[
                  {
                    type: 'romance' as ChatType,
                    title: 'Romance',
                    desc: 'Partners, dating, situationships, or the whole "what are we?" era.',
                    bgClass: 'bg-[#FFE0E8]',
                    borderClass: 'border-[#F5B8C8]',
                  },
                  {
                    type: 'friends' as ChatType,
                    title: 'Friends',
                    desc: 'Your ride-or-die, close friend, or daily meme partner.',
                    bgClass: 'bg-[#FFF3C9]',
                    borderClass: 'border-[#ECD996]',
                  },
                  {
                    type: 'group' as ChatType,
                    title: 'Student group',
                    desc: 'Hostel chaos, college projects, and "kal se pakka padhenge" threads.',
                    bgClass: 'bg-[#E9E3FF]',
                    borderClass: 'border-[#CFC3FF]',
                  },
                ].map((option) => {
                  const isSelected = chatType === option.type;
                  return (
                    <motion.button
                      key={option.type}
                      type="button"
                      onClick={() => handleSelectChatType(option.type)}
                      whileHover={canHover && !shouldReduceMotion ? { y: -2 } : undefined}
                      whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
                      transition={MOTION_SPRING}
                      className={`relative overflow-hidden text-left p-4 sm:p-6 rounded-[18px] sm:rounded-[20px] border cursor-pointer transition-all duration-150 flex items-center justify-between ${option.bgClass} ${isSelected
                          ? 'border-[#1C1A33] ring-2 ring-[#1C1A33] shadow-sm'
                          : `${option.borderClass} hover:opacity-95`
                        }`}
                    >
                      <GrainOverlay />
                      {isSelected && <AmbientLayer domain={option.type} variant="subtle" />}
                      <div className="relative z-10 flex items-start gap-3 pr-3">
                        <span className="mt-0.5 w-9 h-9 rounded-full bg-white/90 border border-[#1C1A33]/10 flex items-center justify-center shrink-0">
                          <DomainMotif domain={option.type} size={16} />
                        </span>
                        <div>
                          <div className="font-heading font-bold text-lg sm:text-xl text-[#1C1A33]">
                            {option.title}
                          </div>
                          <div className="text-xs sm:text-sm text-[#1C1A33]/80 mt-0.5 leading-normal">
                            {option.desc}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <Sticker seed={`selected-${option.type}`}>
                          <div className="relative z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#CF3A26] text-white flex items-center justify-center font-bold text-xs sm:text-sm shrink-0 shadow-sm">
                            ✓
                          </div>
                        </Sticker>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row justify-end mt-8 sm:mt-10">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="btn-chunky-coral w-full sm:w-auto min-h-[48px] px-8 py-3 bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-base rounded-full transition-colors duration-150 flex items-center justify-center cursor-pointer"
                >
                  Next
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: Export your chat */}
          {currentStep === 2 && (
            <motion.div
              key="step-2"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
            >
              <h1 className="font-heading font-bold text-[26px] xs:text-[30px] sm:text-[40px] text-[#1C1A33] tracking-tight mb-2 leading-tight">
                Export your chat
              </h1>
              <p className="text-sm sm:text-base text-[#5A5873] mb-6">
                Quick 10-second export inside WhatsApp - bilkul easy.
              </p>

              {/* Platform Selector with Sliding Pill */}
              <div className="inline-grid grid-cols-2 p-1 rounded-full bg-[#F6F6F4] border border-[#E7E5F0] mb-6 sm:mb-8">
                {(['android', 'iphone'] as const).map((platform) => {
                  const active = guidePlatform === platform;
                  return (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => setGuidePlatform(platform)}
                      className={`relative min-h-[40px] px-6 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${active ? 'text-white' : 'text-[#5A5873] hover:text-[#1C1A33]'
                        }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="export-platform-pill"
                          transition={shouldReduceMotion ? { duration: 0 } : MOTION_SPRING}
                          className="absolute inset-0 rounded-full bg-[#1C1A33]"
                        />
                      )}
                      <span className="relative z-10">
                        {platform === 'android' ? 'Android' : 'iPhone'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {guidePlatform === 'android' ? (
                <div className="bg-white border border-[#E7E5F0] rounded-[20px] sm:rounded-[24px] p-5 sm:p-8 shadow-2xs">
                  <ol className="space-y-3.5 sm:space-y-4 text-sm sm:text-base text-[#1C1A33]">
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">1</span>
                      <span>{androidSteps[0]}</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">2</span>
                      <span>{androidSteps[1]}</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">3</span>
                      <span>Select <strong>More</strong>, then tap <strong>Export chat</strong>.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">4</span>
                      <div>
                        Choose{' '}
                        <span className="inline-block bg-[#FFF3C9] text-[#1C1A33] px-2 sm:px-2.5 py-0.5 rounded-lg font-bold border border-[#F2B01E]/40">
                          Without Media
                        </span>
                        .
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">5</span>
                      <span>Save or share the exported <code>.txt</code> or <code>.zip</code> file to your device.</span>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="bg-white border border-[#E7E5F0] rounded-[20px] sm:rounded-[24px] p-5 sm:p-8 shadow-2xs">
                  <ol className="space-y-3.5 sm:space-y-4 text-sm sm:text-base text-[#1C1A33]">
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">1</span>
                      <span>Open the conversation in WhatsApp.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">2</span>
                      <span>Tap the contact or group name at the top.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">3</span>
                      <span>Scroll down and tap <strong>Export Chat</strong>.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">4</span>
                      <div>
                        Choose{' '}
                        <span className="inline-block bg-[#FFF3C9] text-[#1C1A33] px-2 sm:px-2.5 py-0.5 rounded-lg font-bold border border-[#F2B01E]/40">
                          Without Media
                        </span>
                        .
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span style={{ backgroundColor: theme.tint }} className="w-6 h-6 rounded-full font-heading font-bold text-xs text-[#1C1A33] inline-flex items-center justify-center shrink-0 mt-0.5">5</span>
                      <span>Save to Files or share the file to your device.</span>
                    </li>
                  </ol>
                </div>
              )}

              {/* Long chat export tip */}
              <div
                style={{ backgroundColor: theme.accentSoft, borderColor: theme.tintBorder }}
                className="mt-4 p-3.5 rounded-[16px] text-xs sm:text-sm font-semibold text-[#1C1A33] border flex items-center gap-2"
              >
                <span>💡</span>
                <span>Long chat? Upload the .zip export so it fits easily.</span>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 mt-8 sm:mt-10 pt-6 border-t border-[#E7E5F0]">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 bg-white border-[1.5px] border-[#1C1A33] rounded-full text-sm font-semibold text-[#1C1A33] hover:bg-[#F1EDFF] transition-colors duration-150 flex items-center justify-center cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="btn-chunky-coral w-full sm:w-auto min-h-[48px] px-8 py-3 bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-base rounded-full transition-colors duration-150 flex items-center justify-center cursor-pointer"
                >
                  Next
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: Upload */}
          {currentStep === 3 && (
            <motion.div
              key="step-3"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
              className="relative"
            >
              <Burst triggerKey={uploadBurstKey} />
              <h1 className="font-heading font-bold text-[26px] xs:text-[30px] sm:text-[40px] text-[#1C1A33] tracking-tight mb-2 leading-tight">
                Upload your chat
              </h1>
              <p id="upload-privacy" className="text-sm sm:text-base text-[#5A5873] mb-6">
                Choosing a file sends it to Cleo for preview. If you continue to AI analysis, your chat text and any optional note go to an AI provider. Your saved report may include short quotes.{' '}
                <Link to="/privacy" className="font-semibold text-[#1C1A33] underline underline-offset-2">Privacy policy</Link>
              </p>

              {/* Domain-Tinted 2px Dashed Drop Zone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                style={{
                  backgroundColor: theme.tint,
                  borderColor: file ? '#1C1A33' : theme.accent,
                }}
                className="relative overflow-hidden border-2 border-dashed rounded-[20px] p-6 sm:p-12 text-center"
              >
                <GrainOverlay />
                <AmbientLayer domain={theme.key} variant="subtle" />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.zip"
                  className="hidden"
                  onChange={(e) => {
                    const selected = e.currentTarget.files?.[0];
                    e.currentTarget.value = '';
                    if (selected) void handleFileChange(selected);
                  }}
                />

                {isPreviewing ? (
                  <p className="relative z-10 text-base text-[#1C1A33] font-semibold animate-pulse">
                    Peeking at that file… ek sec.
                  </p>
                ) : file ? (
                  <div className="relative z-10">
                    <p className="font-heading font-bold text-lg sm:text-xl text-[#1C1A33] break-all">
                      {file.name}
                    </p>
                    <p className="text-xs text-[#5A5873] mt-1 font-medium">
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                ) : (
                  <div className="relative z-10">
                    <p className="font-heading font-bold text-lg sm:text-xl text-[#1C1A33]">
                      Drop your .txt or .zip export here
                    </p>
                  </div>
                )}
                <button
                  type="button"
                  aria-describedby="upload-privacy"
                  disabled={isPreviewing}
                  onClick={() => fileInputRef.current?.click()}
                  className="relative z-10 mt-3 min-h-[44px] px-5 rounded-full border border-[#1C1A33] bg-white text-sm font-semibold text-[#1C1A33] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1A33] disabled:opacity-60"
                >
                  {file && !isPreviewing ? 'Change file' : 'Choose a file'}
                </button>
              </div>

              {/* After Upload: Wait - which one are you?, userNote, and Consent */}
              {previewData && (
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: MOTION_DURATIONS.base, ease: MOTION_EASE }}
                  className="mt-6 sm:mt-8 pt-6 border-t border-[#E7E5F0] flex flex-col gap-5 sm:gap-6"
                >
                  <div>
                    <label className="block font-heading font-bold text-base sm:text-lg text-[#1C1A33] mb-1">
                      Wait - which one are you?
                    </label>
                    <p className="text-xs sm:text-sm text-[#5A5873] mb-3">
                      Select yourself, and rename anyone (like &ldquo;You&rdquo;) if you want Cleo to use their real name.
                    </p>
                    <div className="flex flex-col gap-2.5">
                      {previewData.participants.map((name) => {
                        const chosen = myName === name;
                        const displayValue =
                          participantAliases[name] !== undefined ? participantAliases[name] : name;
                        return (
                          <div
                            key={name}
                            onClick={() => setMyName(name)}
                            style={
                              chosen
                                ? { backgroundColor: theme.tint, borderColor: '#1C1A33' }
                                : undefined
                            }
                            className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-3.5 sm:p-4 rounded-xl cursor-pointer transition-colors duration-150 ${chosen
                                ? 'border-[2px]'
                                : 'border border-[#E7E5F0] bg-white hover:bg-[#F1EDFF]/50'
                              }`}
                          >
                            <label className="flex items-center gap-3 cursor-pointer shrink-0">
                              <input
                                type="radio"
                                name="myName"
                                checked={chosen}
                                onChange={() => setMyName(name)}
                                className="w-4 h-4 text-[#1C1A33] accent-[#1C1A33]"
                              />
                              <span className="text-sm font-semibold text-[#1C1A33]">
                                {chosen ? 'This is me' : name}
                              </span>
                            </label>

                            <div
                              className="flex items-center gap-1.5 flex-1 sm:max-w-[240px] min-w-[140px]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#5A5873] shrink-0" aria-hidden="true" />
                              <input
                                type="text"
                                value={displayValue}
                                maxLength={50}
                                placeholder={name}
                                aria-label={`Display name for ${name}`}
                                onChange={(e) =>
                                  setParticipantAliases((prev) => ({
                                    ...prev,
                                    [name]: e.target.value,
                                  }))
                                }
                                onBlur={() => {
                                  if ((participantAliases[name] ?? '').trim() === '') {
                                    setParticipantAliases((prev) => {
                                      const next = { ...prev };
                                      delete next[name];
                                      return next;
                                    });
                                  }
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white/90 border border-[#E7E5F0] text-sm font-semibold text-[#1C1A33] focus:outline-none focus:border-[#1C1A33]"
                              />
                              {chosen && (
                                <span className="text-[#1F7A4D] font-bold text-base sm:text-lg shrink-0 pl-1">
                                  ✓
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {hasDuplicateParticipantNames && (
                      <p className="mt-2 text-xs font-semibold text-[#CF3A26]">
                        Two participants can&apos;t share the same name - pick distinct names.
                      </p>
                    )}
                  </div>

                  {/* Optional userNote text box (500 chars max with counter) */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="user-note"
                      className="block font-heading font-bold text-sm sm:text-base text-[#1C1A33]"
                    >
                      Any context for Cleo before she reads? (optional)
                    </label>
                    <p className="text-xs text-[#5A5873]">
                      If you include a note, it goes to the AI provider with your chat text.
                    </p>
                    <div className="relative">
                      <textarea
                        id="user-note"
                        rows={3}
                        maxLength={500}
                        value={userNote}
                        onChange={(e) => setUserNote(e.target.value)}
                        placeholder="e.g. Things got weirdly quiet after August and I want an honest read on what shifted..."
                        className="w-full p-3.5 text-sm bg-white border border-[#E7E5F0] rounded-xl text-[#1C1A33] placeholder-[#A5A3B8] focus:outline-hidden focus:border-[#1C1A33] transition-colors resize-none"
                      />
                      <div className="text-right text-[11px] font-semibold text-[#5A5873] mt-1">
                        {userNote.length}/500
                      </div>
                    </div>
                  </div>

                  {/* Consent checkbox (LEGAL - wording kept verbatim) */}
                  <div
                    style={{ backgroundColor: theme.accentSoft, borderColor: theme.tintBorder }}
                    className="p-4 rounded-[16px] border"
                  >
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded text-[#1C1A33] accent-[#1C1A33] shrink-0"
                      />
                      <span className="text-xs sm:text-sm font-medium text-[#1C1A33] leading-normal">
                        I agree to have this chat analysed to create my report.
                      </span>
                    </label>
                  </div>
                </motion.div>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 mt-8 sm:mt-10 pt-6 border-t border-[#E7E5F0]">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 bg-white border-[1.5px] border-[#1C1A33] rounded-full text-sm font-semibold text-[#1C1A33] hover:bg-[#F1EDFF] transition-colors duration-150 flex items-center justify-center cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!file || !previewData || !myName || !consent || hasDuplicateParticipantNames}
                  onClick={() => setCurrentStep(4)}
                  className="btn-chunky-coral w-full sm:w-auto min-h-[48px] px-8 py-3 bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-base rounded-full transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                >
                  Next
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 4: Choose who reads it */}
          {currentStep === 4 && (
            <motion.div
              key="step-4"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASE }}
            >
              <h1 className="font-heading font-bold text-[26px] xs:text-[30px] sm:text-[40px] text-[#1C1A33] tracking-tight mb-2 leading-tight">
                Who should read it?
              </h1>
              <p className="text-sm sm:text-base text-[#5A5873] mb-6 sm:mb-8">
                Pick who reads between the lines for you.
              </p>

              <div className="flex flex-col gap-3.5 sm:gap-4">
                {/* Cleo (Domain-tinted selected card) */}
                <div
                  onClick={() => setSelectedPersona('cleo')}
                  style={{ backgroundColor: theme.tint }}
                  className="relative overflow-hidden p-4 sm:p-6 rounded-[18px] sm:rounded-[20px] border-[3px] border-[#1C1A33] flex items-center justify-between cursor-pointer shadow-sm"
                >
                  <GrainOverlay />
                  <AmbientLayer domain={theme.key} variant="subtle" />
                  <div className="relative z-10 flex items-center gap-3 sm:gap-4">
                    <div className="shrink-0">
                      <CleoAvatar size={44} />
                    </div>
                    <div>
                      <div className="font-heading font-bold text-lg sm:text-xl text-[#1C1A33] flex flex-wrap items-center gap-2">
                        <span>Cleo</span>
                        <Sticker seed="cleo-recommended">
                          <span className="text-[10px] sm:text-xs font-semibold px-2.5 py-0.5 bg-[#CF3A26] text-white rounded-full">
                            recommended
                          </span>
                        </Sticker>
                      </div>
                      <div className="text-xs sm:text-sm text-[#1C1A33]/80 mt-0.5 leading-snug">
                        Honest, warm, and zero-bias. Spots the habits, shifts, and turning points.
                      </div>
                    </div>
                  </div>
                  <Sticker seed="cleo-selected-check">
                    <div className="relative z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#CF3A26] text-white flex items-center justify-center font-bold text-xs sm:text-sm shrink-0 ml-2">
                      ✓
                    </div>
                  </Sticker>
                </div>

                {/* Coming soon 1: Dev */}
                <div className="p-4 sm:p-6 rounded-[18px] sm:rounded-[20px] bg-[#F6F6F4] border border-[#E7E5F0] opacity-60 flex items-center justify-between cursor-not-allowed">
                  <div>
                    <div className="font-heading font-bold text-lg sm:text-xl text-[#1C1A33]">Dev</div>
                    <div className="text-xs sm:text-sm text-[#5A5873] mt-0.5 leading-snug">
                      Full stats-nerd mode - response timings and hard numbers.
                    </div>
                  </div>
                  <span className="text-[10px] sm:text-xs font-semibold text-[#5A5873] bg-[#E7E5F0] px-2.5 sm:px-3 py-1 rounded-full shrink-0 ml-2">
                    Coming soon
                  </span>
                </div>

                {/* Coming soon 2: Tara */}
                <div className="p-4 sm:p-6 rounded-[18px] sm:rounded-[20px] bg-[#F6F6F4] border border-[#E7E5F0] opacity-60 flex items-center justify-between cursor-not-allowed">
                  <div>
                    <div className="font-heading font-bold text-lg sm:text-xl text-[#1C1A33]">Tara</div>
                    <div className="text-xs sm:text-sm text-[#5A5873] mt-0.5 leading-snug">
                      Chaos-friendly bestie mode - memes, banter, and inside jokes.
                    </div>
                  </div>
                  <span className="text-[10px] sm:text-xs font-semibold text-[#5A5873] bg-[#E7E5F0] px-2.5 sm:px-3 py-1 rounded-full shrink-0 ml-2">
                    Coming soon
                  </span>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 mt-8 sm:mt-10 pt-6 border-t border-[#E7E5F0]">
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  disabled={isSubmitting}
                  className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 bg-white border-[1.5px] border-[#1C1A33] rounded-full text-sm font-semibold text-[#1C1A33] hover:bg-[#F1EDFF] transition-colors duration-150 flex items-center justify-center cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="btn-chunky-coral w-full sm:w-auto min-h-[48px] px-8 py-3 bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-base rounded-full transition-colors duration-150 disabled:opacity-50 flex items-center justify-center cursor-pointer"
                >
                  {isSubmitting ? 'Warming up…' : 'Create my report'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </DomainTheme>
  );
};
