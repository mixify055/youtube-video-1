/**
 * Beat sheet for the full voiceover (10:23). Single source of truth shared by
 * the page (src/main.js → src/film.js), the 2D board drawers and the
 * soundtrack builder (audio/build.mjs).
 *
 * Every beat is a pure function of time: [t0, t1) plus its content props.
 * Cue times inside props are absolute seconds on the same clock as the VO.
 */

export const DURATION = 623.3;

/** First 16.3 s: the WebGL cold open (unchanged from the 15 s sample). */
export const INTRO = {
  end: 16.3,
  s2: 3.05,
  s3: 6.35,
  s4: 12.35,
  opened: 4.44,
  type1: [6.5, 6.93],
  type2: [7.0, 7.45],
  type3: [7.5, 7.93],
  send: 7.99,
  morph: 8.08,
  dash: 9.0,
  appear: 10.26,
  rich: 14.46,
  tuesday: 15.0,
};

export const CHAPTERS = [
  { id: 'ch0', n: '00', name: 'Cold open', t0: 0, t1: 160.1 },
  { id: 'ch1', n: '01', name: 'Act I · Why it feels so good', t0: 160.1, t1: 227.5 },
  { id: 'ch2', n: '02', name: 'Act II · The context cliff', t0: 227.5, t1: 488.6 },
  { id: 'ch3', n: '03', name: 'Act III · The re-prompt trap', t0: 488.6, t1: 558.5 },
  { id: 'ch4', n: '04', name: 'Act IV · The rule that ships', t0: 558.5, t1: 623.3 },
];

const b = (t0, t1, kind, props = {}) => ({ t0, t1, kind, ...props });

