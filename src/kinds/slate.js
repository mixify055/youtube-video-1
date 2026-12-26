import { el, richWords, clamp, inv, easeOutExpo } from '../lib/util.js';

const ORDINAL = { one: '01', two: '02', three: '03', four: '04', five: '05', six: '06' };

/**
 * Chapter card. A ghost numeral drifts behind the title, the label letters
 * space out, the rule draws itself and the title lands word by word — a
 * quarter of a second of build before the name is on screen.
 */
export function build(shot) {
  const root = el('div', 'shot shot-slate');
  root.appendChild(el('div', 'bg'));

  const found = /chapter\s+(\w+)/i.exec(shot.num || '');
  const ordinal = found ? ORDINAL[found[1].toLowerCase()] : null;
  let ghost = null;
  if (ordinal) {
    ghost = el('div', 'ghost', ordinal);
    root.appendChild(ghost);
  }

  const inner = el('div', 'inner');
  const num = el('div', 'num', shot.num || '');
  const rule = el('div', 'rule');
  const title = el('div', 'title');
  const words = richWords(title, shot.title || '');
  const slabs = words.filter((w) => w.classList.contains('slab'));
  inner.append(num, rule, title);

  let sub = null;
  if (shot.sub) {
    sub = el('div', 'sub');
    sub.textContent = shot.sub;
    inner.appendChild(sub);
  }
  root.appendChild(inner);

  const span = Math.max(0.1, shot.t1 - shot.t0);

  return {
    root,
    update(t) {
      const travel = clamp((t - shot.t0) / span);

      const pNum = easeOutExpo(clamp(inv(shot.t0, shot.t0 + 0.5, t)));
      num.style.opacity = pNum.toFixed(3);
      num.style.transform = `translateY(${((1 - pNum) * 10).toFixed(1)}px)`;
      num.style.letterSpacing = `${(0.52 - 0.12 * pNum).toFixed(3)}em`;

      const pRule = easeOutExpo(clamp(inv(shot.t0 + 0.1, shot.t0 + 0.8, t)));
      rule.style.transform = `scaleX(${pRule.toFixed(4)})`;

      for (let i = 0; i < words.length; i++) {
        const at = shot.t0 + 0.26 + i * 0.055;
        const p = easeOutExpo(clamp(inv(at, at + 0.55, t)));
        const w = words[i];
        w.style.opacity = p > 0.02 ? '1' : '0';
        w.style.transform = `translateY(${((1 - p) * 46).toFixed(1)}px) skewY(${((1 - p) * 5).toFixed(2)}deg)`;
      }

      for (const w of slabs) {
        const at = shot.t0 + 0.5 + words.indexOf(w) * 0.055;
        const p = clamp(inv(at, at + 0.36, t));
        w.style.backgroundSize = `${(p * 100).toFixed(1)}% 0.96em`;
        w.classList.toggle('lit', p > 0.42);
      }

      if (ghost) {
        const p = easeOutExpo(clamp(inv(shot.t0, shot.t0 + 0.7, t)));
        ghost.style.opacity = (0.95 * p).toFixed(3);
        ghost.style.transform = `translate3d(${(36 - 64 * travel).toFixed(1)}px, ${(-10 + 22 * travel).toFixed(1)}px, 0) scale(${(1.08 - 0.08 * travel).toFixed(3)})`;
      }

      if (sub) {
        const p = easeOutExpo(clamp(inv(shot.t0 + 0.55, shot.t0 + 1.15, t)));
        sub.style.opacity = p.toFixed(3);
        sub.style.transform = `translateY(${((1 - p) * 16).toFixed(1)}px)`;
      }
    },
  };
}
