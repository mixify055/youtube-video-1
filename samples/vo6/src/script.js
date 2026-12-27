/**
 * Beat sheet for video 6 — “The missing playbook: from shipped code to your
 * first paying users” (07:06). Single source of truth shared by the film engine
 * (src/main.js), the 3D world shots (src/world.js), the 2D board drawers
 * (src/boards.js) and the soundtrack builder (audio/build.mjs).
 *
 * Every beat is a pure function of time: [t0, t1) plus its content props.
 * Cue times are absolute seconds on the same clock as the voiceover.
 *
 * Kinds:
 *   'world' — a Three.js shot of the Loop District set (src/world.js)
 *   everything else — a 2D editorial board (src/boards.js)
 */

export const DURATION = 426.2;

export const CHAPTERS = [
  { id: 'ch0', n: '00', name: 'Cold open · Built in a weekend', t0: 0, t1: 59.86 },
  { id: 'ch1', n: '01', name: 'Part one · The dopamine trap', t0: 59.86, t1: 118.82 },
  { id: 'ch2', n: '02', name: 'Part two · The five-platform spiral', t0: 118.82, t1: 202.84 },
  { id: 'ch3', n: '03', name: 'Part three · Diagnose the funnel', t0: 202.84, t1: 297.88 },
  { id: 'ch4', n: '04', name: 'Part four · Run the business', t0: 297.88, t1: 376.54 },
  { id: 'ch5', n: '05', name: 'Outro · The one question', t0: 376.54, t1: 426.2 },
];

const b = (t0, t1, kind, props = {}) => ({ t0, t1, kind, ...props });

