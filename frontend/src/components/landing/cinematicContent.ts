import { SAMPLE_REPORT } from '../../fixtures/sampleReport';

export const tourCopy = {
  headline: 'Your WhatsApp chat, month by month.',
  intro: 'Measured stats. Cleo’s AI read.',
  caption: 'Fictional chat · Aarav & Meera',
  interpretation: 'September went quiet. Then the chat picked up.',
  privacy: 'Cleo receives your file for preview; if you continue, an AI provider analyzes chat text and any note. Saved reports may include quotes.',
};
export const tourChat = [
  ['Aarav', 'Yaar, kitne messages?'],
  ['Meera', 'Aadhe toh mere hain 😂'],
  ['Aarav', 'Wah, instant reply.'],
  ['Meera', '2 baje bhi online?'],
  ['Aarav', 'Exams mein chat quiet thi.'],
  ['Meera', 'Bas 😭 reactions.'],
] as const;

export const { stats: tourStats, monthly } = SAMPLE_REPORT;
const months = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
export const tourTrend = monthly.map(({ month, closeness }) => ({
  month: months.format(new Date(`${month}-01T00:00:00Z`)), closeness,
}));
export const tourNumber = new Intl.NumberFormat('en-IN');
export const tourCards = [
  ['Total messages', 'Reply times', 'Median reply time'],
  ['Share of messages', 'Late-night activity', '10 pm–4 am'],
  ['Closeness over time', 'Emojis', 'Signature emojis'],
] as const;
