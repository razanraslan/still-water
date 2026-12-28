// Still water planner, on-device edition.
// Everything a person writes stays in this browser's own storage (IndexedDB). Nothing is sent anywhere.
// The planner's code asks for a "db" and a "lists" service; this file answers both from the device.
const store = (() => {
  const NAME = 'still-water', PARTS = ['docs', 'rows', 'pages', 'info'];
  let opening;
  const open = () => opening ??= new Promise((ok, no) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => PARTS.forEach(p => r.result.createObjectStore(p));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { opening = null; no(r.error); };
  });
  const run = async (part, mode, work) => {
    const base = await open();
    return new Promise((ok, no) => {
      const t = base.transaction(part, mode);
      let out;
      const r = work(Array.isArray(part) ? t : t.objectStore(part));
      if (r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => ok(out);
      t.onabort = t.onerror = () => no(t.error || Error('storage'));
    });
  };
  return {
    PARTS,
    get: (part, id) => run(part, 'readonly', s => s.get(id)),
    set: (part, id, v) => run(part, 'readwrite', s => s.put(v, id)),
    drop: (part, id) => run(part, 'readwrite', s => s.delete(id)),
    all: async part => {
      const base = await open();
      return new Promise((ok, no) => {
        const t = base.transaction(part, 'readonly'), s = t.objectStore(part), k = s.getAllKeys(), v = s.getAll();
        t.oncomplete = () => ok(k.result.map((id, i) => [id, v.result[i]]));
        t.onerror = () => no(t.error);
      });
    },
    // one transaction, so a copy is brought in completely or not at all
    replace: everything => run(PARTS, 'readwrite', t => {
      for (const p of PARTS) {
        const s = t.objectStore(p);
        s.clear();
        for (const [id, v] of everything[p] || []) s.put(v, id);
      }
    }),
  };
})();

const LINK = 'https://app.notion.com/p/';
const TITLES = { tasks: 'Task', exams: 'Name', goals: 'Goal', courses: 'Course', lectures: 'Lecture', projects: 'Project', skills: 'Skill', jobs: 'Program', papers: 'Document', wins2: 'Achievement', library: 'Title', pieces: 'Piece', looks: 'Look', shop: 'Piece', moves: 'Workout', journal: 'Name', dates: 'Occasion', meals: 'Meal', money: 'Item', brand: 'Post', people: 'Name', likes: 'Saved' };
const idOf = url => String(url || '').split('?')[0].replace(/-/g, '').slice(-32);
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ymdOf = v => !v ? '' : /^\d{4}-\d\d-\d\d$/.test(v) ? v : dayKey(new Date(v));

// ---- saved things: the same small interface as the planner's first home
const docs = {
  doc: path => ({
    get: async () => { const v = await store.get('docs', path); return { exists: v !== undefined, data: () => v }; },
    set: v => store.set('docs', path, JSON.parse(JSON.stringify(v))),
    delete: () => store.drop('docs', path),
  }),
  collection: name => {
    const c = {
      limit: () => c,
      get: async () => ({ docs: (await store.all('docs')).filter(([k]) => k.startsWith(name + '/')).map(([k, v]) => ({ id: k.slice(name.length + 1), data: () => v })) }),
    };
    return c;
  },
};

// ---- lists and pages
const files = {};
const fileOf = p => files[p] ??= fetch('islam/' + p + '.json').then(r => { if (!r.ok) throw Error('file ' + r.status); return r.json(); }).catch(e => { delete files[p]; throw e; });
const dayNumber = (start, n) => { const a = new Date(start + 'T12:00'), b = new Date(); b.setHours(12, 0, 0, 0); const i = Math.round((b - a) / 864e5) % n; return i < 0 ? i + n : i; };
const versesOf = async (surah, from, to) => {
  const m = await fileOf('list');
  let first = 0;
  for (let i = 0; i < surah - 1; i++) first += m.quran[i];
  const out = [];
  for (let v = from; v <= to; v++) { const n = first + v - 1; out.push((await fileOf('t/' + Math.floor(n / m.size)))[n % m.size]); }
  return out;
};
const BOOK = { bukhari: 'Sahih al-Bukhari', muslim: 'Sahih Muslim', abudawud: 'Sunan Abi Dawud', tirmidhi: 'Jami` at-Tirmidhi', nasai: 'Sunan an-Nasa’i', ibnmajah: 'Sunan Ibn Majah' };
const hadithOf = async key => {
  const m = await fileOf('list'), [book, no] = key.split(':');
  let n = m.quran.reduce((a, b) => a + b, 0);
  for (const b in m.ids) {
    const l = m.ids[b].split(' ').map(x => x.replace('!', ''));
    if (b != book) { n += l.length; continue; }
    const i = l.indexOf(no);
    if (i < 0) throw Error('no ' + key);
    const d = (await fileOf('t/' + Math.floor((n + i) / m.size)))[(n + i) % m.size];
    if (d.k != key) throw Error('wrong ' + key);
    return { d, t: d.t, name: `${BOOK[b]} ${no}`, grade: /bukhari|muslim/.test(b) ? 'accepted as sahih' : `graded ${d.g} by Al-Albani`, url: 'https://sunnah.com/' + key };
  }
};
const arabicNumber = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const pad32 = (letter, n) => letter.repeat(8) + String(n).padStart(24, '0');
const range = (a, b) => a == b ? a : `${a}-${b}`;

