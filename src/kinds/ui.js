import { el, clamp, inv, lerp, easeOut, easeOutExpo } from '../lib/util.js';

function chrome(title, w, h) {
  const win = el('div', 'win');
  win.style.width = `${w}px`;
  win.style.height = `${h}px`;
  const bar = el('div', 'bar');
  bar.append(el('i', 'dot r'), el('i', 'dot y'), el('i', 'dot g'), el('span', 'title', title));
  win.appendChild(bar);
  return win;
}

/* ------------------------------------------------------------ editor --- */

const CODE = [
  [['kw', 'export async function '], ['fn', 'createBooking'], ['', '('], ['ty', 'req'], ['', ', '], ['ty', 'res'], ['', ') {']],
  [],
  [['cm', '  // validate, retry, log, idempotency keys']],
  [['', '  '], ['kw', 'const'], ['', ' slot = '], ['kw', 'await'], ['', 'findSlot('], ['ty', 'req'], ['', '.body)']],
  [['', '  '], ['kw', 'if'], ['', ' (!slot) '], ['kw', 'return'], ['', ' res.status('], ['st', '409'], ['', ').json({ '], ['st', '"taken"'], ['', ' })']],
  [],
  [['cm', '  // TODO: talk to one customer before shipping this']],
  [['', '  '], ['kw', 'const'], ['', ' booking = '], ['kw', 'await'], ['', ' db.insert(slot, '], ['ty', 'req'], ['', '.body)']],
  [['', '  '], ['kw', 'return'], ['', ' res.json(booking)']],
  [['', '}']],
];

function editor(shot) {
  const win = chrome('booking-service / src/bookings/create.ts', 1460, 800);
  const body = el('div', 'body');
  win.appendChild(body);

  const rows = CODE.map((tokens, i) => {
    const row = el('div', 'row');
    row.appendChild(el('span', 'ln', String(i + 1)));
    const code = el('span', 'code');
    const spans = tokens.map(([cls, text]) => {
      const s = el('span', cls || null, '');
      s.dataset.text = text;
      code.appendChild(s);
      return s;
    });
    row.appendChild(code);
    body.appendChild(row);
    return { row, spans, code };
  });

  const cursor = el('i', 'cursor');
  const cps = shot.cps ?? 34;

  return {
    root: win,
    update(t) {
      let budget = Math.max(0, Math.floor((t - shot.t0 - 0.25) * cps));
      let lastRow = null;
      for (const r of rows) {
        let used = 0;
        for (const s of r.spans) {
          const text = s.dataset.text;
          const take = clamp(budget - used, 0, text.length);
          s.textContent = text.slice(0, take);
          used += take;
        }
        budget -= used;
        if (used > 0 || r.spans.length === 0) lastRow = r;
        r.row.style.opacity = budget >= 0 || used > 0 ? '1' : '0.35';
      }
      if (lastRow) lastRow.code.appendChild(cursor);
    },
  };
}

/* ------------------------------------------------------------- email --- */

function email(shot) {
  const win = chrome('Mail — Drafts', 1420, 790);
  win.classList.add('email');

  const list = el('div', 'list');
  for (const item of shot.list || []) {
    const it = el('div', `item${item.unread ? ' unread' : ''}`);
    it.appendChild(el('div', 'who', item.who));
    it.appendChild(el('div', 'subj', item.subj));
    list.appendChild(it);
  }
  win.appendChild(list);

  const pane = el('div', 'pane');
  pane.appendChild(el('div', 'field', 'To: ')).innerHTML = 'To: <b>owner@summitdental.com</b>';
  pane.appendChild(el('div', 'field', 'Subject: ')).innerHTML = 'Subject: <b>2 missed calls a week</b>';
  const compose = el('div', 'compose');
  pane.appendChild(compose);
  const send = el('button', 'send', 'Send');
  pane.appendChild(send);
  const pointer = el('div', 'pointer');
  pane.appendChild(pointer);
  win.appendChild(pane);

  const text = shot.text || '';
  const cps = shot.cps ?? 30;

  return {
    root: win,
    update(t) {
      const n = Math.floor(clamp((t - shot.t0 - 0.3) * cps, 0, text.length));
      compose.textContent = text.slice(0, n);
      const hover = easeOutExpo(clamp(inv(shot.t0 + 1.2, shot.t0 + 2.4, t)));
      const hx = lerp(1140, 200, hover);
      const hy = lerp(700, 726, hover);
      pointer.style.left = `${hx.toFixed(1)}px`;
      pointer.style.top = `${hy.toFixed(1)}px`;
      pointer.style.opacity = (0.25 + 0.75 * hover).toFixed(3);
      send.style.boxShadow = `0 0 ${(60 * hover).toFixed(0)}px rgba(91,140,255,${(0.55 * hover).toFixed(2)})`;
    },
  };
}

