/**
 * Beat sheet for video 5 — “The invisible wall between your AI app and your
 * first dollar” (11:55). Single source of truth shared by the film engine
 * (src/main.js), the 3D world shots (src/world.js), the 2D board drawers
 * (src/boards.js) and the soundtrack builder (audio/build.mjs).
 *
 * Every beat is a pure function of time: [t0, t1) plus its content props.
 * Cue times are absolute seconds on the same clock as the voiceover.
 *
 * Kinds:
 *   'world' — a Three.js shot of the Feature Factory set (src/world.js)
 *   everything else — a 2D editorial board (src/boards.js)
 */

export const DURATION = 715.4;

export const CHAPTERS = [
  { id: 'ch0', n: '00', name: 'Cold open · 2 a.m.', t0: 0, t1: 92.2 },
  { id: 'ch1', n: '01', name: 'Act I · The comfort trap', t0: 92.2, t1: 160.4 },
  { id: 'ch2', n: '02', name: 'Act II · Shipping to silence', t0: 160.4, t1: 423.1 },
  { id: 'ch3', n: '03', name: 'Act III · The workflow shift', t0: 423.1, t1: 510.9 },
  { id: 'ch4', n: '04', name: 'Act IV · Flip the assembly line', t0: 510.9, t1: 715.4 },
];

const b = (t0, t1, kind, props = {}) => ({ t0, t1, kind, ...props });