const daily = {
  async quran() {
    const q = await fileOf('days'), easy = (await fileOf('meanings').catch(() => ({ items: {} }))).items, i = dayNumber(q.start, q.days.length), [s, a, b] = q.days[i], v = await versesOf(s, a, b), id = pad32('a', i);
    const simple = easy[`${s}:${a}-${b}`] || easy[`${s}:${a}`] || {}, mark = (n, t) => a == b ? t : `${t} (${n})`, name = `${q.surahs[s - 1]} ${s}:${range(a, b)}`;
    return {
      id, row: { url: LINK + id, Passage: name, Translation: v.map((x, j) => mark(a + j, x.t)).join(' '), Arabic: v.map((x, j) => `${x.a} ۝${arabicNumber(a + j)}`).join(' '), Meaning: simple.meaning ? 'In simple words: ' + simple.meaning : '' },
      page: { title: name, src: 'quran', lock: true, props: {}, md: [...(simple.meaning ? [`**In simple words:** ${simple.meaning}`] : []), ...v.flatMap((x, j) => [`### Verse ${a + j}`, x.a, x.t, ...(x.m ? [`> **Meaning** ${x.m}`] : [])]), ...(simple.question ? [`**Something to think about:** ${simple.question}`] : []), `[Open it on Quran.com](https://quran.com/${s}/${range(a, b)})`, 'Translation: Rowwad Translation Center, QuranEnc.com, version 1.0.21. Meaning: Al-Mukhtasar, Tafsir Center for Quranic Studies.'].join('\n') },
    };
  },
  async story() {
    const l = await fileOf('stories'), i = dayNumber(l.start, l.items.length), x = l.items[i], id = pad32('b', i), [s, a, b] = x.verse;
    const names = (await fileOf('days')).surahs, v = await versesOf(s, a, b), h = x.hadith && await hadithOf(x.hadith), link = (t, u) => u ? `[${t}](${u})` : t;
    return {
      id, row: { url: LINK + id, Story: x.name, 'Based on': x.basedOn || '', Length: x.minutes ? `${x.minutes} minutes` : '', Video: x.video || '' },
      page: { title: x.name, src: 'stories', lock: true, props: {}, icon: '', md: [
        ...(x.video ? [link('Watch the story', x.video) + (x.by ? `, by ${x.by}` : '')] : []),
        `Based on ${link(x.basedOn, x.basedOnLink)}. ${x.howTrue || ''}`,
        `### A verse: ${names[s - 1]} ${s}:${range(a, b)}`, ...v.flatMap(y => [y.a, y.t]), link('Open it on Quran.com', `https://quran.com/${s}/${range(a, b)}`),
        ...(h ? ['### A hadith', h.t, link(`${h.name}, ${h.grade}`, h.url), ...(x.hadithShort ? [`**In short:** ${x.hadithShort}`] : [])] : []),
        ...(x.new ? ['### Something new to know', x.new, link('Where it comes from', x.newLink)] : []),
      ].join('\n') },
    };
  },
  async hadith() {
    const l = await fileOf('stories'), i = dayNumber(l.start, l.dailyHadith.length);
    return { id: 'h', row: (await hadithOf(l.dailyHadith[i])).d };
  },
};
const today1 = {};
const dailyOf = async kind => { const k = dayKey(new Date()); if (today1[kind]?.k != k) today1[kind] = { k, v: await daily[kind]() }; return today1[kind].v; };