/* ----------------------------------------------------------- reviews --- */

function reviews(shot) {
  const win = chrome('trustpilot · summit dental', 1400, 810);
  win.classList.add('reviews');
  const body = el('div', 'body');
  win.appendChild(body);

  const cards = (shot.items || []).map((item, i) => {
    const card = el('div', `review${item.hot ? ' hot' : ''}`);
    card.appendChild(el('div', 'stars', '★'.repeat(item.stars ?? 1) + '☆'.repeat(5 - (item.stars ?? 1))));
    card.appendChild(el('div', 'text', item.text));
    card.appendChild(el('div', 'meta', item.meta || ''));
    body.appendChild(card);
    return { card, i, item };
  });

  return {
    root: win,
    update(t) {
      for (const c of cards) {
        const at = shot.t0 + 0.15 + c.i * (shot.stagger ?? 0.75);
        const p = easeOutExpo(clamp(inv(at, at + 0.5, t)));
        c.card.style.opacity = p.toFixed(3);
        c.card.style.transform = `translateY(${((1 - p) * 26).toFixed(1)}px)`;
      }
    },
  };
}

/* -------------------------------------------------------------- loom --- */

function loom(shot) {
  const win = chrome('Loom · recording', 1460, 810);
  win.classList.add('loom');
  const body = el('div', 'body');
  win.appendChild(body);

  const rec = el('div', 'rec');
  rec.append(el('i'), el('span', null, 'REC'));
  body.appendChild(rec);

  const clock = el('div', 'time', '0:00');
  body.appendChild(clock);

  const bubble = el('div', 'bubble', '🙂');
  body.appendChild(bubble);

  const script = el('div', 'script');
  const lines = (shot.items || []).map((text, i) => {
    const d = el('div', null, text);
    script.appendChild(d);
    return { d, i };
  });
  body.appendChild(script);

  return {
    root: win,
    update(t) {
      const elapsed = Math.max(0, t - shot.t0) + (shot.offset ?? 0);
      clock.textContent = `${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}`;
      rec.style.opacity = (Math.floor(elapsed * 2) % 2 === 0 ? 1 : 0.25).toFixed(2);
      for (const l of lines) {
        const at = shot.t0 + 0.2 + l.i * (shot.stagger ?? 0.9);
        const p = easeOutExpo(clamp(inv(at, at + 0.45, t)));
        l.d.style.opacity = p.toFixed(3);
        l.d.style.transform = `translateY(${((1 - p) * 18).toFixed(1)}px)`;
      }
    },
  };
}

/* ---------------------------------------------------------- builder --- */

const put = (node, text) => {
  if (node.textContent !== text) node.textContent = text;
};

