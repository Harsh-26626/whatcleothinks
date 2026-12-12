import { LADDER, landBandFor, stopsFor, type LadderValue, type LandBand } from './stops';

export type WrappedDomain = 'romance' | 'friendship' | 'group';
export type WrappedPerspective = 'owner' | 'guest';

export interface DomainMilestoneCopy {
  stop: Record<LadderValue, string>;
  land: Record<LandBand, string>;
}

export const WRAPPED_MILESTONE_COPY: Record<WrappedDomain, DomainMilestoneCopy> = {
  romance: {
    stop: {
      10: 'Hi, hello 👋',
      25: 'Okay, a start',
      50: 'Ooh, chatty',
      100: 'Cute, cute',
      250: 'Okay, blushing',
      500: 'Flirty much? 😏',
      1000: 'Heart eyes 😍',
      2500: 'Hearts everywhere 💞',
      5000: "Can't stop, won't stop",
      10000: 'Certified smitten',
      25000: 'Soulmate speedrun',
      50000: 'Legendary love 💍',
      100000: 'Rom-com material 🎬',
    },
    land: {
      50: 'Sweet start',
      100: 'Aww, cute',
      250: 'Butterflies confirmed 🦋',
      500: "Someone's smitten 😍",
      1000: 'Madly in love 💘',
      3000: 'Get a room 🔥',
      7500: 'Marriage material 💍',
      20000: 'Hall of fame couple 🏆',
    },
  },
  friendship: {
    stop: {
      10: 'Hey hey',
      25: 'Warming up',
      50: 'Okay, chatty',
      100: 'Solid start',
      250: 'Real friends energy',
      500: 'Ride or die?',
      1000: 'Inseparable-ish',
      2500: 'Okay, yaari 🔥',
      5000: 'Day-one energy',
      10000: 'Certified besties',
      25000: 'Legends',
      50000: 'Never-ending banter',
      100000: 'Friendship goals 🏆',
    },
    land: {
      50: 'Good start',
      100: "Okay, we're friends",
      250: 'Proper yaari',
      500: 'Pakka dost',
      1000: 'Day-one besties',
      3000: 'Unbreakable yaari 🔥',
      7500: 'Friendship legends 🏆',
      20000: 'Hall of fame yaari 🏆',
    },
  },
  group: {
    stop: {
      10: 'Anyone here?',
      25: 'Warming up',
      50: 'Okay, noisy',
      100: "Group's alive",
      250: 'Gossip mode on',
      500: 'Notifications: cooked',
      1000: 'Chaos loading…',
      2500: 'Mute? Never.',
      5000: 'Shor-sharaba 🔊',
      10000: '99+ unread energy 🔔',
      25000: 'Full-time circus 🎪',
      50000: 'Meme factory',
      100000: 'Legendary chaos 🏆',
    },
    land: {
      50: 'Cozy start',
      100: 'Okay, lively',
      250: 'Proper gang',
      500: 'Never mute this',
      1000: 'Chaos unlocked',
      3000: 'Full chaos mode 🔥',
      7500: 'Certified circus 🎪',
      20000: 'Hall of fame group 🏆',
    },
  },
};

export const WRAPPED_FINAL_CAPTIONS: Record<WrappedDomain, string> = {
  romance: "messages. That's not texting, that's a love language.",
  friendship: 'messages. Official receipt of your yaari.',
  group: 'messages. This group never sleeps.',
};

/** 5-color luminous accent ramps per domain (high contrast & backlit-ready on #1C1A33 navy; last = brightest). */
export const WRAPPED_ACCENT_RAMPS: Record<WrappedDomain, readonly [string, string, string, string, string]> = {
  romance: ['#FFF4B8', '#FFD7B8', '#FFD6E6', '#FF9B8A', '#FFF2F6'],
  friendship: ['#E0EEFF', '#EDE8FF', '#FFF4B8', '#FFE0B2', '#FFFBE0'],
  group: ['#EDE8FF', '#E0EEFF', '#FFD9E8', '#FFF4B8', '#FFFFFF'],
};

export function toWrappedDomain(chatType?: string | null): WrappedDomain {
  const n = (chatType || '').toLowerCase();
  if (n === 'romance') return 'romance';
  if (n === 'group') return 'group';
  return 'friendship';
}

export function stopWord(domain: WrappedDomain, value: number): string {
  if (!LADDER.includes(value as LadderValue)) {
    throw new Error(`Value ${value} is not a ladder value`);
  }
  return WRAPPED_MILESTONE_COPY[domain].stop[value as LadderValue];
}

export function landWord(domain: WrappedDomain, final: number): string {
  const band = landBandFor(final);
  return WRAPPED_MILESTONE_COPY[domain].land[band];
}

export function milestoneWordsFor(domain: WrappedDomain, final: number): {
  stops: number[];
  words: string[];
} {
  const stops = stopsFor(final);
  const words = [...stops.map((s) => stopWord(domain, s)), landWord(domain, final)];
  return { stops, words };
}

export function accentForStage(domain: WrappedDomain, stageIndex: number, totalStages: number): string {
  const ramp = WRAPPED_ACCENT_RAMPS[domain];
  if (totalStages <= 1) return ramp[ramp.length - 1];
  const idx = Math.round((stageIndex * 4) / (totalStages - 1));
  return ramp[Math.max(0, Math.min(4, idx))];
}