let rowsReady;
const table = async name => {
  rowsReady ??= store.all('rows').then(l => new Map(l)).catch(e => { rowsReady = null; throw e; });
  return [...(await rowsReady)].filter(([, x]) => x.t == name).sort((a, b) => a[1].o - b[1].o).map(([, x]) => ({ ...x.r }));
};
const by = (k, down) => (a, b) => (a[k] ?? '') < (b[k] ?? '') ? (down ? 1 : -1) : (a[k] ?? '') > (b[k] ?? '') ? (down ? -1 : 1) : 0;
const ended = r => /^(Done|Dropped)$/.test(r.Status || '');
const VIEWS1 = {
  all: () => table('tasks'),
  today: async () => (await table('tasks')).filter(r => r['date:Do on:start'] && ymdOf(r['date:Do on:start']) <= dayKey(new Date()) && !ended(r)).sort(by('date:Do on:start')),
  done: async () => (await table('tasks')).filter(r => r.Status == 'Done').sort(by('date:Do on:start', true)),
  exams: async () => (await table('exams')).filter(r => r.Status != 'Done' && ymdOf(r['date:Date:start']) >= dayKey(new Date())).sort(by('date:Date:start')),
  quarter: async () => (await table('goals')).filter(r => r.Horizon == 'Quarter').sort(by('date:Target date:start')),
  year: async () => (await table('goals')).filter(r => r.Horizon == 'Year'),
  gym: async () => (await table('moves')).filter(r => r.Kind == 'Routine'),
  opps: async () => (await table('jobs')).filter(r => !/CLOSED|REJECTED/.test(r.Status || '')).sort((a, b) => (+b.Suitability || 0) - (+a.Suitability || 0)),
};
VIEWS1.hadith = async () => [(await dailyOf('hadith')).row];
for (const kind of ['quran', 'story']) VIEWS1[kind] = async () => { const d = await dailyOf(kind), s = await store.get('docs', 'read/' + d.id); return [{ ...d.row, Studied: s ? '__YES__' : '__NO__', Watched: s ? '__YES__' : '__NO__' }]; };

const put1 = async (id, x) => { (await rowsReady)?.set(id, x); await store.set('rows', id, x); };
const own = {
  everything: () => Promise.all([store.all('rows'), store.all('pages')]),
  rows: name => (VIEWS1[name] || (() => table(name)))(),
  async page(id) {
    for (const kind of ['quran', 'story']) { const d = await dailyOf(kind).catch(() => null); if (d?.id == id) return d.page; }
    const p = await store.get('pages', id), x = (await table('').then(() => rowsReady)).get(id);
    if (!p && !x) throw Object.assign(Error('missing'), { code: 'missing' });
    return { md: '', icon: '', list: false, cut: false, lock: false, ...p, title: x ? String(x.r[TITLES[x.t]] || p?.title || '') : p.title, src: x?.t || p?.src || '', props: x ? { ...p?.props, ...x.r } : p.props || {} };
  },
  async edit(id, props) {
    if (/^(a{8}|b{8})/.test(id)) return Object.values(props)[0] == '__YES__' ? store.set('docs', 'read/' + id, { at: Date.now() }) : store.drop('docs', 'read/' + id);
    await table('');
    const x = (await rowsReady).get(id);
    if (x) return put1(id, { ...x, r: { ...x.r, ...props } });
    const p = await store.get('pages', id);
    if (!p) throw Error('missing');
    return store.set('pages', id, { ...p, props: { ...p.props, ...props } });
  },
  async write(id, md) {
    const p = await store.get('pages', id) || { title: '', props: {}, icon: '' };
    await store.set('pages', id, { ...p, md });
  },
  async add(name, items) {
    await table('');
    const all = await rowsReady, out = [];
    let o = Math.max(0, ...[...all.values()].map(x => x.o)) + 1;
    for (const { properties, content } of items) {
      const id = newId();
      await put1(id, { t: name, o: o++, r: { ...properties, url: LINK + id, createdTime: new Date().toISOString() } });
      if (content) await store.set('pages', id, { title: '', props: {}, icon: '', md: content });
      out.push(id);
    }
    return out;
  },
  // returns a function that puts it back
  async remove(id) {
    await table('');
    const x = (await rowsReady).get(id), p = await store.get('pages', id);
    (await rowsReady).delete(id);
    await store.drop('rows', id); await store.drop('pages', id);
    return async () => { if (x) await put1(id, x); if (p) await store.set('pages', id, p); };
  },
};

