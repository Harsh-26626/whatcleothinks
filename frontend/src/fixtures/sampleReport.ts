import { Report } from '../types';

export const SAMPLE_REPORT: Report & Required<Pick<Report, 'stats' | 'monthly'>> = {
  id: "8f9b42e6-7b89-4d62-9e23-3e74b5c719a0",
  title: "Aarav and Meera",
  chatType: "romance",
  persona: "cleo",
  status: "done",
  stage: "done",
  errorCode: null,
  createdAt: "2024-12-26T10:00:00Z",
  completedAt: "2024-12-26T10:01:14Z",
  participants: [
    { name: "Meera", isMe: false },
    { name: "Aarav", isMe: true }
  ],
  dateRange: { start: "2024-07-13", end: "2024-12-25" },
  stats: {
    totalMessages: 3518,
    bySender: { Meera: 1953, Aarav: 1565 },
    shareOfVoice: { Meera: 56, Aarav: 44 },
    initiationPct: { Meera: 49, Aarav: 51 },
    replyMedianMinutes: { Meera: 4.2, Aarav: 6.8 },
    recordDay: { date: "2024-12-25", count: 406 },
    longestStreakDays: 11,
    longestSilenceDays: 8,
    hourly: [
      120, 85, 42, 10, 4, 1, 6, 18, 45, 98, 140, 180, 210, 195, 175, 160, 190, 245, 310, 340, 360, 290, 250, 194
    ],
    lateNightPct: 26,
    daily: {
      "2024-07-13": 24,
      "2024-07-14": 42,
      "2024-07-20": 31,
      "2024-08-05": 88,
      "2024-08-18": 95,
      "2024-09-10": 45,
      "2024-09-18": 60,
      "2024-10-12": 112,
      "2024-10-24": 140,
      "2024-11-14": 180,
      "2024-12-10": 130,
      "2024-12-25": 406
    },
    topWords: {
      Meera: ["theek", "class", "exam", "college", "ghar"],
      Aarav: ["waiting", "reach", "class", "kal", "batao"]
    },
    topEmojis: {
      Meera: ["😭", "😂", "✨"],
      Aarav: ["😭", "🤣", "🫡"]
    }
  },
  monthly: [
    {
      month: "2024-07",
      messages: 340,
      bySender: { Meera: 185, Aarav: 155 },
      initiationPct: { Meera: 50, Aarav: 50 },
      replyMedianMinutes: { Meera: 4.8, Aarav: 5.2 },
      avgMessageLength: 30.1,
      lateNightPct: 22,
      closeness: 72,
      mood: "Quick updates and settling into daily contact"
    },
    {
      month: "2024-08",
      messages: 612,
      bySender: { Meera: 330, Aarav: 282 },
      initiationPct: { Meera: 45, Aarav: 55 },
      replyMedianMinutes: { Meera: 3.1, Aarav: 5.0 },
      avgMessageLength: 31.4,
      lateNightPct: 38,
      closeness: 86,
      mood: "Talking every day late into the night"
    },
    {
      month: "2024-09",
      messages: 310,
      bySender: { Meera: 180, Aarav: 130 },
      initiationPct: { Meera: 44, Aarav: 56 },
      replyMedianMinutes: { Meera: 6.5, Aarav: 8.1 },
      avgMessageLength: 24.0,
      lateNightPct: 15,
      closeness: 58,
      mood: "A quiet dip as exam schedules got busy"
    },
    {
      month: "2024-10",
      messages: 412,
      bySender: { Meera: 232, Aarav: 180 },
      initiationPct: { Meera: 51, Aarav: 49 },
      replyMedianMinutes: { Meera: 4.0, Aarav: 6.2 },
      avgMessageLength: 32.8,
      lateNightPct: 25,
      closeness: 75,
      mood: "Back to regular evening check-ins"
    },
    {
      month: "2024-11",
      messages: 480,
      bySender: { Meera: 276, Aarav: 204 },
      initiationPct: { Meera: 49, Aarav: 51 },
      replyMedianMinutes: { Meera: 3.9, Aarav: 5.5 },
      avgMessageLength: 33.1,
      lateNightPct: 28,
      closeness: 82,
      mood: "Shared daily routines and quick replies"
    },
    {
      month: "2024-12",
      messages: 590,
      bySender: { Meera: 330, Aarav: 260 },
      initiationPct: { Meera: 53, Aarav: 47 },
      replyMedianMinutes: { Meera: 3.2, Aarav: 4.5 },
      avgMessageLength: 35.0,
      lateNightPct: 35,
      closeness: 91,
      mood: "High message volume and a record holiday exchange"
    }
  ],
  narrative: {
    intro: [
      "Across six months and 3,500 messages, the two of you kept an even balance. Neither person carried the conversation alone.",
      "Meera sent 56% of the messages, and you started 51% of the conversations. That equal split makes the chat feel steady rather than one-sided."
    ],
    sections: [
      {
        heading: "Finding a rhythm",
        paragraphs: [
          "July began with short updates between classes. Replies were fast, but mainly focused on college logistics.",
          "By August, conversations moved into late evenings. You started asking about each other's day, and replies stretched past midnight."
        ],
        quotes: [
          { id: 102, sender: "Meera", text: "Class ke baad canteen me milte hain", ts: "2024-07-14T09:12:00" },
          { id: 488, sender: "Aarav", text: "Tu soyi nahi abhi tak? 2 baj rahe", ts: "2024-08-18T02:04:00" }
        ]
      },
      {
        heading: "The quiet dip in September",
        paragraphs: [
          "September was the slowest month. Message count dropped by half, and replies took twice as long.",
          "The tone did not look strained—just busy. Messages turned into short practical notes about assignments and travel."
        ],
        quotes: [
          { id: 1420, sender: "Meera", text: "Aaj bilkul time nahi mila padhai se", ts: "2024-09-18T18:40:00" }
        ]
      },
      {
        heading: "Picking back up in November",
        paragraphs: [
          "Once exams passed, the pace returned quickly. You were back to checking in during the day and trading commentary about campus.",
          "The conversation did not need a formal restart. Both of you simply picked up where things left off."
        ],
        quotes: [
          { id: 2105, sender: "Aarav", text: "Kal canteen me wait kar raha hu, jaldi aana", ts: "2024-11-14T11:20:00" }
        ]
      },
      {
        heading: "The holiday peak",
        paragraphs: [
          "December 25 was your busiest day of the year, with 406 messages sent.",
          "You traded quick replies throughout the evening without long pauses."
        ],
        quotes: [
          { id: 3120, sender: "Meera", text: "Poora din sirf memes discuss karne me nikal gaya 😭", ts: "2024-12-25T21:15:00" }
        ]
      },
      {
        heading: "Cleo's read for you",
        paragraphs: [
          "Quiet stretches in September did not hurt the relationship. You both return to the conversation naturally when schedules clear up.",
          "Keep speaking up when you have something on your mind. That straightforward habit is what keeps this chat easy."
        ],
        quotes: []
      }
    ],
    turningPoints: [
      {
        month: "2024-08",
        title: "Late night shift",
        note: "Closeness rose to 86 as late-night chats doubled."
      },
      {
        month: "2024-09",
        title: "Exam pause",
        note: "Messages slowed down during midterms before rebounding."
      },
      {
        month: "2024-12",
        title: "406-message record",
        note: "Christmas day set the peak message count for the entire period."
      }
    ],
    closing: [
      "The steady give-and-take you have built here works well. Keep it simple and keep talking."
    ],
    safetyNote: null
  }
};