function prompt(shot) {
  const win = chrome('builder — new project', 1460, 800);
  win.classList.add('builder');

  const body = el('div', 'body');
  win.appendChild(body);

  const side = el('div', 'side');
  side.appendChild(el('div', 'label', 'prompt'));
  const ask = el('div', 'ask');
  const typed = el('span', 'typed');
  const caret = el('i', 'caret');
  ask.append(typed, caret);
  side.appendChild(ask);
  side.appendChild(el('div', 'hint', '↵ build'));
  const clock = el('div', 'clock');
  clock.appendChild(el('span', null, 'elapsed'));
  const clockVal = el('b', null, '00:00');
  clock.appendChild(clockVal);
  side.appendChild(clock);
  body.appendChild(side);

  const out = el('div', 'out');
  out.appendChild(el('div', 'label', 'generated'));
  const grid = el('div', 'cards');
  const cards = (shot.cards || []).map((c) => {
    const card = el('div', 'card');
    card.appendChild(el('div', 'ct', c.title));
    card.appendChild(el('div', 'cs', c.sub));
    const prev = el('div', `prev ${c.kind}`);

    if (c.kind === 'auth') {
      prev.append(el('i', 'f'), el('i', 'f'), el('i', 'f short'));
      const btns = el('div', 'btns');
      btns.append(el('i', 'pri'), el('i'));
      prev.appendChild(btns);
    } else if (c.kind === 'dash') {
      const bars = el('div', 'vbars');
      for (const h of c.heights || [34, 58, 44, 78, 62, 96]) {
        const bar = el('i');
        bar.style.height = `${h}%`;
        bars.appendChild(bar);
      }
      prev.appendChild(bars);
    } else {
      for (let k = 0; k < 3; k++) {
        const tb = el('div', 'tb');
        tb.append(el('em'), el('span'));
        prev.appendChild(tb);
      }
    }

    card.appendChild(prev);
    card.appendChild(el('div', 'done', c.badge || 'done'));
    grid.appendChild(card);
    return { card, at: c.at };
  });
  out.appendChild(grid);
  body.appendChild(out);

  const text = shot.text || '';
  const cps = shot.cps ?? 34;
  const clockAt = shot.clockAt ?? shot.t0 + 1.4;
  const clockSpan = shot.clockSpan ?? 1.7;

  return {
    root: win,
    update(t) {
      const n = Math.floor(clamp((t - shot.t0 - 0.25) * cps, 0, text.length));
      put(typed, text.slice(0, n));
      caret.style.opacity = n < text.length || Math.floor(t * 2.4) % 2 === 0 ? '1' : '0.15';

      const secs = Math.round(clamp((t - clockAt) / clockSpan, 0, 1) * 30);
      put(clockVal, `00:${String(secs).padStart(2, '0')}`);
      clockVal.style.color = secs >= 30 ? 'var(--lime)' : '';

      for (const c of cards) {
        const at = c.at ?? shot.t0 + 1;
        const p = easeOutExpo(clamp(inv(at, at + 0.5, t)));
        c.card.style.opacity = p.toFixed(3);
        c.card.style.transform = `translateY(${((1 - p) * 26).toFixed(1)}px) scale(${(0.94 + 0.06 * p).toFixed(3)})`;
      }
    },
  };
}

/* ----------------------------------------------------------- reddit --- */

function reddit(shot) {
  const win = chrome(shot.window || 'reddit · r/SaaS', 1360, 760);
  win.classList.add('reddit');

  const body = el('div', 'body');
  win.appendChild(body);

  const post = el('div', 'post');
  const vote = el('div', 'vote');
  vote.append(el('i', 'up'), el('b', null, shot.score || '1'), el('i', 'down'));
  const main = el('div', 'main');
  main.appendChild(el('div', 'rmeta', shot.meta || ''));
  main.appendChild(el('div', 'rtitle', shot.rtitle || ''));
  main.appendChild(el('div', 'rtext', shot.rtext || ''));
  const foot = el('div', 'rfoot');
  for (const s of shot.foot || ['0 comments', 'share', 'save']) foot.appendChild(el('span', null, s));
  main.appendChild(foot);
  post.append(vote, main);
  body.appendChild(post);

  const mod = el('div', 'rmod');
  mod.appendChild(el('div', 'k', 'removed by a moderator'));
  mod.appendChild(el('div', 'why', shot.reason || 'Rule 2 · self-promotion'));
  const timer = el('div', 'timer');
  timer.append(el('span', null, 'time on the platform'), el('b', null, shot.elapsed || '00:04.0'));
  mod.appendChild(timer);
  body.appendChild(mod);

  const at = shot.removeAt ?? shot.t0 + 1.9;

  return {
    root: win,
    update(t) {
      const p = easeOutExpo(clamp(inv(at, at + 0.28, t)));
      post.style.opacity = (1 - 0.72 * p).toFixed(3);
      post.style.transform = `scale(${(1 - 0.02 * p).toFixed(4)})`;
      post.style.filter = p > 0.02 ? `saturate(${(1 - 0.6 * p).toFixed(2)})` : 'none';
      mod.style.opacity = p.toFixed(3);
      mod.style.transform = `translate(-50%,-50%) scale(${(1.5 - 0.5 * p).toFixed(3)}) rotate(-3deg)`;
      mod.style.filter = p < 0.96 ? `blur(${((1 - p) * 10).toFixed(1)}px)` : 'none';
    },
  };
}