// ---- copies: bring everything in from a file, and save everything to a file
const copies = {
  // the file made by the planner's first home, or by this app
  read(text) {
    const f = JSON.parse(text);
    if (f?.kind == 'still-water-copy' && f.v == 1) return { everything: f.data, at: f.at, me: f.me };
    if (f?.v != 1 || !f.rows || !f.pages || !f.db || !f.map) throw Error('not a copy');
    const { map } = f, rows = new Map, pages = [], idText = new RegExp('(?:collection://)?(' + Object.keys(map.src).map(k => '[0-9a-f]{8}-?[0-9a-f]{4}-?' + k.replaceAll('-', '-?')).join('|') + ')', 'g');
    let o = 0;
    const known = Object.entries(map.src).map(([k, v]) => [k.replaceAll('-', ''), v]);
    const nameOf = s => known.find(([k]) => String(s).replaceAll('-', '').endsWith(k))?.[1] || '';
    for (const [view, list] of Object.entries(f.rows)) {
      if (view == 'quran' || view == 'story') continue;
      const t = map.view[view] || view;
      for (const r of list) { const id = idOf(r.url); if (id) rows.set(id, rows.get(id) || { t, o: o++, r }); }
    }
    for (const [id, p] of Object.entries(f.pages)) {
      if ((p.list && !p.md) || /^(Claude test row|Test rows by Claude)/.test(p.title || '')) continue;
      const src = nameOf(p.src), md = String(p.md || '').replace(idText, m => 'list:' + (nameOf(m) || 'other'));
      pages.push([id, { title: p.title || '', props: p.props || {}, src, md, icon: p.icon || '', list: !!p.list, cut: !!p.cut, lock: !!p.lock }]);
      if (src && !rows.has(id) && TITLES[src]) rows.set(id, { t: src, o: o++, r: { ...p.props, [TITLES[src]]: p.props?.[TITLES[src]] ?? p.title, url: LINK + id } });
    }
    const info = [['pg', map.pg], ['pages', map.pages], ['guide', f.guide || {}], ['albo', map.albo || {}], ['from', { at: f.at }]];
    return { everything: { docs: Object.entries(f.db), rows: [...rows], pages, info }, at: f.at, me: map.me || {} };
  },
  async bring({ everything, me }) {
    await store.replace(everything);
    localStorage.setItem('me', JSON.stringify(me || {}));
    rowsReady = null;
  },
  async make() {
    const data = {};
    for (const p of store.PARTS) data[p] = await store.all(p);
    return JSON.stringify({ kind: 'still-water-copy', v: 1, at: Date.now(), me: JSON.parse(localStorage.getItem('me') || '{}'), data });
  },
};

// the planner's first home called these four tools by name; here they work on the device
const service = {
  async callTool(_, tool, a) {
    if (tool == 'add') return own.add(a.parent.data_source_id, a.pages);
    if (a.command == 'update_properties') return own.edit(a.page_id, a.properties);
    const p = await own.page(a.page_id);
    if (a.command == 'insert_content') return own.write(a.page_id, (p.md ? p.md + '\n' : '') + a.content);
    let md = p.md;
    for (const { old_str, new_str } of a.content_updates) { if (!md.includes(old_str)) throw Error('changed'); md = md.replace(old_str, () => new_str); }
    return own.write(a.page_id, md);
  },
};

const ME = (() => { try { return JSON.parse(localStorage.getItem('me')) || {}; } catch { return {}; } })();
const NAME = ME.name || '', BRAND = ME.brand || 'My shop';
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol != 'file:') {
  // a new version that arrives while the app is opening is shown right away, unless something is open or being written
  const had = navigator.serviceWorker.controller;
  const busyNow = () => document.querySelector('dialog[open]') || [...document.querySelectorAll('input, textarea')].some(e => e == document.activeElement || (e.type != 'file' && e.type != 'date' && e.value != e.defaultValue));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && performance.now() < 20000 && !busyNow()) location.reload(); }, { once: true });
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => setTimeout(() => r.active?.postMessage('fill'), 6000)).catch(e => console.warn('offline', e?.message));
}

// the planner itself starts once its pages and names are known
let INFO = {};
store.all('info').then(l => { INFO = Object.fromEntries(l); }).catch(e => console.warn('storage', e?.message)).finally(() => {
  const s = document.createElement('script');
  s.src = 'app.js';
  document.body.append(s);
});