/** Stable deterministic variant index in [0, count - 1] from reportId. */
export function stableVariantIndex(reportId: string, count: number): number {
  let hash = 0;
  for (let i = 0; i < reportId.length; i++) {
    hash = (hash * 31 + reportId.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % Math.max(1, count);
}

export function introHook(
  domain: WrappedDomain,
  perspective: WrappedPerspective,
  reportId: string,
  namesLabel: string
): string {
  const variants: Record<WrappedDomain, Record<WrappedPerspective, string[]>> = {
    romance: {
      owner: [
        `Your story with ${namesLabel} - bina filter, all receipts.`,
        `Every 2 a.m. reply and warm streak, wrapped up.`,
        `Ready to see how this connection really moved?`,
      ],
      guest: [
        `${namesLabel} - the highlights, the rhythm, and the warmth.`,
        `A snapshot of how ${namesLabel} talked over time.`,
        `All the best numbers from ${namesLabel}, wrapped.`,
      ],
    },
    friendship: {
      owner: [
        `Proof of your yaari with ${namesLabel}.`,
        `Inside jokes, fast replies, and the whole timeline.`,
        `Ready for the official friendship receipt?`,
      ],
      guest: [
        `${namesLabel} - official receipt of a proper friendship.`,
        `How ${namesLabel} kept the banter going.`,
        `The highlights from ${namesLabel}, wrapped.`,
      ],
    },
    group: {
      owner: [
        `${namesLabel} - every late-night spiral and plan, wrapped.`,
        `Who carries the chaos? Let's check the receipts.`,
        `Your group's highlight reel, minus the 400 unread pings.`,
      ],
      guest: [
        `${namesLabel} - peak group chat energy, wrapped.`,
        `A look inside ${namesLabel}'s best moments.`,
        `The numbers behind a group that never sleeps.`,
      ],
    },
  };
  const list = variants[domain][perspective];
  return list[stableVariantIndex(reportId, list.length)];
}

export function balanceCopy(opts: {
  domain: WrappedDomain;
  perspective: WrappedPerspective;
  reportId: string;
  leaderName: string;
  leaderPct: number;
  otherName: string;
  otherPct: number;
  isLeaderMe: boolean;
}): { headline: string; caption: string } {
  const diff = Math.abs(opts.leaderPct - opts.otherPct);
  const even = diff <= 6;

  if (even) {
    const captions = {
      owner: [
        'Dono barabar - almost an exact 50-50 tug of war.',
        'Equal energy from both sides of the screen.',
      ],
      guest: [
        'Dono barabar - almost an exact 50-50 split.',
        'Balanced energy from both sides.',
      ],
    }[opts.perspective];
    return {
      headline: `${opts.leaderPct}% / ${opts.otherPct}%`,
      caption: captions[stableVariantIndex(opts.reportId, captions.length)],
    };
  }

  const subject =
    opts.perspective === 'owner' && opts.isLeaderMe ? 'You are' : `${opts.leaderName} is`;
  const caption =
    opts.domain === 'romance'
      ? `${subject} the main storyteller here - keeping the thread alive.`
      : `${subject} carrying the banter with ${opts.leaderPct}% of the chat.`;

  return {
    headline: `${opts.leaderPct}% / ${opts.otherPct}%`,
    caption,
  };
}

export function lateNightCopy(
  domain: WrappedDomain,
  perspective: WrappedPerspective,
  pct: number,
  reportId: string
): { lead: string; caption: string } {
  const high = pct >= 30;
  if (domain === 'romance') {
    const leads = high ? ['Night owls 🌙', 'After-hours energy'] : ['Daylight warmth', 'Golden hours'];
    const captions = high
      ? [
        `${pct}% of your messages landed between 10pm and 4am. Sleep? Optional.`,
        `${pct}% after 10pm - the real conversations started late.`,
      ]
      : [
        `${pct}% happened after 10pm - mostly civilized daytime check-ins.`,
      ];
    return {
      lead: leads[stableVariantIndex(reportId, leads.length)],
      caption:
        perspective === 'guest'
          ? `${pct}% of messages happened between 10pm and 4am.`
          : captions[stableVariantIndex(reportId, captions.length)],
    };
  }

  return {
    lead: high ? 'Late-night crew 🌙' : 'Daytime rhythm',
    caption: `${pct}% of messages landed between 10pm and 4am.`,
  };
}

export function busiestDayCopy(
  perspective: WrappedPerspective,
  dateFormatted: string,
  count: number
): { lead: string; caption: string } {
  return {
    lead: 'Peak day 🔥',
    caption:
      perspective === 'owner'
        ? `${count.toLocaleString('en-IN')} messages on ${dateFormatted} - non-stop all day.`
        : `${count.toLocaleString('en-IN')} messages on ${dateFormatted}.`,
  };
}

export function streakCopy(
  domain: WrappedDomain,
  days: number
): { lead: string; caption: string } {
  return {
    lead: domain === 'romance' ? 'Unbroken streak ✨' : 'Daily habit 🔥',
    caption: `${days} days straight without skipping a single day.`,
  };
}

export function peakMonthCopy(
  domain: WrappedDomain,
  monthLabel: string
): { lead: string; caption: string } {
  return {
    lead: domain === 'romance' ? 'Your warmest month 💛' : 'Peak vibe month ✨',
    caption: `${monthLabel} was your brightest stretch of the whole chat.`,
  };
}

export const WRAPPED_SHARE_COPY = {
  menuLabel: 'Wrapped link',
  playLabel: 'Play Wrapped',
  firstConfirmTitle: 'Share your Cleo Wrapped?',
  firstConfirmBody: (name: string) =>
    `Anyone with this link can see these stats from your chat with ${name}. Share it only with people you trust. You can turn it off any time.`,
  guestCtaPrimary: 'Analyze your own chat',
  guestCtaSecondary: 'How privacy works',
  guestFooterNote: 'Shared via Cleo Wrapped · Numbers & highlights only, never raw messages.',
} as const;