/* ------------------------------------------------------------ inbox --- */

function inbox(shot) {
  const win = chrome(shot.window || 'Mail — Sent', 1460, 810);
  win.classList.add('mail');

  const body = el('div', 'body');
  win.appendChild(body);

  const head = el('div', 'head');
  head.appendChild(el('div', 'label', shot.label || 'cold outreach'));
  const stats = el('div', 'stats');
  const stat = (label) => {
    const s = el('div', 'stat');
    s.appendChild(el('span', null, label));
    const v = el('b', null, '0');
    s.appendChild(v);
    stats.appendChild(s);
    return v;
  };
  const vSent = stat('sent');
  const vOpen = stat('opened');
  const vReply = stat('replies');
  head.appendChild(stats);
  body.appendChild(head);

  const list = el('div', 'list');
  const rows = (shot.items || []).map((item, i) => {
    const row = el('div', 'mailrow');
    row.appendChild(el('i', 'dot'));
    const who = el('div', 'who');
    who.appendChild(el('b', null, item.who));
    who.appendChild(el('span', null, item.subj));
    row.appendChild(who);
    const status = el('div', 'status', '');
    row.appendChild(status);
    const reply = el('div', 'reply', '');
    row.appendChild(reply);
    list.appendChild(row);
    return { row, status, reply, item, i };
  });
  body.appendChild(list);

  const start = shot.rowsAt ?? shot.t0 + 0.15;
  const nineAt = shot.nineAt ?? shot.t0 + 2.6;
  const replyAt = shot.replyAt ?? shot.t0 + 4.6;
  const unsubAt = shot.unsubAt ?? shot.t0 + 6.1;
  const last = rows[rows.length - 1];

  return {
    root: win,
    update(t) {
      let shown = 0;
      for (const r of rows) {
        const at = start + r.i * 0.14;
        const p = easeOutExpo(clamp(inv(at, at + 0.35, t)));
        r.row.style.opacity = p.toFixed(3);
        r.row.style.transform = `translateY(${((1 - p) * 14).toFixed(1)}px)`;
        if (p > 0.5) shown++;

        if (r === last) {
          const unsub = t >= unsubAt;
          const replied = t >= replyAt;
          r.row.classList.toggle('bad', unsub);
          r.row.classList.toggle('hit', replied && !unsub);
          put(r.status, unsub ? 'unsubscribed' : replied ? 'replied' : '');
          put(r.reply, unsub ? '“please unsubscribe me.”' : replied ? '…' : '');
          r.status.style.opacity = replied ? '1' : '0';
          r.reply.style.opacity = unsub ? '1' : replied ? '0.5' : '0';
        } else {
          const q = clamp(inv(nineAt + r.i * 0.05, nineAt + r.i * 0.05 + 0.3, t));
          put(r.status, q > 0 ? 'not opened' : '');
          r.status.style.opacity = q.toFixed(3);
        }
      }

      put(vSent, String(shown));
      put(vOpen, '0');
      put(vReply, t >= replyAt ? '1' : '0');
      vReply.style.color = t >= replyAt ? 'var(--pink)' : '';
    },
  };
}

/* ---------------------------------------------------------- social ---- */

