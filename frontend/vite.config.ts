import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { tourCards, tourChat, tourCopy, tourNumber, tourStats, tourTrend } from './src/components/landing/cinematicContent';

function staticTour() {
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const { totalMessages, lateNightPct, replyMedianMinutes, shareOfVoice, topEmojis } = tourStats;
  const values = [
    [`Measured from the chat: ${tourNumber.format(totalMessages)}`, `Meera ${replyMedianMinutes.Meera} min · Aarav ${replyMedianMinutes.Aarav} min`],
    [`Meera ${shareOfVoice.Meera}% · Aarav ${shareOfVoice.Aarav}%`, `${lateNightPct}% of messages`],
    [`AI interpretation, not a relationship score. ${tourTrend.map(({ month, closeness }) => `${month} ${closeness ?? 'unavailable'}`).join(', ')}`, `Meera ${topEmojis.Meera.join(' ')} · Aarav ${topEmojis.Aarav.join(' ')}`],
  ];
  return `<noscript><main style="max-width:44rem;margin:2rem auto;padding:0 1rem;color:#1c1a33;font-family:Figtree,system-ui,sans-serif">
    <p><strong>Cleo</strong></p><h1>${escape(tourCopy.headline)}</h1><p>${escape(tourCopy.intro)}</p>
    <p>${escape(tourCopy.caption)}</p><ul>${tourChat.map(([name, message]) => `<li><strong>${escape(name)}:</strong> ${escape(message)}</li>`).join('')}</ul>
    <h2>Inside the report</h2>${tourCards.map(([front, , back], i) => `<h3>${escape(front)}</h3><p>${escape(values[i][0])}</p><h3>${escape(back)}</h3><p>${escape(values[i][1])}</p>`).join('')}
    <h2>Cleo · AI interpretation</h2><p>${escape(tourCopy.interpretation)}</p>
    <h2>Cleo Wrapped</h2><p>The highlights, in one recap.</p>
    <h2>Privacy and getting started</h2><p>${escape(tourCopy.privacy)}</p><p>Enable JavaScript to create an account and start a report.</p>
  </main></noscript>`;
}

export default defineConfig({
  plugins: [react(), {
    name: 'cleo-static-tour-fallback',
    transformIndexHtml: html => html.replace('<!-- CLEO_STATIC_TOUR -->', staticTour()),
  }],
  server: {
    port: 5173,
    host: true,
  },
});
