import type { ChatType } from '../types';

export type DomainKey = 'romance' | 'friends' | 'group' | 'neutral';
export type BurstKind = 'hearts' | 'stars' | 'confetti' | 'calm';

export interface VibeCheckOption {
  id: string;
  label: string;
  calm?: boolean;
  reply: string;
}

export interface DomainThemeConfig {
  key: DomainKey;
  label: string;
  /** Single soft tint used consistently for domain surfaces (header, cards, chips). */
  tint: string;
  /** Slightly stronger border/badge tint derived from the same palette. */
  tintBorder: string;
  /** Ultra-soft tinted surface for subtle cards, quotes, and highlighted bands. */
  accentSoft: string;
  /** Domain accent color for left borders, markers, and highlights. */
  accent: string;
  /** Backdrop tint for quoted chat-bubble cards in Cleo's read. */
  bubbleTint: string;
  /** Reaction emoji bar set. */
  reactions: string[];
  /** Celebratory burst style for warm moments. */
  burstKind: BurstKind;
  /** Short playful quips shown when tapping Cleo's avatar in warm reports. */
  cleoQuips: string[];
  /** Gentle, calm quips used when a report is low-tone or safety-sensitive. */
  calmQuips: string[];
  /** Interactive post-read reflection prompt in Cleo's read closing card. */
  vibeCheck: {
    prompt: string;
    options: VibeCheckOption[];
  };
  /** Playful Cleo-voice microcopy per domain. */
  microcopy: {
    loading: string;
    empty: string;
    statsIntro: string;
    overTimeIntro: string;
    narrativeIntro: string;
  };
}