export const SAMPLE_REPORT_V2: Report = {
  id: "v2-sample-aarav-meera",
  title: "Aarav and Meera (V2 Report)",
  chatType: "romance",
  persona: "cleo",
  status: "done",
  stage: "done",
  errorCode: null,
  createdAt: "2024-12-26T12:00:00Z",
  completedAt: "2024-12-26T12:01:25Z",
  participants: [
    { name: "Aarav", isMe: true },
    { name: "Meera", isMe: false }
  ],
  dateRange: { start: "2023-01-10", end: "2024-12-25" },
  stats: {
    totalMessages: 4520,
    bySender: { Aarav: 2310, Meera: 2210 },
    shareOfVoice: { Aarav: 51, Meera: 49 },
    initiationPct: { Aarav: 56, Meera: 44 },
    replyMedianMinutes: { Aarav: 1, Meera: 0 },
    replyTime: {
      Aarav: {
        medianSeconds: 45,
        p75Seconds: 180,
        slowReplies: 12,
        restarts: 4,
        turnChanges: 140
      },
      Meera: {
        medianSeconds: 240,
        p75Seconds: 900,
        slowReplies: 22,
        restarts: 6,
        turnChanges: 135
      }
    },
    recordDay: { date: "2024-12-25", count: 320, needsContentCheck: false },
    longestStreakDays: 14,
    longestSilenceDays: 48,
    silences: [
      { start: "2023-05-12", end: "2023-06-29", days: 48, restartedBy: "Meera" },
      { start: "2024-02-10", end: "2024-03-04", days: 22, restartedBy: "Aarav" }
    ],
    facts: {
      today: "2024-12-28",
      firstMessage: "2023-01-10",
      lastMessage: "2024-12-25",
      daysSinceLast: 3,
      analysedRange: { start: "2023-01-10", end: "2024-12-25" },
      recordDay: { date: "2024-12-25", count: 320, needsContentCheck: false },
      initiation: {
        overall: {
          Aarav: { pct: 56, events: 19 },
          Meera: { pct: 44, events: 15 }
        }
      },
      firsts: [
        { type: "restart_after_silence", person: "Meera", date: "2023-06-29" }
      ],
      lastMessages: [
        { id: 4519, sender: "Meera", text: "Reach home safely!", ts: "2024-12-25T23:45:00" },
        { id: 4520, sender: "Aarav", text: "Reached. Goodnight!", ts: "2024-12-25T23:48:00" }
      ]
    },
    hourly: [
      140, 95, 30, 8, 2, 0, 5, 20, 60, 110, 150, 200, 240, 210, 190, 180, 210, 270, 330, 380, 410, 320, 280, 210
    ],
    lateNightPct: 24,
    daily: {
      "2023-01-10": 15,
      "2023-02-14": 45,
      "2023-03-20": 60,
      "2023-04-18": 75,
      "2023-05-10": 8,
      "2023-06-30": 32,
      "2023-08-15": 90,
      "2023-10-24": 110,
      "2023-12-31": 180,
      "2024-01-15": 40,
      "2024-02-08": 50,
      "2024-03-05": 65,
      "2024-05-10": 95,
      "2024-07-12": 140,
      "2024-08-15": 210,
      "2024-10-18": 120,
      "2024-12-25": 320
    },
    topWords: {
      Aarav: ["kal", "hey", "canteen", "class", "theek"],
      Meera: ["theek", "exam", "sorry", "pata", "ghar"]
    },
    topEmojis: {
      Aarav: ["😂", "🫡", "🤞"],
      Meera: ["😭", "✨", "❤️"]
    }
  },
  periods: [
    {
      start: "2023-01-01",
      end: "2023-02-28",
      label: "Jan–Feb 2023",
      months: 2,
      messages: 380,
      activityPerMonth: 190,
      bySender: { Aarav: 200, Meera: 180 },
      initiation: { Aarav: { pct: 60, events: 3 }, Meera: { pct: 40, events: 2 } },
      replyMedianSeconds: { Aarav: 40, Meera: 210 },
      avgMessageLength: 28,
      lateNightPct: 18,
      tone: 72,
      toneReason: "Light get-to-know check-ins",
      mood: "Getting acquainted",
      keyEvents: ["First contact on campus"],
      intense: false,
      silent: false
    },
    {
      start: "2023-03-01",
      end: "2023-04-30",
      label: "Mar–Apr 2023",
      months: 2,
      messages: 560,
      activityPerMonth: 280,
      bySender: { Aarav: 290, Meera: 270 },
      initiation: { Aarav: { pct: 55, events: 4 }, Meera: { pct: 45, events: 3 } },
      replyMedianSeconds: { Aarav: 45, Meera: 220 },
      avgMessageLength: 30,
      lateNightPct: 25,
      tone: 84,
      toneReason: "Warm shared study sessions and evening calls",
      mood: "Growing closeness",
      keyEvents: ["Regular study check-ins"],
      intense: false,
      silent: false
    },
    {
      start: "2023-05-01",
      end: "2023-06-30",
      label: "May–Jun 2023",
      months: 2,
      messages: 14,
      activityPerMonth: 7,
      bySender: { Aarav: 8, Meera: 6 },
      initiation: { Aarav: { pct: 50, events: 1 }, Meera: { pct: 50, events: 1 } },
      replyMedianSeconds: { Aarav: 900, Meera: 1200 },
      avgMessageLength: 15,
      lateNightPct: 5,
      tone: null, // Tone gap!
      toneReason: "Insufficient volume",
      mood: "Summer silence",
      keyEvents: ["48-day silence gap"],
      intense: false,
      silent: true
    },
    {
      start: "2023-07-01",
      end: "2023-08-31",
      label: "Jul–Aug 2023",
      months: 2,
      messages: 490,
      activityPerMonth: 245,
      bySender: { Aarav: 250, Meera: 240 },
      initiation: { Aarav: { pct: 40, events: 2 }, Meera: { pct: 60, events: 3 } },
      replyMedianSeconds: { Aarav: 50, Meera: 230 },
      avgMessageLength: 31,
      lateNightPct: 22,
      tone: 78,
      toneReason: "Warm restart after the long summer gap",
      mood: "Reconnecting after break",
      keyEvents: ["Restarted after silence"],
      intense: false,
      silent: false
    },
    {
      start: "2023-09-01",
      end: "2023-10-31",
      label: "Sep–Oct 2023",
      months: 2,
      messages: 620,
      activityPerMonth: 310,
      bySender: { Aarav: 310, Meera: 310 },
      initiation: { Aarav: { pct: 50, events: 3 }, Meera: { pct: 50, events: 3 } },
      replyMedianSeconds: { Aarav: 42, Meera: 215 },
      avgMessageLength: 33,
      lateNightPct: 28,
      tone: 85,
      toneReason: "Comfortable daily rhythm and shared jokes",
      mood: "Steady warmth",
      keyEvents: ["Festival season hangouts"],
      intense: false,
      silent: false
    },
    {
      start: "2023-11-01",
      end: "2023-12-31",
      label: "Nov–Dec 2023",
      months: 2,
      messages: 710,
      activityPerMonth: 355,
      bySender: { Aarav: 360, Meera: 350 },
      initiation: { Aarav: { pct: 55, events: 4 }, Meera: { pct: 45, events: 3 } },
      replyMedianSeconds: { Aarav: 44, Meera: 240 },
      avgMessageLength: 32,
      lateNightPct: 30,
      tone: 88,
      toneReason: "Frequent late-night conversations and plans",
      mood: "High warmth and closeness",
      keyEvents: ["New Year countdown together"],
      intense: false,
      silent: false
    },
    {
      start: "2024-01-01",
      end: "2024-02-29",
      label: "Jan–Feb 2024",
      months: 2,
      messages: 280,
      activityPerMonth: 140,
      bySender: { Aarav: 150, Meera: 130 },
      initiation: { Aarav: { pct: 60, events: 2 }, Meera: { pct: 40, events: 1 } },
      replyMedianSeconds: { Aarav: 60, Meera: 300 },
      avgMessageLength: 24,
      lateNightPct: 14,
      tone: 60,
      toneReason: "Mid-semester slowdown and 22-day pause",
      mood: "Quiet lull",
      keyEvents: ["22-day gap"],
      intense: false,
      silent: false
    },
    {
      start: "2024-03-01",
      end: "2024-04-30",
      label: "Mar–Apr 2024",
      months: 2,
      messages: 480,
      activityPerMonth: 240,
      bySender: { Aarav: 250, Meera: 230 },
      initiation: { Aarav: { pct: 55, events: 3 }, Meera: { pct: 45, events: 2 } },
      replyMedianSeconds: { Aarav: 46, Meera: 235 },
      avgMessageLength: 29,
      lateNightPct: 20,
      tone: 75,
      toneReason: "Recovering steady pace",
      mood: "Steady conversation",
      keyEvents: ["Project collaboration"],
      intense: false,
      silent: false
    },
    {
      start: "2024-05-01",
      end: "2024-06-30",
      label: "May–Jun 2024",
      months: 2,
      messages: 510,
      activityPerMonth: 255,
      bySender: { Aarav: 260, Meera: 250 },
      initiation: { Aarav: { pct: 50, events: 2 }, Meera: { pct: 50, events: 2 } },
      replyMedianSeconds: { Aarav: 45, Meera: 220 },
      avgMessageLength: 31,
      lateNightPct: 22,
      tone: 79,
      toneReason: "Consistent back and forth",
      mood: "Smooth summer contact",
      keyEvents: ["Internship updates"],
      intense: false,
      silent: false
    },
    {
      start: "2024-07-01",
      end: "2024-08-31",
      label: "Jul–Aug 2024",
      months: 2,
      messages: 940,
      activityPerMonth: 470,
      bySender: { Aarav: 480, Meera: 460 },
      initiation: { Aarav: { pct: 52, events: 5 }, Meera: { pct: 48, events: 4 } },
      replyMedianSeconds: { Aarav: 35, Meera: 180 },
      avgMessageLength: 35,
      lateNightPct: 35,
      tone: 38, // Low tone with high activity = INTENSE!
      toneReason: "Heavy rapid-fire exchanges following misunderstanding",
      mood: "High friction and difficult talks",
      keyEvents: ["Conflict over boundaries"],
      intense: true, // INTENSE SHADED BAND!
      silent: false
    },
    {
      start: "2024-09-01",
      end: "2024-10-31",
      label: "Sep–Oct 2024",
      months: 2,
      messages: 530,
      activityPerMonth: 265,
      bySender: { Aarav: 270, Meera: 260 },
      initiation: { Aarav: { pct: 50, events: 3 }, Meera: { pct: 50, events: 3 } },
      replyMedianSeconds: { Aarav: 48, Meera: 240 },
      avgMessageLength: 29,
      lateNightPct: 20,
      tone: 70,
      toneReason: "Healing the rift with thoughtful apologies",
      mood: "Rebuilding trust",
      keyEvents: ["Clear alignment talks"],
      intense: false,
      silent: false
    },
    {
      start: "2024-11-01",
      end: "2024-12-31",
      label: "Nov–Dec 2024",
      months: 2,
      messages: 880,
      activityPerMonth: 440,
      bySender: { Aarav: 440, Meera: 440 },
      initiation: { Aarav: { pct: 54, events: 5 }, Meera: { pct: 46, events: 4 } },
      replyMedianSeconds: { Aarav: 42, Meera: 210 },
      avgMessageLength: 34,
      lateNightPct: 32,
      tone: 86,
      toneReason: "Warm, grounded, open communication",
      mood: "Deep closeness and closure",
      keyEvents: ["Busiest day on Christmas"],
      intense: false,
      silent: false
    }
  ],
  narrative: {
    intro: ["This report explores your conversation history across 2023 and 2024."],
    thesis: "You built a resilient dynamic that survived distance and conflict through candid check-ins.",
    safetyNote: "If old disagreements or difficult feelings come up while reading this, remember to take a breath. Helplines like Tele-MANAS (14416 in India) are always available if you need to talk to someone.",
    opening: {
      patternId: "p1",
      patternLine: "Aarav, when things between you and Meera got warm, you had a habit of stepping back before she had asked you for anything.",
      proof: [
        "On 14 February 2023, you waited six hours before answering a simple question after a long evening walk.",
        "On 24 October 2023, you shifted to formal polite updates right after trading notes for hours.",
        "On 15 August 2024, after two weeks of daily contact, you answered with single words until she called."
      ],
      turn: "Yet you spent most of this chat showing up for her: the shared notes, the late-night tea check-ins, the exam study sessions.",
      whyYoureHere: "Today is 28 December 2024. The last message was sent on 25 December 2024, 3 days ago. You are probably reading this now to understand whether the quiet after the holidays is a pause or a drift."
    },
    patterns: [
      {
        id: "p1",
        name: "Pre-emptive step-back",
        line: "Aarav, when things between you and Meera got warm, you had a habit of stepping back before she had asked you for anything.",
        looksLike: "Going quiet or switching to one-word answers right after periods of intense shared warmth.",
        protectsFrom: "It reads like it kept you safe from feeling vulnerable or over-committed.",
        evidenceIds: [45, 110, 210],
        evidence: [
          { id: 45, sender: "Aarav", text: "Theek hai baad me baat karte hai.", ts: "2023-02-14T22:30:00" },
          { id: 110, sender: "Aarav", text: "Sure, noting it down.", ts: "2023-10-24T18:45:00" },
          { id: 210, sender: "Aarav", text: "K.", ts: "2024-08-15T21:10:00" }
        ]
      }
    ],
    chapters: [
      {
        title: "How you two built your rhythm",
        kind: "history",
        paragraphs: [
          "The conversation started tentatively in January 2023 with campus updates, but by March you were trading notes and staying up until 2 a.m.",
          "What stands out is how quickly your shorthand developed: half-sentences, shared jokes about professors, and unprompted check-ins."
        ],
        exchanges: [
          {
            label: "18 April 2023",
            date: "2023-04-18",
            messages: [
              { id: 75, sender: "Meera", text: "Library me seat mil gayi?", ts: "2023-04-18T14:15:00" },
              { id: 76, sender: "Aarav", text: "Haan, corner table. Chai leke aa raha hu.", ts: "2023-04-18T14:16:00" },
              { id: 77, sender: "Meera", text: "Extra sugar please 🙏", ts: "2023-04-18T14:16:30" }
            ]
          }
        ]
      },
      {
        title: "The summer pause and who reached back",
        kind: "turning_point",
        paragraphs: [
          "Between May and June 2023, the chat went silent for 48 consecutive days.",
          "Neither person forced small talk. When Meera restarted on June 29, you responded within minutes without drama."
        ],
        exchanges: [
          {
            label: "29 June 2023",
            date: "2023-06-29",
            messages: [
              { id: 101, sender: "Meera", text: "Hey! Semester registration form dekha?", ts: "2023-06-29T11:20:00" },
              { id: 102, sender: "Aarav", text: "Just saw it. Dono electives match kar rahe hain?", ts: "2023-06-29T11:21:00" },
              { id: 103, sender: "Meera", text: "Haan! Same section choose karte hain.", ts: "2023-06-29T11:22:00" }
            ]
          }
        ]
      },
      {
        title: "What you did well: Holding space without pressure",
        kind: "what_you_did_well",
        paragraphs: [
          "During exam periods and family travel, you consistently let Meera have space without guilt-tripping or passive aggression.",
          "When she was stressed about finals, you sent notes without expecting an immediate conversation in return."
        ],
        exchanges: [
          {
            label: "18 October 2024",
            date: "2024-10-18",
            messages: [
              { id: 301, sender: "Aarav", text: "Shared the unit 4 summary notes on Drive. No need to reply, just focus on revising.", ts: "2024-10-18T10:05:00" },
              { id: 302, sender: "Meera", text: "You are a lifesaver 😭 thank you so much!", ts: "2024-10-18T10:07:00" }
            ]
          }
        ]
      },
      {
        title: "The August friction and candid repair",
        kind: "conflict",
        paragraphs: [
          "August 2024 was your most intense period: 940 messages and a tone drop to 38.",
          "A misunderstanding over plans escalated into late-night arguments. But neither of you ghosted; you stayed in the conversation until it was settled."
        ],
        exchanges: [
          {
            label: "15 August 2024",
            date: "2024-08-15",
            messages: [
              { id: 410, sender: "Meera", text: "It felt like you dismissed what I said yesterday.", ts: "2024-08-15T22:40:00" },
              { id: 411, sender: "Aarav", text: "I did not mean to dismiss you, but I understand why it felt that way. Let me explain what happened.", ts: "2024-08-15T22:42:00" },
              { id: 412, sender: "Meera", text: "Thanks for saying that. Let us talk tomorrow calmly.", ts: "2024-08-15T22:45:00" }
            ]
          }
        ]
      }
    ],
    sections: [
      {
        heading: "The rhythm of your connection",
        paragraphs: ["Across two years, your conversation evolved from tentative campus check-ins into an established routine."],
        quotes: [
          { id: 4519, sender: "Meera", text: "Reach home safely!", ts: "2024-12-25T23:45:00" }
        ]
      }
    ],
    turningPoints: [
      {
        month: "2023-06",
        date: "2023-06-29",
        label: "Jun 2023",
        title: "The Summer Restart",
        note: "After 48 days of silence, Meera reached back out."
      },
      {
        month: "2024-08",
        date: "2024-08-15",
        label: "Aug 2024",
        title: "The Conflict Month",
        note: "A 940-message period with low tone where boundaries were addressed."
      },
      {
        month: "2024-12",
        date: "2024-12-25",
        label: "Dec 2024",
        title: "Busiest Day Record",
        note: "320 messages exchanged on Christmas Day with high warmth."
      }
    ],
    closing: [
      "Keep saying what you mean. That direct habit is what preserved this connection."
    ]
  }
};