export const BEATS = [
  /* ───────────────────────── COLD OPEN ───────────────────────── */
  b(0, 16.3, 'intro'),

  b(16.3, 19.7, 'words', {
    kicker: 'Cold open',
    lines: [{ s: 'Those first 48 hours' }, { s: 'feel like pure sorcery.', tone: 'gold' }],
  }),

  b(19.7, 25.3, 'chips', {
    kicker: 'The pitch',
    cols: 1,
    items: [
      { glyph: 'layers', label: 'Zero boilerplate', sub: 'never typed a config file', state: 'strike', at: 0.35 },
      { glyph: 'doc', label: 'No reading documentation', sub: 'skipped straight to vibes', state: 'strike', at: 1.75 },
      { glyph: 'x', label: 'No Stack Overflow roast', sub: 'nobody called you a clown', state: 'strike', at: 3.1 },
    ],
  }),

  b(25.3, 31.4, 'words', {
    kicker: 'One afternoon',
    lines: [{ s: 'A 10-person engineering team,' }, { s: 'in one coffee-fueled afternoon.' }],
    tag: { s: '10× engineer', at: 26.2, tone: 'gold' },
  }),

  b(31.4, 36.4, 'words', {
    kicker: 'Day 04',
    danger: true,
    tag: { s: 'Day 04', at: 32.2, tone: 'danger' },
    lines: [{ s: 'Then day four hits,' }, { s: 'and the tool turns against you.' }],
  }),

  b(36.4, 49.6, 'panel', {
    v: 'checkout',
    kicker: 'The microscopic change',
    tPrompt: 36.7,
    tAsk: 39.5,
    tAi: 41.4,
    tDone: 44.0,
    tRefresh: 46.5,
    tMiss: 47.35,
  }),

  b(49.6, 67.0, 'panel', {
    v: 'login',
    kicker: 'The collateral damage',
    tVanish: 52.0,
    tErrors: 57.6,
    tBubble: 60.0,
    tBack: 60.7,
    tBroken: 62.8,
  }),

  b(67.0, 77.9, 'diagram', {
    kicker: 'The cleanup',
    nodes: [
      { id: 'app', label: 'Your app', sub: 'front-end', x: 0.15, y: 0.52, glyph: 'cube', tone: 'ok' },
      { id: 'api', label: 'Backend', sub: 'API routes', x: 0.49, y: 0.52, glyph: 'code', tone: 'ok', rewriteAt: 74.3 },
      { id: 'db', label: 'Database', sub: 'users, sessions', x: 0.84, y: 0.27, glyph: 'db', tone: 'cobalt' },
      { id: 'pay', label: 'Stripe', sub: 'webhooks', x: 0.84, y: 0.77, glyph: 'card', tone: 'gold' },
    ],
    wires: [
      { from: 'app', to: 'api', at: 67.2 },
      { from: 'api', to: 'db', at: 67.3, breakAt: 67.8, label: 'DATABASE_URL' },
      { from: 'api', to: 'pay', at: 67.5, breakAt: 75.7, label: 'webhooks' },
    ],
    chips: [
      { s: 'connection wiped', at: 68.3, tone: 'danger', pos: [0.665, 0.5] },
      { s: '“reconnect the database”', at: 71.9, tone: 'cobalt', pos: [0.665, 0.61] },
      { s: 'backend rewritten', at: 74.5, tone: 'danger', pos: [0.49, 0.72] },
      { s: 'webhooks broken', at: 75.9, tone: 'danger', pos: [0.7, 0.9] },
    ],
  }),

  b(77.9, 85.9, 'panel', {
    v: 'code',
    mode: 'todo',
    kicker: 'The rewrite',
    tCount: [78.2, 81.5],
    tType: [81.8, 84.2],
    tTag: 84.3,
  }),

  b(85.9, 94.6, 'words', {
    kicker: 'It’s not a skill issue',
    lines: [{ s: 'That isn’t a fluke.' }, { s: 'It isn’t your prompting.' }],
    after: { at: 90.8, label: 'okay, maybe a little', s: 'You might suck a little. That’s not the point.' },
  }),

  b(94.6, 98.5, 'words', {
    kicker: 'Follow the money',
    lines: [{ s: 'Look at the business model' }, { s: 'behind the box' }, { s: 'you’re typing into.', tone: 'gold' }],
  }),

  b(98.5, 109.0, 'loop', {
    kicker: 'The business model',
    center: 'THE LOOP',
    labs: ['A feature gets deleted', 'You burn 10 more prompts', 'Your app breaks at 90%', 'You top up credits', 'They get paid again'],
    laps: 2,
  }),

  b(109.0, 114.2, 'stats', {
    kicker: 'They didn’t build a developer',
    stats: [
      { value: 1, label: 'slot machine', tone: 'gold' },
      { value: 0, label: 'developers', tone: 'danger' },
    ],
  }),

  b(114.2, 121.9, 'panel', {
    v: 'slot',
    kicker: 'The house always wins',
    tSpin1: 114.5,
    tStop1: 115.5,
    tSpin2: 116.9,
    tStop2: 117.8,
    tDrain: [117.4, 121.3],
  }),

  b(121.9, 125.6, 'words', {
    kicker: 'To be fair',
    lines: [{ s: 'The funny part?' }, { s: 'It isn’t entirely' }, { s: 'their fault.', tone: 'gold' }],
  }),

  b(125.6, 133.5, 'words', {
    kicker: 'But think about it',
    lines: [{ s: 'You think the model makes you' }, { s: 'redo all that work.' }],
    after: { at: 130.5, label: 'and slightly', s: '…it does.' },
  }),

  b(133.5, 145.2, 'compare', {
    kicker: 'Where the problem really lives',
    left: {
      head: 'Model capabilities alone',
      tone: 'danger',
      items: ['every job in one brain', 'context fills up', 'quality falls off a cliff'],
    },
    right: {
      head: 'Your own architecture',
      tone: 'gold',
      items: ['the same model, organised', 'clear lanes, shared memory', 'keeps performing as it grows'],
    },
    verdict: { s: 'Architecture is the multiplier.', at: 141.2 },
  }),

  b(145.2, 160.1, 'steps', {
    kicker: 'What’s coming',
    steps: [
      { label: 'Feels unstoppable', sub: 'at first', glyph: 'bolt' },
      { label: 'The invisible ceiling', sub: 'the context cliff', glyph: 'cliff' },
      { label: 'The workflow shift', sub: 'that actually ships', glyph: 'rocket' },
    ],
  }),

  /* ───────────────────────── ACT I ───────────────────────── */
  b(160.1, 163.9, 'title', { n: '01', kicker: 'Act one', title: 'Why it feels so good\nat the start' }),

  b(163.9, 172.4, 'words', {
    kicker: 'Why nobody warns you',
    lines: [{ s: 'Nobody warns you,' }, { s: 'because at the start' }, { s: 'the tools aren’t lying.', tone: 'gold' }],
    tag: { s: 'They really are that fast.', at: 169.9, tone: 'gold' },
  }),

  b(172.4, 187.6, 'panel', {
    v: 'memory',
    mode: 'fits',
    kicker: 'Three files, 400 lines',
    tView: 180.2,
    tNodes: [180.7, 181.3, 181.9],
    tTag: 182.6,
  }),

  b(187.6, 192.4, 'steps', {
    kicker: 'Instant win',
    cols: 2,
    steps: [
      { label: '“Add dark mode.”', sub: 'one sentence', glyph: 'cursor' },
      { label: 'Nailed it.', sub: 'first try', glyph: 'check', tone: 'gold' },
    ],
  }),

  b(192.4, 200.9, 'loop', {
    kicker: 'The dopamine loop',
    center: 'INSTANT\nFEEDBACK',
    labs: ['Type a sentence', 'Get a feature', 'Type another', 'Get an API integration'],
    laps: 2,
  }),

  b(200.9, 208.3, 'words', {
    kicker: 'So you keep going',
    lines: [{ s: 'The hard part of building' }, { s: 'a business?' }],
    tag: { s: 'Officially solved.', at: 202.6, tone: 'gold' },
  }),

  b(208.3, 217.0, 'stack', {
    kicker: 'And so you stack',
    base: 'platform',
    tiles: [
      { label: 'User roles', at: 208.6, glyph: 'user' },
      { label: 'Stripe', at: 210.2, glyph: 'card' },
      { label: 'Notifications', at: 211.4, glyph: 'bell' },
      { label: 'Analytics', at: 213.0, glyph: 'chart' },
    ],
    footer: 'Every new prompt feels like progress.',
    footerAt: 214.5,
  }),

  b(217.0, 221.5, 'words', {
    kicker: 'Progress?',
    lines: [{ s: 'The file tree keeps growing.' }, { s: 'The UI keeps looking cleaner.' }],
  }),

  b(221.5, 227.5, 'stack', {
    kicker: 'What you don’t see',
    base: 'clock',
    wobble: true,
    tiles: [
      { label: 'One more feature', at: 221.9, glyph: 'bolt' },
      { label: 'One more page', at: 223.2, glyph: 'layers' },
      { label: 'One more idea', at: 224.5, glyph: 'spark' },
    ],
    footer: 'A house of cards on a ticking clock.',
    footerAt: 225.4,
  }),

  /* ───────────────────────── ACT II ───────────────────────── */
  b(227.5, 230.3, 'title', { n: '02', kicker: 'Act two', title: 'The context cliff' }),

  b(230.3, 245.3, 'panel', {
    v: 'cliff',
    kicker: 'The invisible ceiling',
    tCeil: 231.6,
    tName: 234.1,
    tCross: 240.7,
    tFlip: 241.6,
  }),

  b(245.3, 253.8, 'compare', {
    kicker: 'Why it flips',
    left: {
      head: 'A real product',
      tone: 'cobalt',
      items: ['front-end', 'back-end', 'database', 'security', 'billing'],
    },
    right: {
      head: 'One chat window',
      tone: 'danger',
      items: ['one thread', 'one context', 'everything, at once'],
    },
    verdict: { s: 'You’re treating one like the other.', at: 250.4 },
  }),

  b(253.8, 272.8, 'panel', {
    v: 'roles',
    kicker: 'One thread, five jobs',
    tRoles: [258.4, 261.2, 262.7, 264.4, 266.0],
    tOverflow: 268.2,
    tTag: 269.2,
  }),

  b(272.8, 282.2, 'words', {
    kicker: 'Be honest',
    lines: [{ s: 'Could even 10 developers' }, { s: 'do all of that —' }, { s: 'at the price you pay?' }],
    tag: { s: 'No.', at: 281.2, tone: 'danger' },
  }),

  b(282.2, 291.2, 'bars', {
    kicker: 'Even a model has limits',
    rows: [{ label: 'AI model · one context window', pct: 100, tone: 'danger', note: 'limit reached' }],
    footer: 'It was never built to hold everything.',
    footerAt: 287.4,
  }),

  b(291.2, 305.0, 'stack', {
    kicker: 'The codebase grows',
    base: 'ceiling',
    ceilingAt: 298.4,
    tiles: [
      { label: 'Another feature', at: 292.0, glyph: 'bolt' },
      { label: 'Another one', at: 293.9, glyph: 'layers' },
      { label: 'One more', at: 295.8, glyph: 'gear' },
      { label: '“Feature family”', at: 298.0, glyph: 'spark' },
    ],
    footer: 'Yeah, I said it.',
    footerAt: 299.9,
  }),

  b(305.0, 316.2, 'words', {
    kicker: 'The part you skipped',
    lines: [{ s: 'Your big idea never even' }, { s: 'included its MVP.' }],
    after: { at: 309.9, label: 'MVP', s: 'Minimum Viable Product.' },
  }),

  b(316.2, 326.4, 'chips', {
    kicker: 'Instead you added',
    cols: 3,
    compact: true,
    items: [
      { glyph: 'cube', label: 'A 3D landing page', sub: 'moves like a video game', state: 'bad', at: 0.35 },
      { glyph: 'toggle', label: 'Theme toggles', sub: 'light / dark / chaos', state: 'bad', at: 3.3 },
      { glyph: 'gear', label: 'A settings page', sub: '0 useful settings', state: 'bad', at: 5.7 },
    ],
    footer: '“Just one more page.”',
    footerAt: 323.6,
  }),

  b(326.4, 336.0, 'panel', {
    v: 'memory',
    mode: 'overflow',
    kicker: 'The window fills up',
    tFull: 330.2,
    tSpill: 331.0,
    tTag: 332.7,
  }),

  b(336.0, 341.2, 'panel', {
    v: 'code',
    mode: 'duplicate',
    kicker: 'So it starts guessing',
    tLeft: 336.3,
    tRight: 338.0,
    tTag: 339.4,
  }),

  b(341.2, 344.6, 'panel', {
    v: 'code',
    mode: 'hallucinate',
    kicker: 'It starts guessing',
    tType: [341.4, 342.6],
    tErr: 342.8,
  }),

  b(344.6, 352.2, 'panel', {
    v: 'foundation',
    kicker: 'Surface vs foundation',
    tPatches: [345.3, 346.3, 347.3],
    tCrack: [345.6, 350.4],
    tTag: 349.8,
  }),

  b(352.2, 359.3, 'panel', {
    v: 'chat',
    mode: 'resolved',
    kicker: 'The worst part',
    tUser: 352.5,
    tAi: 353.9,
    tSpark: 355.3,
    tTag: 356.3,
  }),

  b(359.3, 364.6, 'words', {
    kicker: 'Let’s be honest',
    danger: true,
    lines: [{ s: 'No, you didn’t.', strike: true }, { s: 'You swept the broken glass' }, { s: 'under a different rug.' }],
  }),

  b(364.6, 377.9, 'compare', {
    kicker: 'The usual advice',
    left: {
      head: 'What people tell you',
      tone: 'dim',
      items: ['“Just write better prompts.”', '“Spend 6 hours on markdown rules', '  before every single edit.”'],
    },
    right: {
      head: 'Let’s be real',
      tone: 'gold',
      items: ['Nobody started using AI', 'to babysit context files.'],
    },
    verdict: { s: 'You wanted to build a business.', at: 374.6 },
  }),

  b(377.9, 389.9, 'steps', {
    kicker: 'Why you started',
    steps: [
      { label: 'Build a business', sub: 'not a prompt hobby', glyph: 'bolt' },
      { label: 'Ship a product', sub: 'something real', glyph: 'rocket' },
      { label: 'Actually run it', sub: 'and get paid', glyph: 'chart', tone: 'gold' },
    ],
  }),

  b(389.9, 395.6, 'words', {
    kicker: 'The real problem',
    lines: [{ s: 'It isn’t your prompting.', strike: true }, { s: 'It’s single-window coding.', tone: 'gold' }],
  }),

  b(395.6, 408.3, 'compare', {
    kicker: 'How real companies scale',
    left: {
      head: 'One exhausted generalist',
      tone: 'danger',
      items: ['design + backend + database', 'security + QA, all at once', 'screamed at from every side'],
    },
    right: {
      head: 'A team of specialists',
      tone: 'gold',
      items: ['each owns one lane', 'everyone reads the same blueprint', 'work happens in parallel'],
    },
    verdict: { s: 'Same blueprint, many specialists.', at: 405.6 },
  }),

  b(408.3, 420.6, 'brand', {
    mode: 'collapse',
    kicker: 'The workflow I switched to',
    body: 'Instead of cramming a growing repo into one choked window…',
  }),

  b(420.6, 435.2, 'diagram', {
    kicker: 'Built for big codebases',
    brandChip: 'atai.inc',
    nodes: [
      { id: 'ctx', label: 'Persistent context', sub: 'massive repo · stays coherent', x: 0.5, y: 0.26, w: 560, glyph: 'layers', tone: 'gold' },
      { id: 'fe', label: 'Front-end', sub: 'agent', x: 0.16, y: 0.76, glyph: 'cube', tone: 'cobalt', at: 430.4 },
      { id: 'be', label: 'Back-end', sub: 'agent', x: 0.33, y: 0.76, glyph: 'code', tone: 'cobalt', at: 430.7 },
      { id: 'db', label: 'Database', sub: 'agent', x: 0.5, y: 0.76, glyph: 'db', tone: 'cobalt', at: 431.0 },
      { id: 'sec', label: 'Security', sub: 'agent', x: 0.67, y: 0.76, glyph: 'shield', tone: 'cobalt', at: 431.3 },
      { id: 'qa', label: 'QA', sub: 'agent', x: 0.84, y: 0.76, glyph: 'check', tone: 'cobalt', at: 431.6 },
    ],
    wires: [
      { from: 'ctx', to: 'fe', at: 430.5 },
      { from: 'ctx', to: 'be', at: 430.8 },
      { from: 'ctx', to: 'db', at: 431.1 },
      { from: 'ctx', to: 'sec', at: 431.4 },
      { from: 'ctx', to: 'qa', at: 431.7 },
    ],
    footer: 'Context that holds. Work split across specialist agents.',
    footerAt: 432.4,
  }),

  b(435.2, 448.9, 'chips', {
    kicker: 'Specialist agents',
    brandChip: 'atai.inc',
    cols: 5,
    compact: true,
    items: [
      { glyph: 'cube', label: 'Front-end', sub: 'clean · focused', state: 'ok', at: 0.4 },
      { glyph: 'code', label: 'Back-end', sub: 'clean · focused', state: 'ok', at: 0.8 },
      { glyph: 'db', label: 'Database', sub: 'clean · focused', state: 'ok', at: 1.2 },
      { glyph: 'shield', label: 'Security', sub: 'clean · focused', state: 'ok', at: 1.6 },
      { glyph: 'check', label: 'QA', sub: 'clean · focused', state: 'ok', at: 2.0 },
    ],
    footer: 'Each one carries only its own lane — not every unrelated file.',
    footerAt: 439.4,
  }),

  b(448.9, 465.5, 'diagram', {
    kicker: 'Not working in silos',
    brandChip: 'atai.inc',
    nodes: [
      { id: 'mem', label: 'Shared memory', sub: 'one understanding of the system', x: 0.5, y: 0.3, w: 560, glyph: 'spark', tone: 'gold' },
      { id: 'fe', label: 'Front-end', sub: 'agent', x: 0.16, y: 0.78, glyph: 'cube', tone: 'cobalt' },
      { id: 'be', label: 'Back-end', sub: 'updates logic', x: 0.33, y: 0.78, glyph: 'code', tone: 'cobalt' },
      { id: 'db', label: 'Database', sub: 'agent', x: 0.5, y: 0.78, glyph: 'db', tone: 'cobalt' },
      { id: 'sec', label: 'Security', sub: 'agent', x: 0.67, y: 0.78, glyph: 'shield', tone: 'cobalt' },
      { id: 'qa', label: 'QA', sub: 'agent', x: 0.84, y: 0.78, glyph: 'check', tone: 'cobalt' },
    ],
    wires: [
      { from: 'be', to: 'mem', at: 456.8, pulse: [457.0, 457.6] },
      { from: 'mem', to: 'fe', at: 457.4, pulse: [457.7, 458.3] },
      { from: 'mem', to: 'db', at: 457.5, pulse: [457.9, 458.5] },
      { from: 'mem', to: 'sec', at: 457.6, pulse: [458.1, 458.7] },
      { from: 'mem', to: 'qa', at: 457.7, pulse: [458.3, 458.9] },
      { from: 'fe', to: 'be', at: 449.6, dim: true },
      { from: 'be', to: 'db', at: 449.7, dim: true },
      { from: 'db', to: 'sec', at: 449.8, dim: true },
      { from: 'sec', to: 'qa', at: 449.9, dim: true },
    ],
    footer: 'One agent changes a piece of logic — the others know what changed, and why.',
    footerAt: 459.6,
  }),

  b(465.5, 469.7, 'chips', {
    kicker: 'What you don’t get',
    cols: 2,
    items: [
      { glyph: 'x', label: 'Blind overwrites', sub: 'nobody clobbers your work', state: 'strike', at: 0.35 },
      { glyph: 'x', label: 'Mysterious regressions', sub: 'nothing breaks “somewhere else”', state: 'strike', at: 1.4 },
    ],
  }),

  b(469.7, 483.9, 'compare', {
    kicker: 'It changes your job',
    left: {
      head: 'Stressed junior dev',
      tone: 'danger',
      items: ['stuck in a re-prompting loop', 'chasing the window all day', 'building nothing that ships'],
    },
    right: {
      head: 'Back in the founder seat',
      tone: 'gold',
      items: ['managing the business', 'the agent team executes the build', 'you decide, they deliver'],
    },
    verdict: { s: 'Same person. Different seat.', at: 477.0 },
  }),

  b(483.9, 488.6, 'brand', { mode: 'mini', kicker: 'Reminder', url: 'atai.inc', body: 'Link in the description.' }),

  /* ───────────────────────── ACT III ───────────────────────── */
  b(488.6, 493.6, 'title', { n: '03', kicker: 'Act three', title: 'The psychological trap\nof the re-prompt loop' }),

  b(493.6, 507.9, 'loop', {
    kicker: 'If nothing changes',
    center: 'SINGLE\nWINDOW',
    center2: 'FULL-TIME\nPLAYER',
    center2At: 503.3,
    labs: ['Prompt', 'It breaks', 'Re-prompt', 'Reword it', 'Paste the file', 'Again'],
    laps: 3,
  }),

  b(507.9, 518.4, 'chips', {
    kicker: 'What you tell yourself',
    cols: 2,
    items: [
      { glyph: 'cursor', label: '“Just one more prompt.”', sub: 'this one will fix it', state: 'bad', at: 0.45 },
      { glyph: 'doc', label: '“Let me reword it.”', sub: 'maybe the wording was off', state: 'bad', at: 4.4 },
      { glyph: 'layers', label: '“Paste the whole file again.”', sub: 'more context, surely', state: 'bad', at: 7.2 },
      { glyph: 'toggle', label: '“Let me switch models.”', sub: 'the next one will get it', state: 'bad', at: 8.9 },
    ],
    footer: 'Two hours go by. Four hours go by.',
    footerAt: 516.8,
  }),

  b(518.4, 526.6, 'stats', {
    kicker: 'In all that time',
    danger: true,
    stats: [
      { value: 0, label: 'users talked to', tone: 'danger' },
      { value: 0, label: 'offers tested', tone: 'danger' },
      { value: 0, prefix: '$', label: 'made', tone: 'danger' },
    ],
    footer: 'Not one dollar.',
    footerAt: 524.6,
  }),

  b(526.6, 533.4, 'panel', {
    v: 'chat',
    mode: 'tuesday',
    kicker: 'Entire Tuesday',
    tUser: 526.9,
    tAi: 528.4,
    tUser2: 531.4,
    tAi2: 532.2,
  }),

  b(533.4, 544.2, 'stats', {
    kicker: 'The darkest part of the trap',
    danger: true,
    stats: [{ value: 50, suffix: 'h', label: 'already sunk into it', tone: 'danger' }],
    footer: 'The more broken it gets, the harder it is to walk away.',
    footerAt: 538.6,
  }),

  b(544.2, 550.3, 'bars', {
    kicker: 'So close',
    rows: [{ label: '“Just 95% done”', pct: 95, tone: 'gold', note: '…for three straight weeks' }],
    footer: 'Week 1  →  Week 2  →  Week 3',
    footerAt: 546.6,
  }),

  b(550.3, 558.5, 'bars', {
    kicker: 'Meanwhile',
    rows: [
      { label: 'Your AI bill', pct: 93, tone: 'danger', note: '↑ keeps climbing' },
      { label: 'Your launch date', pct: 33, tone: 'danger', note: '→ keeps slipping' },
      { label: 'Your motivation', pct: 11, tone: 'danger', note: '↓ slowly bleeding out' },
    ],
    footer: '',
  }),

  /* ───────────────────────── ACT IV ───────────────────────── */
  b(558.5, 562.0, 'title', { n: '04', kicker: 'Act four', title: 'The rule that saves\nyour project' }),

  b(562.0, 569.2, 'panel', {
    v: 'terminal',
    kicker: 'If this is you right now',
    tTag: 566.6,
  }),

  b(569.2, 574.1, 'panel', {
    v: 'keyhole',
    kicker: 'Hear me out',
    tPush: 569.6,
    tStrain: 571.0,
    tTag: 572.2,
  }),

  b(574.1, 581.2, 'steps', {
    kicker: 'The rule',
    steps: [
      { label: 'Separate responsibilities', sub: 'one job per agent', glyph: 'layers' },
      { label: 'Clear lanes', sub: 'each owns its stack', glyph: 'cube' },
      { label: 'Shared memory', sub: 'one source of truth', glyph: 'spark' },
      { label: 'Persistent context', sub: 'stays coherent as it grows', glyph: 'db', tone: 'gold' },
    ],
  }),

  b(581.2, 591.0, 'diagram', {
    kicker: 'Coherent as it grows',
    brandChip: 'atai.inc',
    nodes: [
      { id: 'ctx', label: 'Persistent context', sub: 'the whole system, always loaded', x: 0.5, y: 0.22, w: 600, glyph: 'layers', tone: 'gold' },
      { id: 'mem', label: 'Shared memory', sub: 'decisions, changes, reasons', x: 0.5, y: 0.5, w: 600, glyph: 'spark', tone: 'cobalt', at: 585.0 },
      { id: 'l1', label: 'Front-end', sub: 'lane', x: 0.22, y: 0.79, glyph: 'cube', tone: 'ok', at: 582.4 },
      { id: 'l2', label: 'Back-end', sub: 'lane', x: 0.42, y: 0.79, glyph: 'code', tone: 'ok', at: 582.9 },
      { id: 'l3', label: 'Database', sub: 'lane', x: 0.62, y: 0.79, glyph: 'db', tone: 'ok', at: 583.4 },
      { id: 'l4', label: 'QA', sub: 'lane', x: 0.82, y: 0.79, glyph: 'check', tone: 'ok', at: 583.9 },
    ],
    wires: [
      { from: 'ctx', to: 'mem', at: 585.1, pulse: [585.4, 586.2] },
      { from: 'mem', to: 'l1', at: 585.6 },
      { from: 'mem', to: 'l2', at: 585.8 },
      { from: 'mem', to: 'l3', at: 586.0 },
      { from: 'mem', to: 'l4', at: 586.2 },
      { from: 'l1', to: 'l2', at: 587.0, dim: true },
      { from: 'l2', to: 'l3', at: 587.1, dim: true },
      { from: 'l3', to: 'l4', at: 587.2, dim: true },
    ],
    footer: 'Or restructure how you scope your builds — the system stays coherent.',
    footerAt: 587.6,
  }),

  b(591.0, 594.9, 'panel', {
    v: 'close',
    kicker: 'The finish line',
    tClose: 591.8,
    tShut: 592.9,
    tShip: 593.2,
  }),

  b(594.9, 606.6, 'compare', {
    kicker: 'What users actually care about',
    left: {
      head: 'They don’t care',
      tone: 'dim',
      items: ['how clean your refactor is', 'whether you used 3 agents or 30', 'how clever your stack looks'],
    },
    right: {
      head: 'They care about one thing',
      tone: 'gold',
      items: ['the pain they have', 'that you make it go away', 'enough to pay for it'],
    },
    verdict: { s: 'Solve the pain. Get paid.', at: 603.6 },
  }),

  b(606.6, 610.6, 'words', {
    kicker: 'Say it with me',
    lines: [{ s: 'Stop babysitting prompts.', strike: true }, { s: 'Start running the business.', tone: 'gold' }],
  }),

  b(610.6, 617.8, 'panel', {
    v: 'next',
    kicker: 'The next step',
    tBuild: 610.9,
    tPay: 613.6,
    tNoDm: 615.2,
  }),

  b(617.8, 623.3, 'panel', {
    v: 'endcard',
    kicker: 'Watch next',
    tCard: 617.9,
    tLine: 619.4,
    tCta: 620.6,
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