export const DOMAIN_THEMES: Record<DomainKey, DomainThemeConfig> = {
  romance: {
    key: 'romance',
    label: 'Romance',
    tint: '#FFE0E8',
    tintBorder: '#F5B8C8',
    accentSoft: '#FFF4F7',
    accent: '#CF3A26',
    bubbleTint: '#FFEFF4',
    reactions: ['😍', '🫠', '🫣', '✨', '😭'],
    burstKind: 'hearts',
    cleoQuips: [
      'No bias here — bas jo chat mein tha, wahi likha hai.',
      '2am messages never lie, tbh.',
      'Warm moments + quiet pauses — dono matter karte hain.',
      'Reading between the "okay" and the "achha" since day one.',
    ],
    calmQuips: [
      'Take your time with this read — there is no rush.',
      'Looking at old chats can feel heavy. Pause whenever you want.',
    ],
    vibeCheck: {
      prompt: 'How did this read land?',
      options: [
        {
          id: 'seen',
          label: 'Felt seen 🥹',
          reply: 'Glad it resonated. Clarity always beats guessing.',
        },
        {
          id: 'reality',
          label: 'Reality check ✨',
          reply: 'Sometimes seeing the whole timeline together changes the picture.',
        },
        {
          id: 'smile',
          label: 'Smile-cry moment',
          reply: 'The good chats always stay a little bittersweet to re-read.',
        },
        {
          id: 'heavy',
          label: 'A bit heavy',
          calm: true,
          reply: 'Totally fair. Close the tab whenever you need a breather.',
        },
      ],
    },
    microcopy: {
      loading: 'Reading every late-night text… ek second.',
      empty: 'Abhi kuch nahi hai — drop a chat to see the real story.',
      statsIntro: 'Effort, timing, aur late-night hours — sab numbers mein.',
      overTimeIntro: 'Warmth, distance, aur turning points — month by month.',
      narrativeIntro: 'Cleo ki honest, bina filter waali read.',
    },
  },
  friends: {
    key: 'friends',
    label: 'Friends',
    tint: '#FFF3C9',
    tintBorder: '#ECD996',
    accentSoft: '#FFFBEF',
    accent: '#D97706',
    bubbleTint: '#FFF6D8',
    reactions: ['🫂', '😂', '🔥', '💯'],
    burstKind: 'stars',
    cleoQuips: [
      'True friendship = 40 reels + zero context at 1am.',
      'Half of this chat is inside jokes aur mujhe sab samajh aa gaya.',
      'Effort shows up even in one-word replies.',
      'Zero drama filter — just your friendship timeline.',
    ],
    calmQuips: [
      'Friendships go through quiet seasons too — take your time reading.',
      'Every phase had its own pace. Pause anytime you like.',
    ],
    vibeCheck: {
      prompt: 'Vibe check after reading?',
      options: [
        {
          id: 'true',
          label: 'Too accurate 😂',
          reply: 'The chat receipts never miss.',
        },
        {
          id: 'send',
          label: 'Sending them a ss 🔥',
          reply: 'Honestly, they deserve to see these stats too.',
        },
        {
          id: 'miss',
          label: 'Miss this era 🫂',
          reply: 'Maybe drop a random "yaad hai?" text today.',
        },
        {
          id: 'heavy',
          label: 'Needed a pause',
          calm: true,
          reply: 'Totally okay. Friendships shift, and sitting with it takes time.',
        },
      ],
    },
    microcopy: {
      loading: 'Catching up on all the inside jokes…',
      empty: 'No friendship receipts yet — upload a chat!',
      statsIntro: 'Who carries the banter and who replies in two seconds.',
      overTimeIntro: 'How the friendship pace shifted across the months.',
      narrativeIntro: 'What Cleo noticed about your dynamic.',
    },
  },
  group: {
    key: 'group',
    label: 'Student group',
    tint: '#E9E3FF',
    tintBorder: '#CFC3FF',
    accentSoft: '#F6F3FF',
    accent: '#6D63B5',
    bubbleTint: '#F1EDFF',
    reactions: ['😂', '🔥', '👏', '💀'],
    burstKind: 'confetti',
    cleoQuips: [
      'Every group has one planner, one lurker, and one 3am spammer.',
      'Assignments + chai plans = peak hostel energy.',
      'Reading a group chat is basically extreme sport.',
      'Main-character energy detected across multiple threads.',
    ],
    calmQuips: [
      'Group dynamics shift fast across semesters — take your time reading.',
      'Pause whenever you need a break.',
    ],
    vibeCheck: {
      prompt: 'Group verdict?',
      options: [
        {
          id: 'iconic',
          label: 'Iconic chaos 🔥',
          reply: 'Peak group chat history — framed in data forever.',
        },
        {
          id: 'calledout',
          label: 'Called me out 💀',
          reply: 'Kindly! Someone had to say it.',
        },
        {
          id: 'nostalgic',
          label: 'Good old days 👏',
          reply: 'Worth revisiting whenever semester nostalgia hits.',
        },
        {
          id: 'quiet',
          label: 'Quietly nostalgic',
          calm: true,
          reply: 'Groups change as people move on — glad you have this snapshot.',
        },
      ],
    },
    microcopy: {
      loading: 'Scanning the group chaos… sabr rakho.',
      empty: 'Group chat khaali hai — upload an export to start.',
      statsIntro: 'Who starts the plans, who lurks, and peak hostel hours.',
      overTimeIntro: 'Exam spikes, fest rushes, and quiet weeks over time.',
      narrativeIntro: 'Every role in the group, called out kindly.',
    },
  },
  neutral: {
    key: 'neutral',
    label: 'Chat',
    tint: '#F1EDFF',
    tintBorder: '#DDD5FB',
    accentSoft: '#F8F6FF',
    accent: '#CF3A26',
    bubbleTint: '#F1EDFF',
    reactions: ['✨', '💛', '😂', '👏'],
    burstKind: 'stars',
    cleoQuips: [
      'Just honest observations from what is actually in the chat.',
      'Patterns show up clearest when you zoom out.',
    ],
    calmQuips: [
      'Take your time — pause whenever you need.',
      'Old messages can carry weight; read at your own pace.',
    ],
    vibeCheck: {
      prompt: 'How did this read land?',
      options: [
        {
          id: 'accurate',
          label: 'Spot on ✨',
          reply: 'Glad the patterns made sense together.',
        },
        {
          id: 'perspective',
          label: 'Good perspective 💛',
          reply: 'Zooming out makes the quiet shifts easier to see.',
        },
        {
          id: 'pause',
          label: 'A lot to take in',
          calm: true,
          reply: 'Take all the time you need with it.',
        },
      ],
    },
    microcopy: {
      loading: 'Cleo is reading your chat…',
      empty: 'Nothing here yet — upload a WhatsApp export to begin.',
      statsIntro: 'Every pattern in numbers, without the guesswork.',
      overTimeIntro: 'How this conversation moved over time.',
      narrativeIntro: "Cleo's honest reflection, backed by quotes.",
    },
  },
};

export function resolveDomainKey(chatType?: ChatType | string | null): DomainKey {
  if (!chatType) return 'neutral';
  const normalized = chatType.toLowerCase();
  if (normalized === 'romance') return 'romance';
  if (normalized === 'friends' || normalized === 'friendship') return 'friends';
  if (normalized === 'group') return 'group';
  return 'neutral';
}

export function getDomainTheme(chatType?: ChatType | string | null): DomainThemeConfig {
  return DOMAIN_THEMES[resolveDomainKey(chatType)];
}
