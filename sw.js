// Keeps the app and its Quran and hadith files on the device, so it opens without internet.
const SHELL = 'shell-32d95a5089', BOOKS = 'books-5cb5b51cf7', shell = ["./", "app.css", "app.js", "local.js", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "fonts/figtree.woff2", "fonts/newsreader.woff2", "fonts/amiri-quran.woff2"], books = ["islam/days.json", "islam/list.json", "islam/meanings.json", "islam/stories.json", "islam/t/0.json", "islam/t/1.json", "islam/t/10.json", "islam/t/100.json", "islam/t/101.json", "islam/t/102.json", "islam/t/103.json", "islam/t/104.json", "islam/t/105.json", "islam/t/106.json", "islam/t/107.json", "islam/t/108.json", "islam/t/109.json", "islam/t/11.json", "islam/t/110.json", "islam/t/111.json", "islam/t/112.json", "islam/t/113.json", "islam/t/114.json", "islam/t/115.json", "islam/t/116.json", "islam/t/117.json", "islam/t/118.json", "islam/t/119.json", "islam/t/12.json", "islam/t/120.json", "islam/t/121.json", "islam/t/122.json", "islam/t/123.json", "islam/t/124.json", "islam/t/125.json", "islam/t/126.json", "islam/t/127.json", "islam/t/128.json", "islam/t/129.json", "islam/t/13.json", "islam/t/130.json", "islam/t/131.json", "islam/t/132.json", "islam/t/133.json", "islam/t/14.json", "islam/t/15.json", "islam/t/16.json", "islam/t/17.json", "islam/t/18.json", "islam/t/19.json", "islam/t/2.json", "islam/t/20.json", "islam/t/21.json", "islam/t/22.json", "islam/t/23.json", "islam/t/24.json", "islam/t/25.json", "islam/t/26.json", "islam/t/27.json", "islam/t/28.json", "islam/t/29.json", "islam/t/3.json", "islam/t/30.json", "islam/t/31.json", "islam/t/32.json", "islam/t/33.json", "islam/t/34.json", "islam/t/35.json", "islam/t/36.json", "islam/t/37.json", "islam/t/38.json", "islam/t/39.json", "islam/t/4.json", "islam/t/40.json", "islam/t/41.json", "islam/t/42.json", "islam/t/43.json", "islam/t/44.json", "islam/t/45.json", "islam/t/46.json", "islam/t/47.json", "islam/t/48.json", "islam/t/49.json", "islam/t/5.json", "islam/t/50.json", "islam/t/51.json", "islam/t/52.json", "islam/t/53.json", "islam/t/54.json", "islam/t/55.json", "islam/t/56.json", "islam/t/57.json", "islam/t/58.json", "islam/t/59.json", "islam/t/6.json", "islam/t/60.json", "islam/t/61.json", "islam/t/62.json", "islam/t/63.json", "islam/t/64.json", "islam/t/65.json", "islam/t/66.json", "islam/t/67.json", "islam/t/68.json", "islam/t/69.json", "islam/t/7.json", "islam/t/70.json", "islam/t/71.json", "islam/t/72.json", "islam/t/73.json", "islam/t/74.json", "islam/t/75.json", "islam/t/76.json", "islam/t/77.json", "islam/t/78.json", "islam/t/79.json", "islam/t/8.json", "islam/t/80.json", "islam/t/81.json", "islam/t/82.json", "islam/t/83.json", "islam/t/84.json", "islam/t/85.json", "islam/t/86.json", "islam/t/87.json", "islam/t/88.json", "islam/t/89.json", "islam/t/9.json", "islam/t/90.json", "islam/t/91.json", "islam/t/92.json", "islam/t/93.json", "islam/t/94.json", "islam/t/95.json", "islam/t/96.json", "islam/t/97.json", "islam/t/98.json", "islam/t/99.json", "islam/w/0.json", "islam/w/1.json", "islam/w/10.json", "islam/w/11.json", "islam/w/12.json", "islam/w/13.json", "islam/w/14.json", "islam/w/15.json", "islam/w/16.json", "islam/w/17.json", "islam/w/18.json", "islam/w/19.json", "islam/w/2.json", "islam/w/20.json", "islam/w/21.json", "islam/w/22.json", "islam/w/23.json", "islam/w/24.json", "islam/w/25.json", "islam/w/26.json", "islam/w/27.json", "islam/w/28.json", "islam/w/29.json", "islam/w/3.json", "islam/w/30.json", "islam/w/31.json", "islam/w/32.json", "islam/w/33.json", "islam/w/34.json", "islam/w/35.json", "islam/w/36.json", "islam/w/37.json", "islam/w/38.json", "islam/w/39.json", "islam/w/4.json", "islam/w/5.json", "islam/w/6.json", "islam/w/7.json", "islam/w/8.json", "islam/w/9.json"];
addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(shell.map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k != SHELL && k != BOOKS) await caches.delete(k);
  await clients.claim();
})()));
// the books come in quietly, a few at a time, after the app is open
let filling;
const fill = async () => {
  const c = await caches.open(BOOKS), have = new Set((await c.keys()).map(r => r.url)), left = books.map(b => new URL(b, registration.scope).href).filter(u => !have.has(u));
  const one = async () => { for (let u; u = left.shift();) await c.add(u).catch(() => {}); };
  await Promise.all([one(), one(), one()]);
};
addEventListener('message', e => { if (e.data == 'fill') e.waitUntil(filling ??= fill().finally(() => { filling = null; })); });
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method != 'GET' || u.origin != location.origin || !u.href.startsWith(registration.scope)) return;
  e.respondWith((async () => {
    const book = u.pathname.includes('/islam/'), c = await caches.open(book ? BOOKS : SHELL);
    const had = await c.match(e.request.mode == 'navigate' ? './' : e.request, { ignoreSearch: true });
    if (had) return had;
    const r = await fetch(e.request);
    if (r.ok && book) c.put(e.request, r.clone());
    return r;
  })());
});
