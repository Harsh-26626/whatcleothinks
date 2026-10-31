export type HeroMonthKey = 'Jul' | 'Aug' | 'Sep' | 'Oct' | 'Nov' | 'Dec';

export interface HeroSampleMoment {
  month: HeroMonthKey;
  score: number;
  barHeight: number;
  x: number;
  y: number;
  dateChip: string;
  cleoNote: string;
  incoming: {
    sender: string;
    text: string;
    time: string;
  };
  outgoing: {
    sender: string;
    text: string;
    time: string;
  };
}

/**
 * Editable sample moments shown in the Hero demo card (Jul–Dec).
 * Clicking any month on the chart swaps the chat bubbles & Cleo's 1-line note below.
 * Default selected month on initial load is 'Aug'.
 */
export const HERO_SAMPLE_MOMENTS: HeroSampleMoment[] = [
  {
    month: 'Jul',
    score: 54,
    barHeight: 25,
    x: 30,
    y: 42,
    dateChip: '14 Jul 2024',
    cleoNote: 'Easy campus banter finding its rhythm',
    incoming: {
      sender: 'Aarav',
      text: 'Kal ke notes bhej de yaar please 🙏',
      time: '09:18 PM',
    },
    outgoing: {
      sender: 'You',
      text: 'Bhej diye, padh lena time se 😂',
      time: '09:20 PM',
    },
  },
  {
    month: 'Aug',
    score: 82,
    barHeight: 48,
    x: 90,
    y: 18,
    dateChip: '18 Aug 2024',
    cleoNote: '2am check-ins & peak warmth',
    incoming: {
      sender: 'Aarav',
      text: 'Tu soyi nahi abhi tak? 2 baj rahe',
      time: '02:04 AM',
    },
    outgoing: {
      sender: 'You',
      text: 'Nahi, bas abhi sone ja rahi thi ✨',
      time: '02:05 AM',
    },
  },
  {
    month: 'Sep',
    score: 38,
    barHeight: 22,
    x: 150,
    y: 56,
    dateChip: '22 Sep 2024',
    cleoNote: 'Quiet stretch during exam stress',
    incoming: {
      sender: 'Aarav',
      text: 'Sab theek hai na? Busy lag rahi hai',
      time: '06:40 PM',
    },
    outgoing: {
      sender: 'You',
      text: 'Haan bas exams ka thoda stress hai',
      time: '08:12 PM',
    },
  },
  {
    month: 'Oct',
    score: 66,
    barHeight: 35,
    x: 210,
    y: 32,
    dateChip: '19 Oct 2024',
    cleoNote: 'Chai plans bringing the pace back',
    incoming: {
      sender: 'Aarav',
      text: 'Tapri pe chai peene chale shaam ko?',
      time: '04:30 PM',
    },
    outgoing: {
      sender: 'You',
      text: 'Done, 5 baje gate pe milti hu ☕',
      time: '04:32 PM',
    },
  },
  {
    month: 'Nov',
    score: 74,
    barHeight: 40,
    x: 270,
    y: 24,
    dateChip: '11 Nov 2024',
    cleoNote: 'Shared playlists & late replies getting faster',
    incoming: {
      sender: 'Aarav',
      text: 'Playlist bheji hai, sun ke batana',
      time: '11:15 PM',
    },
    outgoing: {
      sender: 'You',
      text: 'On repeat chal rahi hai already 🎧',
      time: '11:22 PM',
    },
  },
  {
    month: 'Dec',
    score: 90,
    barHeight: 54,
    x: 330,
    y: 12,
    dateChip: '25 Dec 2024',
    cleoNote: 'Warmest month of the year',
    incoming: {
      sender: 'Aarav',
      text: 'Iss saal ka best part yahi tha tbh',
      time: '12:08 AM',
    },
    outgoing: {
      sender: 'You',
      text: 'Same. Glad we started talking ❤️',
      time: '12:10 AM',
    },
  },
];

export const DEFAULT_HERO_MONTH: HeroMonthKey = 'Aug';