function comments(shot) {
  const win = chrome(shot.window || 'post · social', 1400, 800);
  win.classList.add('social');

  const body = el('div', 'body');
  win.appendChild(body);

  const phead = el('div', 'phead');
  phead.appendChild(el('div', 'av', shot.avatar || 'Y'));
  const pwho = el('div', 'pwho');
  pwho.appendChild(el('b', null, shot.author || 'you'));
  pwho.appendChild(el('span', null, shot.handle || '@you · 2h'));
  phead.appendChild(pwho);
  body.appendChild(phead);

  body.appendChild(el('div', 'ptext', shot.ptext || ''));
  const media = el('div', 'media');
  media.append(el('div', 'play'), el('span', 'dur', shot.dur || 'demo · 0:15'));
  body.appendChild(media);

  const likes = el('div', 'likes');
  const likeCount = el('b', null, '0');
  likes.append(el('span', 'heart', '♥'), likeCount, el('span', null, 'likes'));
  body.appendChild(likes);

  const likedBy = el('div', 'likedby', shot.likedBy || '');
  body.appendChild(likedBy);

  const thread = el('div', 'thread');
  const items = (shot.items || []).map((item, i) => {
    const c = el('div', 'cmt');
    c.appendChild(el('div', 'av sm', item.initial || (item.name || '?').slice(0, 1).toUpperCase()));
    const wrap = el('div', 'cw');
    const line = el('div', 'cmeta');
    line.append(el('b', null, item.name), el('span', null, item.meta || ''));
    wrap.append(line, el('div', 'ctext', item.text));
    c.appendChild(wrap);
    thread.appendChild(c);
    return { c, item, i };
  });
  body.appendChild(thread);

  const likeAt = shot.likeAt ?? shot.t0 + 0.6;
  const byAt = shot.byAt ?? shot.t0 + 1.2;

  return {
    root: win,
    update(t) {
      const lp = easeOutExpo(clamp(inv(likeAt, likeAt + 0.4, t)));
      put(likeCount, String(Math.round((shot.likes ?? items.length) * lp)));
      likes.style.opacity = lp.toFixed(3);
      const bp = clamp(inv(byAt, byAt + 0.45, t));
      likedBy.style.opacity = bp.toFixed(3);
      likedBy.style.transform = `translateY(${((1 - bp) * 10).toFixed(1)}px)`;
      for (const c of items) {
        const at = c.item.at ?? shot.t0 + 1 + c.i * 0.8;
        const p = easeOutExpo(clamp(inv(at, at + 0.45, t)));
        c.c.style.opacity = p.toFixed(3);
        c.c.style.transform = `translateY(${((1 - p) * 18).toFixed(1)}px)`;
      }
    },
  };
}

/* ------------------------------------------------------------ site ---- */

function site(shot) {
  const win = chrome(shot.url || 'zenithai.app', 1460, 800);
  win.classList.add('site');

  const body = el('div', 'body');
  win.appendChild(body);

  const hero = el('div', 'hero');
  hero.appendChild(el('div', 'badge', shot.badge || 'AI-POWERED · NEXT-GEN'));
  hero.appendChild(el('h1', null, shot.title || ''));
  hero.appendChild(el('p', null, shot.sub || ''));
  const cta = el('div', 'cta');
  cta.append(el('b', null, shot.cta || 'Get Started'), el('i', null, 'Book a demo'));
  hero.appendChild(cta);
  body.appendChild(hero);

  const panel = el('div', 'panel');
  panel.appendChild(el('div', 'ptitle', shot.panelTitle || 'a stranger lands on your site'));
  const timer = el('div', 'count');
  const num = el('b', null, '5');
  timer.append(num, el('span', null, 'seconds'));
  panel.appendChild(timer);
  const qs = (shot.qs || []).map((q, i) => {
    const row = el('div', 'q');
    row.appendChild(el('span', null, q.text));
    row.appendChild(el('em', null, q.answer || 'no idea'));
    panel.appendChild(row);
    return { row, q, i };
  });
  body.appendChild(panel);

  const countAt = shot.countAt ?? shot.t0 + 1.5;

  return {
    root: win,
    update(t) {
      const left = Math.max(0, Math.min(5, Math.ceil(countAt + 5 - t)));
      put(num, String(left));
      timer.classList.toggle('hot', left <= 2 && t >= countAt);
      for (const r of qs) {
        const at = r.q.at ?? shot.t0 + 1;
        const p = easeOutExpo(clamp(inv(at, at + 0.4, t)));
        r.row.style.opacity = p.toFixed(3);
        r.row.style.transform = `translateX(${((1 - p) * 20).toFixed(1)}px)`;
      }
    },
  };
}

const APPS = { editor, email, reviews, loom, prompt, reddit, inbox, comments, site };

export function build(shot) {
  const root = el('div', 'shot shot-ui');
  const app = (APPS[shot.app] || editor)(shot);
  root.appendChild(app.root);
  return { root, update: (t) => app.update(t) };
}