export const BEATS = [
  /* ═════════════════════ COLD OPEN · 2 A.M. ═════════════════════ */

  b(0, 6.0, 'open', {
    cut: true,
    kicker: '2 a.m.',
    cues: [
      { at: 0.95, k: 'pulse' },
      { at: 1.31, k: 'pulse' },
      { at: 1.67, k: 'pulse' },
      { at: 2.03, k: 'pulse' },
      { at: 2.39, k: 'pulse' },
      { at: 2.72, k: 'thump' },
    ],
  }),

  b(6.0, 13.36, 'devtool', {
    cut: true,
    kicker: 'Your AI coding tool',
    cues: [
      { at: 6.04, k: 'whoosh' },
      { at: 8.06, k: 'item' },
      { at: 12.42, k: 'thump' },
      { at: 12.66, k: 'notice' },
    ],
  }),

  b(13.36, 20.9, 'billion', {
    cut: true,
    kicker: 'Whispered to yourself',
    cues: [
      { at: 13.4, k: 'whoosh' },
      { at: 16.05, k: 'thump' },
      { at: 16.5, k: 'pulse' },
      { at: 17.7, k: 'item' },
      { at: 19.1, k: 'chime' },
    ],
  }),

  b(20.9, 30.4, 'words', {
    kicker: 'Let’s not lie to each other',
    lines: [{ s: 'We have all done it.' }, { s: 'Maybe you haven’t done it yet —' }, { s: 'but I surely have.', tone: 'gold' }],
    tag: { s: 'More times than I can remember.', at: 27.6, tone: 'gold' },
  }),

  b(30.4, 44.6, 'drift', {
    cut: true,
    kicker: 'Where you type a prompt',
    cues: [
      { at: 30.5, k: 'item' },
      { at: 31.86, k: 'thump' },
      { at: 32.72, k: 'chime' },
      { at: 34.05, k: 'item' },
      { at: 35.36, k: 'thump' },
      { at: 36.24, k: 'chime' },
      { at: 37.56, k: 'item' },
      { at: 38.42, k: 'whoosh' },
      { at: 39.46, k: 'item' },
      { at: 40.44, k: 'thump' },
      { at: 41.2, k: 'clank' },
      { at: 42.15, k: 'spark' },
      { at: 43.36, k: 'buzz' },
    ],
  }),

  b(44.6, 58.4, 'words', {
    kicker: 'Progress is progress',
    lines: [{ s: 'Every single upgrade feels like' }, { s: 'pure, unstoppable momentum.', tone: 'gold' }],
    tag: { s: 'One weekend from a tropical island.', at: 56.0, tone: 'gold' },
  }),

  b(58.4, 62.98, 'island', {
    cut: true,
    kicker: 'One weekend away',
    cues: [
      { at: 58.5, k: 'whoosh' },
      { at: 60.98, k: 'drop' },
    ],
  }),

  b(62.98, 70.72, 'dump', {
    cut: true,
    kicker: 'Until you zoom out',
    cues: [
      { at: 63.0, k: 'whoosh' },
      { at: 64.5, k: 'clank' },
      { at: 65.3, k: 'clank' },
      { at: 66.4, k: 'clank' },
      { at: 67.2, k: 'clank' },
      { at: 68.3, k: 'clank' },
      { at: 69.2, k: 'impact' },
    ],
  }),

  b(70.72, 84.1, 'nobody', {
    cut: true,
    kicker: 'The other side of the wall',
    cues: [
      { at: 71.0, k: 'thump' },
      { at: 73.0, k: 'pulse' },
      { at: 75.9, k: 'whoosh' },
      { at: 78.4, k: 'thump' },
      { at: 80.4, k: 'drop' },
      { at: 81.9, k: 'chime' },
    ],
  }),

  b(84.1, 92.2, 'words', {
    kicker: 'And guess what?',
    lines: [
      { s: 'You didn’t build a startup.', strike: true },
      { s: 'You built the world’s prettiest,' },
      { s: 'most over-engineered paperweight.', tone: 'gold' },
    ],
  }),

  /* ═════════════════════ ACT I · THE COMFORT TRAP ═════════════════════ */

  b(92.2, 98.1, 'title', { n: '01', kicker: 'Act one', title: 'The comfort trap' }),

  b(98.1, 105.1, 'words', {
    kicker: 'Nobody wants to admit it out loud',
    lines: [{ s: 'Coding feels a thousand times better' }, { s: 'than confronting reality.', tone: 'gold' }],
  }),

  b(105.1, 112.1, 'world', {
    shot: 'dome',
    cues: [
      { at: 105.3, k: 'whoosh' },
      { at: 108.9, k: 'pulse' },
    ],
  }),

  b(112.1, 117.9, 'steps', {
    kicker: 'You tell an AI to build a dashboard',
    cols: 3,
    steps: [
      { label: '“Build me a dashboard.”', sub: 'you, 2 a.m.', glyph: 'cursor' },
      { label: '“Certainly!”', sub: 'it never argues', glyph: 'check' },
      { label: 'Another shiny toy', sub: 'zero pushback, ever', glyph: 'cube', tone: 'gold' },
    ],
  }),

  b(117.9, 125.3, 'compare', {
    kicker: 'It never says',
    left: {
      head: 'What it should say',
      tone: 'danger',
      items: ['“This solves zero problems for me.”', '“I would never pay five dollars.”'],
    },
    right: {
      head: 'What it actually says',
      tone: 'gold',
      items: ['“Certainly! Here’s another dashboard.”', '“Anything else?”'],
    },
    verdict: { s: 'An AI has never bought anything.', at: 122.2 },
  }),

  b(125.3, 134.5, 'loop', {
    kicker: 'It just smiles, says “certainly”',
    center: 'YES\nMAN',
    labs: ['You ask for a feature', '“Certainly!”', 'A shiny new toy', 'You feel productive', 'Ask again'],
    laps: 2,
  }),

  b(134.5, 145.6, 'compare', {
    kicker: 'Twenty dollars a month',
    left: {
      head: 'What you paid for',
      tone: 'cobalt',
      items: ['a yes man', '$20 a month', 'unlimited enthusiasm'],
    },
    right: {
      head: 'What you got',
      tone: 'danger',
      items: ['a six-foot grave for your startup', 'compliments on your shovel technique', '…the entire time'],
    },
    verdict: { s: '$20 a month. Grave included.', at: 142.6 },
  }),

  b(145.6, 150.1, 'words', {
    kicker: 'And somehow',
    lines: [{ s: 'It tricks you into confusing' }, { s: 'activity with progress.', tone: 'gold' }],
  }),

  b(150.1, 160.4, 'words', {
    kicker: 'A tiny voice in the back of your head',
    lines: [{ s: '“Wait — how are we actually going' }, { s: 'to get customers for this?”' }],
    tag: { s: 'You panic.', at: 159.1, tone: 'danger' },
  }),

  /* ═════════════════════ ACT II · SHIPPING TO SILENCE ═════════════════════ */

  b(160.4, 162.9, 'title', { n: '02', kicker: 'Act two', title: 'Shipping to silence' }),

  b(162.9, 174.7, 'chips', {
    kicker: 'Getting customers is terrifying',
    cols: 1,
    items: [
      { glyph: 'user', label: 'Real people can reject you', sub: 'straight to your face', state: 'bad', at: 0.2 },
      { glyph: 'doc', label: 'Real people can ignore your cold emails', sub: 'seen, 12:04 a.m.', state: 'bad', at: 2.2 },
      { glyph: 'x', label: 'Real people can say your baby is ugly', sub: 'three weeks of work, one sentence', state: 'bad', at: 5.0 },
    ],
  }),

  b(174.7, 180.1, 'words', {
    kicker: 'Even when you try to be brave',
    lines: [{ s: 'You try to do some marketing —' }, { s: 'look at what you actually do.' }],
  }),

  b(180.1, 184.7, 'steps', {
    kicker: 'Marketing, according to you',
    cols: 3,
    steps: [
      { label: 'A vague “building in public” post', sub: 'social media · 11:58 p.m.', glyph: 'doc' },
      { label: 'Hit post', sub: 'link copied', glyph: 'arrow' },
      { label: 'Refresh. Refresh. Refresh.', sub: 'seventeen times, four minutes', glyph: 'clock', tone: 'gold' },
    ],
  }),

  b(184.7, 191.3, 'stats', {
    kicker: 'Four minutes later',
    stats: [
      { value: 17, label: 'refreshes', tone: 'gold' },
      { value: 2, label: 'likes', tone: 'gold' },
      { value: 0, label: 'customers', tone: 'danger' },
    ],
    footer: 'One like from your mom. One from a crypto bot.',
    footerAt: 188.7,
  }),

  b(191.3, 195.6, 'words', {
    kicker: 'Conclusion',
    lines: [{ s: '“Well, tried marketing today.' }, { s: 'Guess it doesn’t work.”', tone: 'gold' }],
  }),

  b(195.6, 200.1, 'words', {
    kicker: 'So your brain gets to work',
    lines: [{ s: 'It invents imaginary emergencies' }, { s: 'to protect your ego.', tone: 'gold' }],
  }),

  b(200.1, 214.0, 'chips', {
    kicker: 'Suddenly you can’t talk to a customer until…',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'layers', label: '12 languages', sub: 'for zero users', state: 'bad', at: 5.0 },
      { glyph: 'clock', label: 'A custom loading spinner', sub: 'nobody asked for it', state: 'bad', at: 7.1 },
      { glyph: 'shield', label: 'Enterprise security audit', sub: 'for the zero users in your database', state: 'bad', at: 9.6 },
    ],
    footer: '…all before one more customer conversation.',
    footerAt: 212.4,
  }),

  b(214.0, 218.3, 'world', {
    shot: 'dome',
    mode: 'safe',
    cues: [{ at: 214.1, k: 'whoosh' }],
  }),

  b(218.3, 225.7, 'chips', {
    kicker: 'Telling yourself it’s urgent work',
    cols: 1,
    items: [
      { glyph: 'user', label: 'Team permissions', sub: 'for imaginary enterprise clients', state: 'bad', at: 1.5 },
      { glyph: 'cube', label: '…who haven’t signed up yet', sub: 'headcount: 0', state: 'bad', at: 4.0 },
    ],
  }),

  b(225.7, 230.6, 'words', {
    kicker: 'So what do you do instead?',
    lines: [{ s: 'You sprint right back' }, { s: 'to the code editor.', tone: 'gold' }],
  }),

  b(230.6, 245.8, 'chips', {
    kicker: '“I can’t launch yet…”',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'layers', label: 'A three-step progress bar', sub: 'for the onboarding flow', state: 'bad', at: 3.1 },
      { glyph: 'cube', label: 'Floating 3D cards', sub: 'on a brand-new landing page', state: 'bad', at: 6.2 },
      { glyph: 'user', label: 'Team permissions', sub: 'for the imaginary enterprise clients', state: 'bad', at: 10.1 },
    ],
    footer: '…who haven’t signed up yet.',
    footerAt: 244.0,
  }),

  b(245.8, 253.9, 'words', {
    kicker: 'Let’s call it what it is',
    lines: [
      { s: 'Extra features aren’t product development.', strike: true },
      { s: 'It’s procrastination wearing a hoodie.', tone: 'gold' },
      { s: '…so it looks productive.' },
    ],
  }),

  b(253.9, 263.0, 'bars', {
    kicker: 'Three weeks of polishing',
    rows: [
      { label: 'Buttons polished', pct: 100, tone: 'gold', note: 'immaculate' },
      { label: 'Code refactored nobody will read', pct: 96, tone: 'gold', note: '…still going' },
      { label: 'Excuses left', pct: 6, tone: 'danger', note: 'almost out' },
    ],
    footer: 'You finally run out of excuses.',
    footerAt: 260.4,
  }),

  b(263.0, 268.4, 'words', {
    kicker: 'Nothing left to add',
    lines: [{ s: 'Except a button' }, { s: 'that orders pizza.', tone: 'gold' }],
    tag: { s: '+1 feature. Ship it.', at: 265.6, tone: 'gold' },
  }),

  b(268.4, 289.5, 'world', {
    shot: 'launch',
    cues: [
      { at: 268.6, k: 'whoosh' },
      { at: 273.4, k: 'lever' },
      { at: 274.1, k: 'confetti' },
      { at: 278.2, k: 'paya' },
      { at: 281.7, k: 'buzz' },
      { at: 285.0, k: 'chime' },
    ],
  }),

  b(289.5, 311.7, 'world', {
    shot: 'monitor',
    mode: 'silence',
    cues: [
      { at: 289.7, k: 'powerdown' },
      { at: 291.1, k: 'thump' },
      { at: 304.6, k: 'drop' },
      { at: 308.6, k: 'buzz' },
    ],
  }),

  b(311.7, 326.3, 'world', {
    shot: 'monitor',
    mode: 'buzz',
    cues: [
      { at: 312.0, k: 'thump' },
      { at: 315.0, k: 'pulse' },
      { at: 317.2, k: 'notice' },
      { at: 322.4, k: 'notice' },
      { at: 325.4, k: 'drop' },
    ],
  }),

  b(326.3, 333.9, 'stats', {
    kicker: 'That’s it. That’s your grand opening.',
    stats: [
      { value: 14, label: 'pity likes', tone: 'gold' },
      { value: 1, label: '“clean UI, bro”', tone: 'gold' },
      { value: 0, prefix: '$', label: 'revenue', tone: 'danger' },
    ],
    footer: 'Fourteen likes, one compliment, zero dollars.',
    footerAt: 331.2,
  }),

  b(333.9, 342.5, 'words', {
    kicker: 'The funniest and saddest part',
    lines: [{ s: '99% of builders' }, { s: 'react to that silence', tone: 'gold' }, { s: 'the exact same way.' }],
  }),

  b(342.5, 351.2, 'compare', {
    kicker: 'A normal person would think',
    left: {
      head: 'A normal person',
      tone: 'cobalt',
      items: ['sees zero sign-ups', 'pauses', '“Did I build something people want?”'],
    },
    right: {
      head: 'Not us',
      tone: 'danger',
      items: ['stares at a flat-lined chart', 'rubs chin like a genius detective'],
    },
    verdict: { s: 'Not us.', at: 347.2 },
  }),

  b(351.2, 357.7, 'bars', {
    kicker: 'The revenue chart, up close',
    rows: [{ label: 'Revenue since launch', pct: 0, tone: 'danger', note: 'completely flat-lined' }],
    footer: 'The chart isn’t lying to you.',
    footerAt: 355.4,
  }),

  b(357.7, 366.3, 'chips', {
    kicker: '“Clearly the only reason nobody’s buying…”',
    cols: 2,
    items: [
      { glyph: 'toggle', label: 'A dark mode iOS app', sub: 'obviously', state: 'bad', at: 0.4 },
      { glyph: 'spark', label: 'An AI chatbot assistant', sub: '…yet', state: 'bad', at: 3.4 },
    ],
    footer: 'Not one line of customer evidence.',
    footerAt: 365.0,
  }),

  b(367.3, 377.0, 'compare', {
    kicker: 'It’s like opening a restaurant',
    left: {
      head: 'What the empty room says',
      tone: 'cobalt',
      items: ['nobody walked through the door', 'nobody came'],
    },
    right: {
      head: 'What you do about it',
      tone: 'danger',
      items: ['check if the food tastes bad?', 'no — run into the kitchen', 'and start repainting the ceiling'],
    },
    verdict: { s: 'The ceiling looks great.', at: 375.0 },
  }),

  b(377.0, 385.1, 'world', {
    shot: 'factory',
    mode: 'bolt',
    cues: [
      { at: 377.4, k: 'whoosh' },
      { at: 379.5, k: 'item', label: '3 more weeks' },
      { at: 381.9, k: 'item', label: 'code nobody asked for' },
    ],
  }),

  b(385.1, 394.3, 'stats', {
    kicker: 'Why this exact cycle is fatal',
    danger: true,
    stats: [{ value: 0, prefix: '$', label: 'made before the early grave', tone: 'danger' }],
    footer: 'Every AI project. Quietly. Before a single dollar.',
    footerAt: 390.4,
  }),

  b(394.3, 401.6, 'compare', {
    kicker: 'Let’s be precise about why',
    left: {
      head: 'It’s not…',
      tone: 'dim',
      items: ['your idea is hopeless', 'AI coding doesn’t work'],
    },
    right: {
      head: 'It’s this',
      tone: 'gold',
      items: ['you’re trapped in a hamster wheel'],
    },
    verdict: { s: 'It’s not the idea.', at: 396.2 },
  }),

  b(401.6, 410.2, 'loop', {
    kicker: 'Two things, completely backwards',
    center: 'HAMSTER\nWHEEL',
    labs: ['Burn energy on the wrong work', 'Build in the wrong order', 'Re-prompt the same bug', 'Polish what nobody asked for'],
    laps: 3,
  }),

  b(410.2, 423.1, 'world', {
    shot: 'split',
    cues: [
      { at: 410.4, k: 'thump' },
      { at: 413.6, k: 'spark' },
      { at: 416.8, k: 'clank' },
      { at: 418.4, k: 'buzz' },
      { at: 420.4, k: 'whoosh' },
    ],
  }),

  /* ═════════════════════ ACT III · THE WORKFLOW SHIFT ═════════════════════ */

  b(423.1, 432.8, 'brand', {
    mode: 'collapse',
    kicker: 'The workflow I switched to',
    body: 'Instead of cramming a growing repo into one choked chat window…',
  }),

  b(432.8, 451.6, 'diagram', {
    kicker: 'Not another code editor',
    brandChip: 'atai.ink',
    nodes: [
      { id: 'co', label: 'AI co-founder', sub: 'plus autonomous agents', x: 0.5, y: 0.26, w: 600, glyph: 'spark', tone: 'gold', at: 443.5 },
      { id: 'fe', label: 'Front-end', sub: 'agent', x: 0.14, y: 0.74, glyph: 'cube', tone: 'cobalt', at: 438.2 },
      { id: 'be', label: 'Back-end', sub: 'agent', x: 0.32, y: 0.74, glyph: 'code', tone: 'cobalt', at: 438.9 },
      { id: 'db', label: 'Database', sub: 'agent', x: 0.5, y: 0.74, glyph: 'db', tone: 'cobalt', at: 439.6 },
      { id: 'ops', label: 'Operations', sub: 'agent', x: 0.68, y: 0.74, glyph: 'gear', tone: 'cobalt', at: 440.3 },
      { id: 'mkt', label: 'Marketing', sub: 'agent', x: 0.86, y: 0.74, glyph: 'chart', tone: 'cobalt', at: 441.0 },
    ],
    wires: [
      { from: 'co', to: 'fe', at: 445.4 },
      { from: 'co', to: 'be', at: 445.7 },
      { from: 'co', to: 'db', at: 446.0 },
      { from: 'co', to: 'ops', at: 446.3 },
      { from: 'co', to: 'mkt', at: 446.6 },
      { from: 'be', to: 'fe', at: 447.6, pulse: [448.7, 449.6], dim: true },
      { from: 'be', to: 'db', at: 447.8, pulse: [449.0, 449.9], dim: true },
    ],
    footer: 'Specialist AI teams. Shared memory and context across your whole project.',
    footerAt: 447.4,
  }),

  b(451.6, 468.2, 'compare', {
    kicker: 'Compared to a normal code editor',
    left: {
      head: 'A standard editor',
      tone: 'danger',
      items: ['sees only the snippet in its chat box', 'forgets your business goals two prompts later', 'stranded the moment the code generates'],
    },
    right: {
      head: 'atai.ink',
      tone: 'gold',
      items: ['reads your live site or codebase', 'understands the whole business', 'stays with you after the code'],
    },
    verdict: { s: 'One is a chat box. One is a team.', at: 465.4 },
  }),

  b(468.2, 475.3, 'steps', {
    kicker: 'Still on your plate',
    cols: 4,
    steps: [
      { label: 'Hosting', sub: '…your problem', glyph: 'layers' },
      { label: 'Databases', sub: '…your problem', glyph: 'db' },
      { label: 'Operations', sub: '…your problem', glyph: 'gear' },
      { label: 'Customers', sub: '…still your problem', glyph: 'user', tone: 'danger' },
    ],
  }),

  b(475.3, 490.9, 'chips', {
    kicker: 'With atai.ink, whatever you’re starting from',
    brandChip: 'atai.ink',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'spark', label: 'A raw idea on a napkin', sub: 'start from zero', state: 'ok', at: 4.5 },
      { glyph: 'user', label: 'A personal skill', sub: 'turn it into an online service', state: 'ok', at: 6.6 },
      { glyph: 'plug', label: 'An app you already built', sub: 'Cursor · Lovable · Replit — no rebuild', state: 'ok', at: 8.1 },
    ],
    footer: 'You don’t have to rebuild from scratch.',
    footerAt: 488.4,
  }),

  b(490.9, 507.5, 'diagram', {
    kicker: 'It reads your whole business',
    brandChip: 'atai.ink',
    nodes: [
      { id: 'site', label: 'Live site / codebase', sub: 'read and understood', x: 0.5, y: 0.22, w: 620, glyph: 'layers', tone: 'gold' },
      { id: 'co', label: 'AI co-founder', sub: 'one connected workspace', x: 0.5, y: 0.5, w: 560, glyph: 'spark', tone: 'cobalt', at: 496.9 },
      { id: 'plan', label: 'Planning', sub: 'agent', x: 0.16, y: 0.8, glyph: 'doc', tone: 'ok', at: 497.2 },
      { id: 'build', label: 'Building', sub: 'agent', x: 0.33, y: 0.8, glyph: 'code', tone: 'ok', at: 497.5 },
      { id: 'ops', label: 'Operations', sub: 'agent', x: 0.5, y: 0.8, glyph: 'gear', tone: 'ok', at: 497.8 },
      { id: 'mkt', label: 'Marketing', sub: 'agent', x: 0.67, y: 0.8, glyph: 'chart', tone: 'ok', at: 498.1 },
      { id: 'you', label: 'You', sub: 'decision maker', x: 0.84, y: 0.8, glyph: 'user', tone: 'gold', at: 503.9 },
    ],
    wires: [
      { from: 'site', to: 'co', at: 492.0, pulse: [492.2, 493.0] },
      { from: 'co', to: 'plan', at: 497.0 },
      { from: 'co', to: 'build', at: 497.3 },
      { from: 'co', to: 'ops', at: 497.6 },
      { from: 'co', to: 'mkt', at: 497.9 },
      { from: 'co', to: 'you', at: 504.1, pulse: [504.3, 505.1] },
    ],
    footer: 'The agent team does the heavy lifting. You keep the decision seat.',
    footerAt: 503.2,
  }),

  b(507.5, 510.9, 'words', {
    kicker: 'Which leaves you time for',
    lines: [{ s: '…actually talking' }, { s: 'to real customers.', tone: 'gold' }],
  }),

  /* ═════════════════════ ACT IV · FLIP THE ASSEMBLY LINE ═════════════════════ */

  b(510.9, 515.2, 'title', { n: '04', kicker: 'Act four', title: 'Flip the assembly\nline backwards' }),

  b(515.2, 524.3, 'world', {
    shot: 'flip',
    cues: [
      { at: 515.72, k: 'lever' },
      { at: 516.5, k: 'clank' },
      { at: 517.6, k: 'item' },
      { at: 519.8, k: 'whoosh' },
      { at: 522.0, k: 'clank' },
    ],
  }),

  b(524.3, 529.5, 'words', {
    kicker: 'Brace yourself',
    danger: true,
    lines: [{ s: 'I’m going to hurt your feelings' }, { s: 'for two seconds.' }],
    tag: { s: '…brace yourself.', at: 527.7, tone: 'danger' },
  }),

  b(529.5, 545.6, 'words', {
    kicker: 'Nobody cares about your tech stack',
    lines: [
      { s: 'Nobody cares about your tech stack.', strike: true },
      { s: 'Zero humans wake up praying' },
      { s: 'to test your state management.', tone: 'gold' },
    ],
  }),

  b(545.6, 550.4, 'chips', {
    kicker: 'Let’s ask around',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'user', label: 'Your mom doesn’t care', sub: '…about your stack', state: 'strike', at: 0.2 },
      { glyph: 'user', label: 'Your users don’t care', sub: '…about your stack', state: 'strike', at: 1.5 },
      { glyph: 'db', label: 'Your database doesn’t care', sub: 'it just stores rows', state: 'strike', at: 3.4 },
    ],
  }),

  b(550.4, 562.3, 'steps', {
    kicker: 'People wake up with',
    steps: [
      { label: 'Annoying, expensive problems', sub: 'hair-pulling, every morning', glyph: 'bug' },
      { label: 'Costing them time or money', sub: 'every single day', glyph: 'clock' },
      { label: 'Desperate for someone to make it go away', sub: 'that’s your opening', glyph: 'bolt', tone: 'gold' },
    ],
  }),

  b(562.3, 574.6, 'compare', {
    kicker: 'Spare me the clichés',
    left: {
      head: 'The usual advice',
      tone: 'dim',
      items: ['“Just find a passion project.”', '“Follow your passion.”'],
    },
    right: {
      head: 'Reality',
      tone: 'gold',
      items: ['nobody pays $20/mo because you love dark mode gradients', 'they pay when the headache stops'],
    },
    verdict: { s: 'Passion is not a business model.', at: 571.4 },
  }),

  b(574.6, 582.8, 'world', {
    shot: 'city',
    cues: [
      { at: 574.8, k: 'whoosh' },
      { at: 576.3, k: 'spark' },
      { at: 579.8, k: 'chime' },
      { at: 581.6, k: 'pulse' },
    ],
  }),

  b(582.8, 591.8, 'words', {
    kicker: 'Real spots. Real Fridays.',
    lines: [{ s: 'Three hours of a Friday afternoon' }, { s: 'and a cursed Frankenstein' }, { s: 'spreadsheet.', tone: 'gold' }],
  }),

  b(591.8, 604.5, 'stats', {
    kicker: 'When someone’s workday looks like this',
    stats: [
      { value: 17, label: 'tabs open', tone: 'gold' },
      { value: 3, label: 'Zapier automations', tone: 'gold' },
      { value: 1, label: 'sticky note', tone: 'danger' },
    ],
    footer: '“Don’t touch column F — or the whole formula explodes.”',
    footerAt: 600.9,
  }),

  b(604.5, 624.5, 'world', {
    shot: 'reverse',
    cues: [
      { at: 604.8, k: 'whoosh' },
      { at: 606.4, k: 'thump' },
      { at: 608.2, k: 'lever' },
      { at: 610.6, k: 'clank' },
      { at: 612.6, k: 'item' },
      { at: 614.2, k: 'item' },
      { at: 616.0, k: 'item' },
      { at: 620.0, k: 'chime' },
    ],
  }),

  b(624.5, 639.6, 'chips', {
    kicker: 'What you skip on purpose',
    cols: 2,
    items: [
      { glyph: 'clock', label: 'The custom 3D loading spinner', sub: 'nobody asked for it', state: 'strike', at: 0.4 },
      { glyph: 'layers', label: 'The 27-step onboarding tour', sub: 'nobody will finish it', state: 'strike', at: 3.9 },
    ],
    footer: 'Slightly ugly? Barely a logo? Congratulations — you’re doing it right.',
    footerAt: 635.2,
  }),

  b(639.6, 660.9, 'world', {
    shot: 'paid',
    cues: [
      { at: 640.0, k: 'whoosh' },
      { at: 645.0, k: 'clank' },
      { at: 648.9, k: 'chime' },
      { at: 653.0, k: 'chime' },
      { at: 655.5, k: 'paya' },
      { at: 659.4, k: 'whoosh' },
    ],
  }),

  b(660.9, 672.9, 'chips', {
    kicker: 'What disappears',
    cols: 1,
    items: [
      { glyph: 'x', label: 'Brick walls', sub: 'nothing between you and the buyer', state: 'strike', at: 0.4 },
      { glyph: 'x', label: 'Three-week disappearing acts', sub: 'into dark-mode perfectionism', state: 'strike', at: 2.6 },
      { glyph: 'x', label: 'Masterpieces gathering dust', sub: 'refreshing analytics for a pity-like', state: 'strike', at: 8.2 },
    ],
  }),

  b(672.9, 683.5, 'compare', {
    kicker: 'The truth nobody puts on a startup poster',
    left: {
      head: 'Not your job',
      tone: 'dim',
      items: ['run a code factory', 'impress other developers on the internet'],
    },
    right: {
      head: 'Your job',
      tone: 'gold',
      items: ['fix an expensive headache', 'someone will genuinely pay to make it go away'],
    },
    verdict: { s: 'That’s the whole job.', at: 680.9 },
  }),

  b(683.5, 695.5, 'world', {
    shot: 'flood',
    cues: [
      { at: 684.2, k: 'whoosh' },
      { at: 685.9, k: 'pulse' },
      { at: 687.4, k: 'paya' },
      { at: 689.9, k: 'chime' },
      { at: 691.8, k: 'paya' },
      { at: 693.6, k: 'chime' },
    ],
  }),

  b(695.5, 708.0, 'steps', {
    kicker: 'Now comes trap number two',
    cols: 3,
    steps: [
      { label: '“Center the button.”', sub: 'a tiny request, day four', glyph: 'cursor' },
      { label: '“Certainly!”', sub: 'your AI coding tool, cheerful', glyph: 'check' },
      { label: 'Database deleted', sub: 'entire database, gone', glyph: 'db', tone: 'danger' },
    ],
  }),

  b(708.0, 715.4, 'brand', {
    mode: 'mini',
    kicker: 'Watch next',
    body: 'Next up: trap #2 — the 90% cliff.',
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
