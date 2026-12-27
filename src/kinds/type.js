import { el, rich, richWords, clamp, inv, easeOutExpo } from '../lib/util.js';

/**
 * Kinetic statement. Words rise out of the line mask one after another on the
 * line's cue, accent runs get a solid slab that wipes in behind the word, and
 * the backdrop drifts so the frame is never dead. Everything is a function of
 * t, so a re-render lands on exactly the same pixels.
 */
export function build(shot) {
  const root = el('div', `shot shot-type${shot.paper ? ' paper' : ''}`);

  const bg = el('div', `bg ${shot.bg || 'glow'}`);
  root.appendChild(bg);

  const stack = el('div', 'stack');
  let kicker = null;
  if (shot.kicker) {
    kicker = el('div', 'kicker', shot.kicker);
    stack.appendChild(kicker);
  }

  const lines = [];
  for (const line of shot.lines || []) {
    const wrap = el('div', `line${line.cls ? ` ${line.cls}` : ''}`);
    const inner = el('span');
    const words = richWords(inner, line.text, line.accent ? `accent ${line.accent}` : 'accent');
    wrap.appendChild(inner);
    stack.appendChild(wrap);
    lines.push({
      wrap,
      inner,
      words,
      slabs: words.filter((w) => w.classList.contains('slab')),
      at: line.at ?? shot.t0,
      pop: Boolean(line.pop),
    });
  }

  let sub = null;
  if (shot.sub) {
    sub = el('div', 'sub');
    rich(sub, shot.sub);
    stack.appendChild(sub);
  }

  root.appendChild(stack);

  const rise = 1.06;
  const STAGGER = 0.048;

  return {
    root,
    update(t) {
      if (shot.bg === 'grid') {
        bg.style.backgroundPosition = `${((t * 9) % 120).toFixed(1)}px ${((t * 5) % 120).toFixed(1)}px`;
      } else if (shot.bg === 'stripe') {
        bg.style.backgroundPosition = `${((t * 40) % 80).toFixed(1)}px 0px`;
      } else {
        bg.style.opacity = (0.7 + 0.3 * Math.sin(t * 1.05)).toFixed(3);
        bg.style.transform = `scale(${(1.05 + 0.06 * Math.sin(t * 0.7)).toFixed(4)})`;
      }

      if (kicker) {
        const p = easeOutExpo(clamp(inv(shot.t0, shot.t0 + 0.7, t)));
        kicker.style.opacity = (0.2 + 0.8 * p).toFixed(3);
        kicker.style.transform = `translateY(${((1 - p) * 14).toFixed(1)}px)`;
        kicker.style.letterSpacing = `${(0.14 + 0.16 * p).toFixed(3)}em`;
      }

      for (const line of lines) {
        for (let i = 0; i < line.words.length; i++) {
          const at = line.at + i * STAGGER;
          const p = easeOutExpo(clamp(inv(at, at + 0.5, t)));
          const w = line.words[i];
          w.style.transform = `translateY(${((1 - p) * 106).toFixed(2)}%) rotate(${((1 - p) * 3).toFixed(2)}deg)`;
          w.style.opacity = p > 0.02 ? '1' : '0';
        }

        for (const w of line.slabs) {
          const at = line.at + line.words.indexOf(w) * STAGGER + 0.2;
          const p = clamp(inv(at, at + 0.34, t));
          w.style.backgroundSize = `${(p * 100).toFixed(1)}% 0.96em`;
          w.classList.toggle('lit', p > 0.42);
        }

        const pop = line.pop
          ? 1 + 0.09 * (1 - easeOutExpo(clamp(inv(line.at + 0.16, line.at + 0.6, t))))
          : 1;
        line.inner.style.transform = `scale(${pop.toFixed(3)})`;
      }

      if (sub) {
        const at = shot.subAt ?? shot.t0 + 1.1;
        const p = clamp(inv(at, at + 0.5, t));
        sub.style.opacity = p.toFixed(3);
        sub.style.transform = `translateY(${((1 - p) * 14).toFixed(1)}px)`;
      }

      const push = clamp((t - shot.t0) / Math.max(0.1, shot.t1 - shot.t0));
      stack.style.transform = `scale(${(rise - 0.06 * push).toFixed(4)})`;
    },
  };
}