export const BEATS = [
  /* ═════════════════════ COLD OPEN · BUILT IN A WEEKEND ═════════════════════ */

  b(0, 5.34, 'world', {
    shot: 'hook',
    cues: [
      { at: 0.12, k: 'riser' },
      { at: 0.55, k: 'thump' },
      { at: 3.64, k: 'buzz' },
    ],
  }),

  b(5.34, 6.9, 'words', {
    kicker: 'Cold open',
    lines: [{ s: 'Let’s be serious.', tone: 'gold' }],
  }),

  b(6.9, 19.28, 'world', {
    shot: 'sunday',
    cues: [
      { at: 6.96, k: 'whoosh' },
      { at: 7.74, k: 'item' },
      { at: 8.48, k: 'item' },
      { at: 9.22, k: 'item' },
      { at: 10.3, k: 'spark' },
      { at: 13.04, k: 'chime' },
      { at: 14.54, k: 'item' },
      { at: 15.16, k: 'item' },
      { at: 16.66, k: 'item' },
      { at: 17.1, k: 'item' },
      { at: 18.12, k: 'pulse' },
    ],
  }),

  b(19.28, 24.54, 'compare', {
    kicker: 'Then versus now',
    left: {
      head: 'Three years ago',
      tone: 'cobalt',
      items: ['a whole team', 'two months of sprints', 'standups, tickets, staging'],
    },
    right: {
      head: 'Now',
      tone: 'gold',
      items: ['you, alone', 'a weekend', 'a working app on a real domain'],
    },
    verdict: { s: 'You did it in a weekend.', at: 22.58 },
  }),

  b(24.54, 31.94, 'world', {
    shot: 'billboard',
    cues: [
      { at: 24.54, k: 'whoosh' },
      { at: 24.92, k: 'click' },
      { at: 25.88, k: 'pulse' },
      { at: 28.28, k: 'thump' },
      { at: 29.48, k: 'thump' },
      { at: 30.54, k: 'drop' },
    ],
  }),

  b(31.94, 36.1, 'words', {
    kicker: 'The trap',
    lines: [
      { s: 'And here’s the trap almost every' },
      { s: 'AI builder falls into next.', tone: 'gold' },
    ],
  }),

  b(36.1, 38.5, 'chips', {
    kicker: 'You assume the app isn’t good enough',
    cols: 1,
    items: [{ glyph: 'x', label: '“The app isn’t good enough.”', sub: 'the first wrong conclusion', state: 'bad', at: 0.2 }],
  }),

  b(38.5, 49.94, 'world', {
    shot: 'loop',
    cues: [
      { at: 39.04, k: 'lever' },
      { at: 40.3, k: 'item', label: 'another feature' },
      { at: 41.42, k: 'item', label: 'redesign the dashboard' },
      { at: 43.7, k: 'item', label: 'dark mode v3' },
      { at: 44.4, k: 'whoosh' },
      { at: 45.08, k: 'item', label: 'one more toggle' },
      { at: 46.22, k: 'item', label: 'a new onboarding' },
      { at: 47.4, k: 'sign' },
    ],
  }),

  b(49.94, 59.86, 'promise', {
    kicker: 'If you’ve built an app with AI and have no idea what to do next',
    title: 'The missing playbook',
    from: 'shipping code',
    to: 'your first paying users',
    at: { title: 54.18, from: 56.06, to: 57.36 },
  }),

  /* ═════════════════════ PART ONE · THE DOPAMINE TRAP ═════════════════════ */

  b(59.86, 62.58, 'title', { n: '01', kicker: 'Part one', title: 'The dopamine trap' }),

  b(62.58, 67.52, 'words', {
    kicker: 'Nobody talks about this',
    lines: [{ s: 'Why is it so hard to stop coding' }, { s: 'once you have AI tools?', tone: 'gold' }],
  }),

  b(67.52, 70.72, 'words', {
    kicker: 'It’s not a character flaw',
    lines: [{ s: 'It’s not laziness.' }, { s: 'It’s feedback loops.', tone: 'gold' }],
  }),

  b(70.72, 83.4, 'world', {
    shot: 'arcade',
    cues: [
      { at: 70.72, k: 'whoosh' },
      { at: 71.6, k: 'item' },
      { at: 72.38, k: 'item' },
      { at: 72.9, k: 'item' },
      { at: 73.8, k: 'pulse' },
      { at: 76.76, k: 'pulse' },
      { at: 77.86, k: 'pulse' },
      { at: 79.46, k: 'pulse' },
      { at: 80.42, k: 'pulse' },
      { at: 81.56, k: 'riser' },
      { at: 82.3, k: 'chime' },
    ],
  }),

  b(83.4, 95.84, 'world', {
    shot: 'flatline',
    cues: [
      { at: 83.4, k: 'thump' },
      { at: 87.06, k: 'tick' },
      { at: 88.44, k: 'tick' },
      { at: 89.92, k: 'tick' },
      { at: 91.36, k: 'buzz' },
      { at: 93.26, k: 'drop' },
      { at: 94.34, k: 'powerdown' },
    ],
  }),

  b(95.84, 106.72, 'chips', {
    kicker: 'So your brain pulls you back',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'cursor', label: 'Tweak the login page', sub: 'feels like progress', state: 'bad', at: 3.44 },
      { glyph: 'toggle', label: 'Add dark mode', sub: 'nobody asked for it', state: 'bad', at: 4.82 },
      { glyph: 'plug', label: 'Switch AI builders', sub: 'rebuild it all “cleaner”', state: 'bad', at: 6.3 },
    ],
    footer: 'Anything that feels productive beats talking to people.',
    footerAt: 105.44,
  }),

  b(106.72, 109.64, 'words', {
    kicker: 'Lock this in',
    lines: [{ s: 'Here’s the truth you need' }, { s: 'to lock in right now.', tone: 'gold' }],
  }),

  b(109.64, 113.48, 'words', {
    kicker: 'Read it twice',
    lines: [
      { s: 'Building faster', strike: true },
      { s: 'doesn’t mean you’re getting' },
      { s: 'closer to a business.', tone: 'gold' },
    ],
  }),

  b(113.48, 118.82, 'world', {
    shot: 'graveyard',
    cues: [
      { at: 113.48, k: 'whoosh' },
      { at: 115.42, k: 'item' },
      { at: 116.2, k: 'item' },
      { at: 117.02, k: 'item' },
    ],
  }),

  /* ═════════════════════ PART TWO · THE FIVE-PLATFORM SPIRAL ═════════════════════ */

  b(118.82, 122.22, 'title', { n: '02', kicker: 'Part two', title: 'The five-platform\nspiral' }),

  b(122.22, 127.22, 'words', {
    kicker: 'After the launch',
    lines: [{ s: 'Once you finally stop tweaking' }, { s: 'and launch, the real confusion hits.' }],
  }),

  b(127.22, 142.66, 'panel', {
    v: 'checklist',
    prompt: 'How do I get my first 100 customers?',
    answer: 'Great question! Here’s the same generic checklist:',
    items: [
      { s: 'Post on LinkedIn', at: 6.76 },
      { s: 'Build in public on X', at: 9.02 },
      { s: 'Join Reddit communities', at: 10.02 },
      { s: 'Send cold emails', at: 11.46 },
      { s: 'Write SEO blog posts', at: 13.16 },
    ],
    stamp: { s: 'THE SAME GENERIC CHECKLIST', at: 3.83 },
  }),

  b(142.66, 154.06, 'chips', {
    kicker: 'So you try all five',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'x', label: 'Reddit post deleted', sub: 'flagged for self-promotion', state: 'bad', at: 2.96 },
      { glyph: 'chart', label: 'LinkedIn: 4 likes', sub: 'from other developers', state: 'bad', at: 6.16 },
      { glyph: 'doc', label: 'Cold emails → spam', sub: 'straight to the spam folder', state: 'bad', at: 8.62 },
    ],
    footer: 'Five platforms. Zero customers.',
    footerAt: 152.96,
  }),

  b(154.06, 161, 'words', {
    kicker: 'The problem isn’t the channels',
    lines: [
      { s: 'Those channels work fine.' },
      { s: 'You’re copying the actions' },
      { s: 'without knowing who you’re trying to reach.', tone: 'gold' },
    ],
  }),

  b(161, 169.5, 'chips', {
    kicker: 'Watch what that looks like',
    cols: 1,
    items: [
      { glyph: 'doc', label: 'r/random — “Hey, I built a PM tool, check it out”', sub: 'posted to 214,000 strangers', state: 'bad', at: 0.4 },
      { glyph: 'x', label: '…is just noise', sub: 'nobody asked. nobody cares.', state: 'bad', at: 5.0 },
    ],
    footer: 'Right message. Wrong room.',
    footerAt: 168.3,
  }),

  b(169.5, 179.98, 'world', {
    shot: 'flip',
    cues: [
      { at: 170.44, k: 'lever' },
      { at: 171.72, k: 'whoosh' },
      { at: 173.54, k: 'item' },
      { at: 175.72, k: 'pulse' },
      { at: 177.28, k: 'item' },
      { at: 178.22, k: 'item' },
      { at: 179.0, k: 'thump' },
    ],
  }),

  b(179.98, 183.54, 'words', {
    kicker: 'Flip the order',
    lines: [
      { s: 'You don’t pitch them.' },
      { s: 'You ask what’s breaking', tone: 'gold' },
      { s: 'their workflow.' },
    ],
  }),

  b(183.54, 187.7, 'chips', {
    kicker: 'Listen for the answer',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'clock', label: 'Missed deadlines', sub: '“every single week”', state: 'ok', at: 0.2 },
      { glyph: 'doc', label: 'Messy reporting', sub: '“status in five tabs”', state: 'ok', at: 1.56 },
      { glyph: 'bolt', label: 'Chasing payments', sub: '“awkward emails”', state: 'ok', at: 2.7 },
    ],
  }),

  b(187.7, 196.18, 'steps', {
    kicker: 'Once you know the exact pain',
    cols: 3,
    steps: [
      { label: 'The exact pain', sub: 'client approvals across 3 tools', glyph: 'bug' },
      { label: 'Your landing page', sub: 'the promise, in their words', glyph: 'doc', tone: 'gold' },
      { label: 'Your cold email', sub: 'the same sentence, in their inbox', glyph: 'bolt', tone: 'gold' },
    ],
  }),

  b(196.18, 202.84, 'words', {
    kicker: 'Then you stop spreading yourself thin',
    lines: [
      { s: 'Stop trying to be on five platforms.' },
      { s: 'Focus on the one place', tone: 'gold' },
      { s: 'your actual buyers already hang out.' },
    ],
  }),

  /* ═════════════════════ PART THREE · DIAGNOSE THE FUNNEL ═════════════════════ */

  b(202.84, 206.72, 'title', { n: '03', kicker: 'Part three', title: 'Diagnose the funnel' }),

  b(206.72, 210.92, 'words', {
    kicker: 'What if',
    lines: [{ s: 'People are clicking your link…' }, { s: 'and nothing is happening?', tone: 'gold' }],
  }),

  b(210.92, 218.09, 'words', {
    kicker: 'Before you touch a single line of code',
    lines: [{ s: 'Stop treating “my app isn’t working”' }, { s: 'as one giant mystery.', tone: 'gold' }],
  }),

  b(218.09, 232, 'world', {
    shot: 'funnel',
    cues: [
      { at: 218.09, k: 'whoosh' },
      { at: 219.6, k: 'item' },
      { at: 223.94, k: 'item' },
      { at: 224.88, k: 'item' },
      { at: 227.66, k: 'thump' },
      { at: 227.9, k: 'clank' },
      { at: 228.12, k: 'clank' },
      { at: 228.34, k: 'clank' },
      { at: 229.72, k: 'pulse' },
      { at: 230.88, k: 'chime' },
    ],
  }),

  b(232, 243.72, 'panel', {
    v: 'leak',
    n: '01',
    name: 'Nobody is visiting',
    sub: 'Leak one',
    stat: { value: '15', label: 'visitors · all week' },
    chartLabel: 'LAST 7 DAYS',
    chart: [2, 1, 3, 0, 2, 4, 3],
    points: [
      { s: 'The analytics show 15 visitors all week.', at: 2.66 },
      { s: 'Your product isn’t the problem.', at: 5.8 },
      { s: 'Don’t redesign the dashboard.', at: 7.98, tone: 'danger' },
    ],
    diag: { s: 'You have a distribution problem.', at: 9.7 },
    diagHead: 'DIAGNOSIS',
    fix: { s: 'Fix: get in front of the right room.', at: 10.9 },
  }),

  b(243.72, 257.28, 'panel', {
    v: 'leak',
    n: '02',
    name: 'They visit. Nobody signs up.',
    sub: 'Leak two',
    stat: { value: '5s', label: 'average time on page' },
    chartLabel: 'SESSION LENGTH',
    chart: [5, 4, 6, 3, 5, 4, 5],
    points: [
      { s: 'They land and bounce in five seconds.', at: 3.7 },
      { s: 'Your headline isn’t clear.', at: 7.24, tone: 'danger' },
      { s: 'They don’t trust the site yet.', at: 9.4 },
      { s: 'Or you’re bringing in the wrong crowd.', at: 11.02 },
    ],
    diag: { s: 'Say what it does — in their words.', at: 12.4 },
    diagHead: 'WHAT IT MEANS',
    fix: { s: 'Fix: one clear promise above the fold.', at: 13.2 },
  }),

  b(257.28, 273.68, 'panel', {
    v: 'leak',
    n: '03',
    name: 'They sign up. They never use the core feature.',
    sub: 'Leak three',
    stat: { value: '1', label: 'core feature used · of 9 sign-ups' },
    chartLabel: 'ACTIVATION',
    chart: [4, 7, 9, 9, 2, 1, 1],
    points: [
      { s: 'This is huge for AI-built apps.', at: 4.36 },
      { s: 'It looks great to you — you built it.', at: 6.96 },
      { s: 'To a stranger, onboarding is confusing.', at: 9.86, tone: 'danger' },
      { s: 'Or the app doesn’t deliver what the page promised.', at: 12.88 },
    ],
    diag: { s: 'The gap sits between the promise and the product.', at: 13.9 },
    diagHead: 'WHAT IT MEANS',
    fix: { s: 'Watch where they drop off, and fix that. Not a new feature.', at: 14.9 },
  }),

  b(273.68, 277.7, 'world', {
    shot: 'dropoff',
    cues: [
      { at: 273.68, k: 'whoosh' },
      { at: 274.3, k: 'drop' },
      { at: 275.1, k: 'thump' },
      { at: 276.2, k: 'buzz' },
      { at: 276.72, k: 'whoosh' },
    ],
  }),

  b(277.7, 292.98, 'panel', {
    v: 'leak',
    n: '04',
    name: 'They use it. Nobody pays.',
    sub: 'Leak four',
    stat: { value: '$0', label: 'paid · 23 active users' },
    chartLabel: 'ACTIVE USERS VS PAID',
    chart: [3, 6, 9, 12, 16, 20, 23],
    points: [
      { s: 'The problem isn’t painful enough to pay for.', at: 3.7, tone: 'danger' },
      { s: 'Or your pricing doesn’t match the value.', at: 6.58 },
      { s: 'Talk to the people using it for free.', at: 9.22 },
      { s: 'Ask: what makes upgrading a no-brainer?', at: 12.1 },
    ],
    diag: { s: 'Price the outcome they already want.', at: 13.6 },
    diagHead: 'WHAT IT MEANS',
    fix: { s: 'Fix: ask your free users. Then change one thing.', at: 14.2 },
  }),

  b(292.98, 297.88, 'words', {
    kicker: 'Let the data choose your roadmap',
    lines: [
      { s: 'Let real user behavior' },
      { s: 'tell you what to code next.', tone: 'gold' },
      { s: 'Not your own boredom.' },
    ],
  }),

  /* ═════════════════════ PART FOUR · RUN THE BUSINESS ═════════════════════ */

  b(297.88, 301.56, 'title', { n: '04', kicker: 'Part four', title: 'Run the business\nwithout rebuilding' }),

  b(301.56, 306.46, 'words', {
    kicker: 'An honest gap',
    lines: [{ s: 'Nobody in the AI coding space' }, { s: 'is really addressing this yet.', tone: 'gold' }],
  }),

  b(306.46, 316.12, 'panel', {
    v: 'versus',
    kicker: 'Every comparison video argues over the builder',
    rows: [
      { a: 'Lovable', b: 'Bolt', at: 3.68 },
      { a: 'Cursor', b: 'Replit', at: 5.58 },
      { a: 'Claude Code', b: 'Everything else', at: 7.4 },
    ],
    footer: 'Meanwhile, your app is live and the question is different.',
    footerAt: 8.4,
  }),

  b(316.12, 319.9, 'words', {
    kicker: 'The same two questions, every time',
    lines: [{ s: 'Which one writes cleaner code?' }, { s: 'Which one has better UI?', tone: 'gold' }],
  }),

  b(319.9, 327.32, 'world', {
    shot: 'live',
    cues: [
      { at: 319.9, k: 'whoosh' },
      { at: 320.4, k: 'thump' },
      { at: 322.32, k: 'item' },
      { at: 323.02, k: 'item' },
      { at: 324.02, k: 'item' },
      { at: 325.34, k: 'buzz' },
    ],
  }),

  b(327.32, 332.92, 'words', {
    kicker: 'And here’s what you shouldn’t do',
    lines: [
      { s: 'Rebuild the whole product from scratch', strike: true },
      { s: 'just to manage what comes next.', tone: 'gold' },
    ],
  }),

  b(332.92, 343.1, 'chips', {
    kicker: 'What you actually need',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'chart', label: 'See the business', sub: 'how it’s actually performing', state: 'ok', at: 0.3 },
      { glyph: 'user', label: 'Track customers & payments', sub: 'who pays, how much, when', state: 'ok', at: 3.46 },
      { glyph: 'bolt', label: 'Reach your market', sub: 'without stitching 10 tools together', state: 'ok', at: 5.5 },
    ],
    footer: '…without stitching ten separate tools together.',
    footerAt: 339.98,
  }),

  b(343.1, 356.08, 'world', {
    shot: 'console',
    cues: [
      { at: 343.1, k: 'riser' },
      { at: 344.06, k: 'thump' },
      { at: 345.12, k: 'chime' },
      { at: 345.8, k: 'pulse' },
      { at: 348.74, k: 'whoosh' },
      { at: 349.68, k: 'item' },
      { at: 350.5, k: 'item' },
      { at: 352.7, k: 'item' },
      { at: 353.7, k: 'item' },
      { at: 354.42, k: 'item' },
      { at: 355.14, k: 'item' },
    ],
  }),

  b(356.08, 368.94, 'world', {
    shot: 'workspace',
    cues: [
      { at: 356.08, k: 'whoosh' },
      { at: 358.56, k: 'chime' },
      { at: 360.84, k: 'item' },
      { at: 362.12, k: 'item' },
      { at: 363.1, k: 'item' },
      { at: 364.12, k: 'item' },
      { at: 366.0, k: 'item' },
      { at: 367.44, k: 'thump' },
    ],
  }),

  b(368.94, 376.54, 'compare', {
    kicker: 'Because the future shouldn’t lock you in',
    left: {
      head: 'Locked to one coding tool',
      tone: 'dim',
      items: ['one builder, forever', 'every change starts over', 'a demo that never becomes a business'],
    },
    right: {
      head: 'atai.ink',
      tone: 'gold',
      items: ['build in whatever tool you like', 'one workspace runs the business', 'whatever you build turns into something that lasts'],
    },
    verdict: { s: 'Turn whatever you build into a business that lasts.', at: 373.0 },
  }),

  /* ═════════════════════ OUTRO · THE ONE QUESTION ═════════════════════ */

  b(376.54, 381.22, 'words', {
    kicker: 'Zoom out',
    lines: [{ s: 'AI gave solo builders a superpower' }, { s: 'that didn’t exist a few years ago.', tone: 'gold' }],
  }),

  b(381.22, 386.56, 'steps', {
    kicker: 'What used to take a company',
    cols: 3,
    steps: [
      { label: 'An idea in your head', sub: 'on a Tuesday morning', glyph: 'spark' },
      { label: 'A real product', sub: 'live on the internet', glyph: 'cube', tone: 'gold' },
      { label: 'In days', sub: 'not months', glyph: 'rocket', tone: 'gold' },
    ],
  }),

  b(386.56, 390.14, 'words', {
    kicker: 'But keep them apart',
    lines: [{ s: 'Don’t confuse shipping software' }, { s: 'with building a business.', tone: 'gold' }],
  }),

  b(390.14, 394.98, 'words', {
    kicker: 'Tomorrow morning',
    lines: [{ s: 'Before you open your coding tool,' }, { s: 'ask yourself one question.', tone: 'gold' }],
  }),

  b(394.98, 402.04, 'world', {
    shot: 'fork',
    cues: [
      { at: 394.98, k: 'whoosh' },
      { at: 395.22, k: 'thump' },
      { at: 396.44, k: 'pulse' },
      { at: 397.98, k: 'thump' },
      { at: 399.98, k: 'drop' },
      { at: 401.2, k: 'buzz' },
    ],
  }),

  b(402.04, 407.66, 'words', {
    kicker: 'If you’ve already built an app with AI',
    lines: [{ s: 'Drop a comment below.' }, { s: 'Where are you stuck right now?', tone: 'gold' }],
  }),

  b(407.66, 415.92, 'chips', {
    kicker: 'Tell me where you’re stuck',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'chart', label: 'Getting traffic', sub: 'nobody sees it', state: 'ok', at: 0.2 },
      { glyph: 'user', label: 'Getting sign-ups', sub: 'they don’t register', state: 'ok', at: 1.4 },
      { glyph: 'bolt', label: 'Getting people to pay', sub: 'free users stay free', state: 'ok', at: 2.5 },
    ],
    footer: 'I read every comment. Your question shapes the next video.',
    footerAt: 412.06,
  }),

  b(415.92, 426.2, 'outro', {
    kicker: 'And if you’re building with AI agents',
    channel: 'Agentic Dev',
    tag: 'Build. Ship. Grow.',
    line: 'The honest, unfiltered side of turning code into a real business.',
    site: 'atai.ink',
    bye: 'I’ll see you in the next one.',
    at: { sub: 3.62, bye: 8.72 },
  }),
];

export const TOTAL_BEATS = BEATS.length;

/** Frame lookup helper used by both the film engine and the SFX cue builder. */
export function beatAt(t) {
  const clamped = Math.max(0, Math.min(DURATION, t));
  let lo = 0;
  let hi = BEATS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (BEATS[mid].t0 <= clamped) lo = mid;
    else hi = mid - 1;
  }
  return BEATS[lo];
}

export function chapterAt(t) {
  return CHAPTERS.find((c) => t >= c.t0 && t < c.t1) || CHAPTERS[CHAPTERS.length - 1];
}
