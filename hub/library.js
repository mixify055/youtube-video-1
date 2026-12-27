const indexEl = document.getElementById('index');
const frame = document.getElementById('frame');
const emptyEl = document.getElementById('empty');
const playerEl = document.getElementById('player');
const loadingEl = document.getElementById('loading');
const metaEl = document.getElementById('meta');
const metaTitle = document.getElementById('meta-title');
const metaSub = document.getElementById('meta-sub');
const metaInfo = document.getElementById('meta-info');
const metaOpen = document.getElementById('meta-open');
const countsEl = document.getElementById('counts');
const filterInput = document.getElementById('filter');

const rows = new Map();
let stopPlaying = null;
let activeId = null;

const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'text') node.textContent = value;
    else if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  for (const kid of kids) if (kid != null) node.append(kid);
  return node;
};

/* ------------------------------------------------------------- index list */

function buildIndex(groups) {
  indexEl.replaceChildren();

  for (const group of groups) {
    const section = el('section', { class: 'group', 'data-group': group.id });
    section.append(
      el('div', { class: 'group-head' },
        el('h2', { text: group.label }),
        el('span', { text: String(group.items.length).padStart(2, '0') }),
      ),
      el('p', { class: 'group-note', text: group.note }),
    );

    for (const item of group.items) {
      const row = el('button', {
        class: 'row',
        type: 'button',
        'data-id': item.id,
        'aria-pressed': 'false',
        onclick: () => select(item.id),
      },
        el('span', { class: 'row-body' },
          el('span', { class: 'row-title', text: item.title }),
          el('span', { class: 'row-sub', text: item.sub }),
        ),
        item.meta ? el('span', { class: 'row-meta', text: item.meta }) : null,
      );
      section.append(row);
      rows.set(item.id, { row, item });
    }

    indexEl.append(section);
  }

  indexEl.append(el('p', { class: 'none', id: 'none', hidden: true, text: 'Nothing matches that filter.' }));
}

function applyFilter() {
  const query = filterInput.value.trim().toLowerCase();
  let shown = 0;

  for (const { row, item } of rows.values()) {
    const hit = !query || `${item.title} ${item.sub}`.toLowerCase().includes(query);
    row.hidden = !hit;
    if (hit) shown++;
  }

  for (const section of indexEl.querySelectorAll('.group')) {
    const visible = [...section.querySelectorAll('.row')].filter((row) => !row.hidden).length;
    section.hidden = visible === 0;
    section.querySelector('.group-head span').textContent = String(visible).padStart(2, '0');
  }

  document.getElementById('none').hidden = shown > 0;
}

function moveFocus(step) {
  const visible = [...indexEl.querySelectorAll('.row')].filter((row) => !row.hidden);
  if (!visible.length) return;
  const at = visible.indexOf(document.activeElement);
  const next = visible[Math.max(0, Math.min(visible.length - 1, at + step))];
  if (next) next.focus();
}

/* ---------------------------------------------------------------- players */

function mountFrame(item) {
  loadingEl.hidden = false;
  const iframe = el('iframe', {
    src: item.src,
    title: item.title,
    allow: 'autoplay; fullscreen',
    allowfullscreen: true,
  });
  iframe.addEventListener('load', () => { loadingEl.hidden = true; });
  playerEl.replaceChildren(iframe);

  return () => {
    iframe.src = 'about:blank';
    playerEl.replaceChildren();
    loadingEl.hidden = true;
  };
}

function mountAudio(item) {
  loadingEl.hidden = true;
  const audio = el('audio', { controls: true, preload: 'metadata', src: item.src });
  playerEl.replaceChildren(
    el('div', { class: 'audio-card' },
      el('span', { class: 'kicker', text: 'Playing from disk' }),
      audio,
      el('span', { class: 'path', text: item.sub }),
    ),
  );
  audio.play().catch(() => {});

  return () => {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    playerEl.replaceChildren();
  };
}

function mountVideo(item) {
  loadingEl.hidden = true;
  const video = el('video', {
    controls: true,
    playsinline: true,
    preload: 'metadata',
    src: item.src,
    'aria-label': item.title,
  });
  playerEl.replaceChildren(video);
  video.play().catch(() => {});

  return () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    playerEl.replaceChildren();
  };
}

/* --------------------------------------------------------------- selecting */

function select(id) {
  const entry = rows.get(id);
  if (!entry) return;

  if (stopPlaying) {
    stopPlaying();
    stopPlaying = null;
  }

  const { item } = entry;
  activeId = id;
  for (const [rowId, other] of rows) {
    other.row.setAttribute('aria-pressed', String(rowId === activeId));
  }

  emptyEl.hidden = true;
  metaEl.hidden = false;
  frame.classList.toggle('is-media', item.kind !== 'audio');
  playerEl.hidden = false;

  stopPlaying = item.kind === 'iframe'
    ? mountFrame(item)
    : item.kind === 'audio'
      ? mountAudio(item)
      : mountVideo(item);

  metaTitle.textContent = item.title;
  metaSub.textContent = item.sub;
  metaInfo.textContent = item.kind === 'iframe' ? `plays live · ${item.meta}` : item.meta;
  metaOpen.href = item.src;
  metaOpen.textContent = item.kind === 'iframe' ? 'Open on its own page' : 'Open the file';

  history.replaceState(null, '', `#${encodeURIComponent(id)}`);

  if (window.matchMedia('(max-width: 979px)').matches) {
    frame.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/* -------------------------------------------------------------------- boot */

async function readLibrary() {
  const problems = [];

  for (const source of ['/api/library', '/library.json']) {
    try {
      const response = await fetch(source, { cache: 'no-store' });
      if (!response.ok) {
        problems.push(`${source} (${response.status})`);
        continue;
      }
      const data = await response.json();
      if (Array.isArray(data?.groups)) return data;
      problems.push(`${source} (unexpected list)`);
    } catch (error) {
      problems.push(`${source} (${error.message})`);
    }
  }

  throw new Error(`Could not read the library list: ${problems.join(', ')}`);
}

async function start() {
  try {
    const { groups } = await readLibrary();

    buildIndex(groups);
    countsEl.textContent = groups
      .map((group) => `${group.items.length} ${group.label.toLowerCase()}`)
      .join(' · ');

    const wanted = decodeURIComponent(location.hash.slice(1));
    if (wanted && rows.has(wanted)) select(wanted);
  } catch (error) {
    document.getElementById('empty-kicker').textContent = 'Offline';
    document.getElementById('empty-title').textContent = 'The library could not be listed.';
    document.getElementById('empty-copy').textContent = String(error.message || error);
    return;
  }

  filterInput.addEventListener('input', applyFilter);

  window.addEventListener('hashchange', () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && id !== activeId && rows.has(id)) select(id);
  });

  indexEl.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); moveFocus(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); moveFocus(-1); }
    else if (event.key === 'Escape') { filterInput.value = ''; applyFilter(); }
  });
}

start();
