import { describe, it, expect } from 'vitest';
import { parseChat, isSystemMessage, cleanMessageText, normalizeText } from '../src/parser.js';

describe('WhatsApp Chat Parser (Hardened)', () => {
  // Helper to generate N dummy messages for count threshold (> 50)
  function makeDummyLines(count: number, prefix: string, dateFormat = 'DD/MM'): string[] {
    const lines: string[] = [];
    for (let i = 1; i <= count; i++) {
      const day = ((i % 25) + 1).toString().padStart(2, '0');
      if (dateFormat === 'MM/DD') {
        // Month first: 07/day/24
        lines.push(`07/${day}/2024, 10:${(i % 50).toString().padStart(2, '0')} AM - Aarav: ${prefix} message ${i}`);
      } else {
        // Day first: day/06/23
        lines.push(`${day}/06/2023, 10:${(i % 50).toString().padStart(2, '0')} - Aarav: ${prefix} message ${i}`);
      }
    }
    return lines;
  }

  it('1. Parses Android 12h format correctly with lowercase and uppercase am/pm and en-dash', () => {
    const prefix = [
      '12/03/24, 9:41 pm - Natasha: Hey, did you reach home?',
      '12/03/24, 9:45 PM – Sam: Yes just reached!',
      '12/03/24, 9:46 p.m. - Natasha: Great, good night',
    ];
    const fullChat = [...prefix, ...makeDummyLines(55, 'filler')].join('\n');
    const result = parseChat(fullChat);

    expect(result.messages.length).toBeGreaterThanOrEqual(53);
    expect(result.messages[0].sender).toBe('Natasha');
    expect(result.messages[0].text).toBe('Hey, did you reach home?');
    expect(result.messages[0].ts.getUTCHours()).toBe(21);
    expect(result.messages[0].ts.getUTCMinutes()).toBe(41);
    expect(result.messages[1].sender).toBe('Sam');
    expect(result.messages[1].text).toBe('Yes just reached!');
    expect(result.messages[2].sender).toBe('Natasha');
    expect(result.messages[2].text).toBe('Great, good night');
  });

  it('2. Parses Android 24h format correctly', () => {
    const prefix = [
      '12/03/2024, 21:41 - Natasha: Still studying?',
      '12/03/2024, 21:43 - Sam: Yeah almost done',
    ];
    const fullChat = [...prefix, ...makeDummyLines(55, 'filler2')].join('\n');
    const result = parseChat(fullChat);

    expect(result.messages[0].sender).toBe('Natasha');
    expect(result.messages[0].text).toBe('Still studying?');
    expect(result.messages[0].ts.getUTCHours()).toBe(21);
    expect(result.messages[0].ts.getUTCMinutes()).toBe(41);
    expect(result.messages[1].ts.getUTCHours()).toBe(21);
    expect(result.messages[1].ts.getUTCMinutes()).toBe(43);
  });

  it('3. Parses iPhone bracket format correctly with seconds and am/pm variations', () => {
    const prefix = [
      '[12/03/24, 9:41:22 PM] Natasha: Morning coffee?',
      '[12/03/24, 9:45:10 PM]: Sam: Absolutely, let us meet',
      '[12/03/2024, 21:50:00] Natasha: See you at 10',
    ];
    const fullChat = [...prefix, ...makeDummyLines(55, 'filler3')].join('\n');
    const result = parseChat(fullChat);

    expect(result.messages[0].sender).toBe('Natasha');
    expect(result.messages[0].text).toBe('Morning coffee?');
    expect(result.messages[0].ts.getUTCHours()).toBe(21);
    expect(result.messages[0].ts.getUTCSeconds()).toBe(22);
    expect(result.messages[1].sender).toBe('Sam');
    expect(result.messages[1].text).toBe('Absolutely, let us meet');
    expect(result.messages[2].sender).toBe('Natasha');
    expect(result.messages[2].text).toBe('See you at 10');
  });

  it('4. Correctly detects month-first dates (US format e.g. 7/26/24, 12:21 PM)', () => {
    const prefix = [
      '7/26/24, 12:21 PM - Aarav: Hey Meera',
      '7/27/24, 1:15 PM - Meera: Hey Aarav, free today?',
      '8/02/24, 10:00 AM - Aarav: Let us grab coffee',
    ];
    // Fillers with MM/DD where day is 1..25, month is 07 (so day exceeds 12 for many)
    const fullChat = [...prefix, ...makeDummyLines(55, 'us_date', 'MM/DD')].join('\n');
    const result = parseChat(fullChat);

    // 7/26/24 -> July 26, 2024
    expect(result.messages[0].ts.getUTCFullYear()).toBe(2024);
    expect(result.messages[0].ts.getUTCMonth()).toBe(6); // 0-indexed: 6 is July
    expect(result.messages[0].ts.getUTCDate()).toBe(26);

    // 8/02/24 -> August 2, 2024
    expect(result.messages[2].ts.getUTCMonth()).toBe(7); // August
    expect(result.messages[2].ts.getUTCDate()).toBe(2);

    expect(result.dateRange.start).toBe('2024-07-26');
  });

  it('5. Ambiguous dates default to DD/MM (India standard) when no number > 12 appears as day', () => {
    // 05/06/2023 -> 5th June (ambiguous since both 5 and 6 <= 12)
    const prefix = [
      '05/06/2023, 10:00 am - Natasha: 5th June meeting',
      '06/07/2023, 11:00 am - Sam: 6th July follow up',
    ];
    // Dummy lines with only days 1..10 so no day > 12 exists anywhere
    const dummyLines: string[] = [];
    for (let i = 1; i <= 55; i++) {
      const day = ((i % 10) + 1).toString().padStart(2, '0');
      dummyLines.push(`${day}/06/2023, 10:${(i % 50).toString().padStart(2, '0')} - Sam: filler ${i}`);
    }
    const fullChat = [...prefix, ...dummyLines].join('\n');
    const result = parseChat(fullChat);

    // 05/06 -> Day 5, Month 6 (June)
    expect(result.messages[0].ts.getUTCDate()).toBe(5);
    expect(result.messages[0].ts.getUTCMonth()).toBe(5); // June
  });

  it('6. Handles multi-line messages cleanly', () => {
    const prefix = [
      '12/03/24, 10:00 am - Natasha: First line of message\nSecond line of message\nThird line here',
      '12/03/24, 10:05 am - Sam: Received all three lines cleanly',
    ];
    const fullChat = [...prefix, ...makeDummyLines(55, 'filler4')].join('\n');
    const result = parseChat(fullChat);

    expect(result.messages[0].text).toBe('First line of message\nSecond line of message\nThird line here');
    expect(result.messages[1].text).toBe('Received all three lines cleanly');
  });

  it('7. Drops system messages, security code changes, and media omitted variants', () => {
    const prefix = [
      '12/03/24, 10:00 am - Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.',
      '12/03/24, 10:01 am - Your security code with Aarav changed. Tap to learn more.',
      '12/03/24, 10:02 am - Aarav\'s security code changed. Tap to learn more.',
      '12/03/24, 10:03 am - Natasha: Check this photo',
      '12/03/24, 10:04 am - Natasha: <Media omitted>',
      '12/03/24, 10:05 am - Sam: image omitted',
      '12/03/24, 10:06 am - Sam: sticker omitted',
      '12/03/24, 10:07 am - Natasha: video omitted',
      '12/03/24, 10:08 am - Sam: audio omitted',
      '12/03/24, 10:09 am - Natasha: GIF omitted',
      '12/03/24, 10:10 am - Sam: Contact card omitted',
      '12/03/24, 10:11 am - Natasha: document omitted',
      '12/03/24, 10:12 am - Sam: This message was deleted',
      '12/03/24, 10:13 am - Natasha: You deleted this message',
      '12/03/24, 10:14 am - Sam: Nice picture!',
    ];
    const fullChat = [...prefix, ...makeDummyLines(55, 'filler5')].join('\n');
    const result = parseChat(fullChat);

    const texts = result.messages.map((m) => m.text);
    expect(texts).toContain('Check this photo');
    expect(texts).toContain('Nice picture!');
    expect(texts).not.toContain('<Media omitted>');
    expect(texts).not.toContain('image omitted');
    expect(texts).not.toContain('sticker omitted');
    expect(texts).not.toContain('video omitted');
    expect(texts).not.toContain('audio omitted');
    expect(texts).not.toContain('GIF omitted');
    expect(texts).not.toContain('Contact card omitted');
    expect(texts).not.toContain('document omitted');
    expect(texts).not.toContain('This message was deleted');
    expect(texts).not.toContain('You deleted this message');
    expect(texts).not.toContain('Your security code with Aarav changed. Tap to learn more.');

    expect(new Set(result.participants)).toEqual(new Set(['Aarav', 'Sam', 'Natasha']));
    expect(result.participants).not.toContain('Messages and calls are end-to-end encrypted');
  });

  it('8. Handles <This message was edited> properly: strips tag and keeps text; drops if empty', () => {
    const prefix = [
      '12/03/24, 10:00 am - Natasha: Let us meet at 6 pm <This message was edited>',
      '12/03/24, 10:02 am - Sam: <This message was edited>',
      '12/03/24, 10:05 am - Sam: Perfect, see you then',
    ];
    const fullChat = [...prefix, ...makeDummyLines(55, 'edited_test')].join('\n');
    const result = parseChat(fullChat);

    expect(result.messages[0].text).toBe('Let us meet at 6 pm');
    expect(result.messages[1].text).toBe('Perfect, see you then');
    // Sam's empty edited message was dropped
    expect(result.messages.map((m) => m.text)).not.toContain('<This message was edited>');
    expect(result.messages.map((m) => m.text)).not.toContain('');
  });

  it('9. Handles Unicode whitespace, narrow no-break space U+202F, LTR marks, RTL marks, and BOM', () => {
    const sample = '\uFEFF12/03/24, 9:41\u202FPM - \u200ENatasha\u200F: \u200BHello with unicode space';
    const normalized = normalizeText(sample);
    expect(normalized).toBe('12/03/24, 9:41 PM - Natasha: Hello with unicode space');

    const chat = [
      sample,
      '12/03/24, 9:42 PM - Sam: Looks clear',
      ...makeDummyLines(55, 'unicode'),
    ].join('\n');
    const result = parseChat(chat);

    expect(result.messages[0].sender).toBe('Natasha');
    expect(result.messages[0].text).toBe('Hello with unicode space');
  });

  it('10. Multi-line system notification does not leak into previous or subsequent messages', () => {
    const prefix = [
      '12/03/24, 9:00 am - Natasha: First real message',
      '12/03/24, 9:05 am - Messages and calls are end-to-end encrypted.\nNo one outside of this chat can read or listen.\nNot even WhatsApp.',
      '12/03/24, 9:10 am - Sam: Second real message',
    ];
    const fullChat = [...prefix, ...makeDummyLines(55, 'leak_test')].join('\n');
    const result = parseChat(fullChat);

    expect(result.messages[0].text).toBe('First real message');
    expect(result.messages[1].text).toBe('Second real message');
  });

  it('11. cleanMessageText helper handles various casings and spacing', () => {
    expect(cleanMessageText('Hello <This message was edited>')).toBe('Hello');
    expect(cleanMessageText('Hello <this message was edited>')).toBe('Hello');
    expect(cleanMessageText('<This message was edited>')).toBe('');
  });

  it('12. Throws too_short if chat has fewer than 50 valid messages', () => {
    const shortChat = [
      '12/03/24, 9:41 pm - Natasha: Hello',
      '12/03/24, 9:42 pm - Sam: Hey',
    ].join('\n');

    expect(() => parseChat(shortChat)).toThrow('too_short');
  });
});
