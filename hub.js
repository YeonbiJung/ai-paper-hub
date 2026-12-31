// AI 논문 허브: 학회 지도와 투고 안내
import { KO, t, h, ext, YEARS, month, md, ymd, span, num, count, tip, rangeChart, trendChart, sectionChart, yearStrip, PaperMap } from './charts.js';
const B = window.Bridge, $ = s => document.querySelector(s), main = $('#main');

/* ---------- 데이터: 원본 사이트에서 읽고 이 브라우저에 잠시 보관한다 ---------- */
const ORIGIN = 'https://kimtaeyeong1229.github.io/conference_2026/', KEEP = 12 * 36e5, memo = {};
async function fetchData(name, force) {
  const url = ORIGIN + 'data/' + name, box = await caches.open('hub-data').catch(() => null), old = await box?.match(url);
  const at = +(localStorage.getItem('hub.at.' + name) || 0);
  if (old && !force && Date.now() - at < KEEP) return old.json();
  try {
    const r = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw Error(`${name} ${r.status}`);
    const copy = r.clone(), data = await r.json();
    await box?.put(url, copy).then(() => localStorage.setItem('hub.at.' + name, Date.now())).catch(() => { });
    return data;
  } catch (e) { if (old) return old.json(); throw e; }
}
const load = name => memo[name] ||= fetchData(name).catch(e => { delete memo[name]; throw e; });
async function loadPapers() {   // 지도와 논문 목록은 순서가 같아야 한다. 한쪽만 새것이면 둘 다 다시 받는다
  const [m, p] = await Promise.all([load('map.json'), load('papers.json')]);
  if (m.n === p.length) return p;
  if (sessionStorage.getItem('hub.retry')) throw Error('mismatch');
  sessionStorage.setItem('hub.retry', 1);
  await Promise.all([fetchData('map.json', true), fetchData('papers.json', true)]); location.reload();
  return new Promise(() => { });
}

/* ---------- 이름표 ---------- */
const FIELD = { ML: ['Machine learning', '머신러닝'], CV: ['Computer vision', '컴퓨터비전'], NLP: ['NLP', '자연어처리'], SP: ['Speech', '음성'], RO: ['Robotics', '로봇'] };
const HUE = { ML: '#e76624', CV: '#3987e5', NLP: '#00a888', SP: '#f2f2f2', RO: '#f5c84b' };
const TOPHUE = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#9085e9'], REST = '#b9c0ce';
const pick = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, t(...v)]));
const F = pick(FIELD);
const M = pick({ pages: ['Total pages', '전체 쪽수'], body_pages: ['Main-text pages', '본문 쪽수'], words: ['Main-text words', '본문 단어'], sentences: ['Sentences', '본문 문장'], sections: ['Sections', '섹션'], figures: ['Figures', '그림'], tables: ['Tables', '표'], equations: ['Numbered equations', '번호 붙은 수식'], refs: ['References', '참고문헌'], abstract_words: ['Abstract words', '초록 단어'], app_pages: ['Appendix pages', '부록 쪽수'], app_sections: ['Appendix sections', '부록 섹션'], app_words: ['Appendix words', '부록 단어'], app_figures: ['Appendix figures', '부록 그림'], app_tables: ['Appendix tables', '부록 표'], app_equations: ['Appendix equations', '부록 수식'] });
const RULE = pick({ page_limit: ['Page limit', '분량'], template: ['Template', '양식과 부록'], author_limits: ['Submission limits', '투고 편수 제한'], reviewer_duty: ['Reviewing duty', '리뷰어 의무'], anonymity: ['Anonymity and preprints', '익명성과 사전 공개'], dual_submission: ['Dual submission', '중복 투고'], llm_policy: ['AI use', 'AI 사용'], required_sections: ['Required sections', '필수 항목'], dates: ['Dates', '일정'], process: ['Review and fees', '심사 절차와 비용'], presentation: ['Presentation', '발표와 등록'], desk_reject: ['Desk rejection', '심사 전 탈락'], new_in_2027: ['What changed', '달라진 점'] });
const today = () => new Date().toLocaleDateString('sv');
const daysTo = d => Math.round((Date.parse(d) - Date.parse(today())) / 864e5);
const topicName = x => KO ? x.ko : x.en;
const dist = (st, k) => { if (!k.startsWith('app_')) return st?.metrics?.[k] || null; const m = st?.app?.metrics?.[k]; return m && m.n >= 10 ? m : null; };
const freq = c => KO ? c.freq : ({ '매년': 'every year', '홀수 해': 'in odd years', '짝수 해': 'in even years' }[c.freq] || 'irregularly');
const pill = (on, go, ...kids) => h('button', { class: 'pill', 'aria-pressed': String(!!on), onclick: go }, ...kids);
const table = (heads, rows) => h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, heads.map(x => Array.isArray(x) ? h('th', { class: x[1] }, x[0]) : h('th', {}, x)))), h('tbody', {}, rows)));
const say = (text, ms = 6000) => { const e = $('#toast'); e.textContent = text; e.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => e.hidden = true, ms); };

/* ---------- 타임머신, 논문필기와 연결 ---------- */
const OFF = t('The notes app is not running. Start the hub with 시작.bat.', '논문필기가 꺼져 있습니다. 허브를 시작.bat으로 켜 주세요.');
const asPaper = (S, d, i, p) => ({ id: 'cf:' + p[1], d: S.cycles[S.order[d.v[i]]].editions.find(e => e.year === (i >= (d.base ?? d.n) ? d.year : 2026))?.start || '2026-01-01', t: p[0], a: [], ac: 0, v: `${S.order[d.v[i]]} ${i >= (d.base ?? d.n) ? d.year : 2026}`, u: 'https://' + p[1], l: B.LANE[S.topics[d.t[i]].id] || 'lm', ab: '' });
let known;   // 타임머신에 해설이 있는 논문
const guides = () => known ||= new Promise(ok => { const s = h('script', { src: 'papers.js', onload: () => ok(new Map((window.PAPERS || []).map(p => [B.norm(p.t), p.id]))), onerror: () => ok(new Map()) }); document.head.append(s); });
function paperActions(S, d, i, p) {
  const o = asPaper(S, d, i, p), box = h('div', { class: 'pills', style: 'margin-top:12px' });
  const listed = B.get('added', []).some(x => x.id === o.id), auto = B.pdfOf(p[1]);
  const goTl = id => h('a', { class: 'btn', href: 'timeline.html#' + encodeURIComponent(id) }, t('Open in timeline', '타임머신에서 보기'));
  const add = h('button', { class: 'btn', onclick: () => { try { B.addToTimeline(o); add.replaceWith(goTl(o.id)); say(t('Added to your reading list.', '타임머신의 "읽을 것"에 넣었습니다.')); } catch { say(t('Could not save in this browser.', '이 브라우저에 저장하지 못했습니다.')); } } }, t('Add to reading list', '읽을 것에 추가'));
  const note = h('button', { class: 'btn go', onclick: async () => { note.disabled = true; try { await B.openNote(o); say(auto ? t('Opening in the notes app.', '논문필기 창에서 PDF를 받아 엽니다.') : t('Drop the PDF into the notes window that just opened.', '이 학회는 PDF를 자동으로 받을 수 없습니다. 원문 쪽에서 받은 PDF를 논문필기 창에 끌어다 놓으세요.'), 9000); } catch { say(OFF); } note.disabled = false; } }, t('Annotate PDF', 'PDF 필기'));
  box.append(...(B.local ? [note] : []), listed ? goTl(o.id) : add, h('a', { class: 'btn', href: o.u, target: '_blank', rel: 'noopener' }, t('Original page', '원문 쪽')));
  if (!listed) guides().then(G => { const id = G.get(B.norm(p[0])); if (id && add.isConnected) add.replaceWith(goTl(id)); });
  return box;
}
async function openNotes() { if (await B.docs()) window.open(B.NOTES + '/', '_blank', 'noopener'); else say(OFF); }

/* ---------- 화면 틀 ---------- */
const PAGES = [['papers', t('Paper map', '논문 지도')], ['venues', t('Venues', '학회별')], ['format', t('Formats', '포맷 비교')], ['calendar', t('Calendar', '일정')], ['rules', t('Rules', '투고 규칙')]];
function frame(page) {
  const lang = l => { localStorage.setItem('hub.lang', l); location.reload(); };
  $('#nav').replaceChildren(h('a', { class: 'brand', href: '#/' }, t('AI Paper Hub', 'AI 논문 허브')), ...PAGES.map(([k, n]) => h('a', { href: '#/' + k, 'aria-current': k === page ? 'page' : null }, n)),
    h('a', { class: 'tool', href: 'timeline.html' }, t('Timeline', '타임머신')), h('a', { class: 'tool', href: 'pipeline.html' }, t('Robot anatomy', '로봇 해부도')), B.local ? h('button', { class: 'tool', onclick: openNotes }, t('PDF notes', '논문필기')) : '',
    h('div', { class: 'lang', role: 'group', 'aria-label': 'Language / 언어' }, h('button', { 'aria-pressed': String(KO), onclick: () => KO || lang('ko') }, '한국어'), h('button', { 'aria-pressed': String(!KO), onclick: () => KO && lang('en') }, 'EN')));
  document.body.classList.toggle('home', !page);
}
$('#nav').setAttribute('aria-label', t('Main menu', '주 메뉴'));
$('#foot').append(h('p', {}, t('Numbers come from reading public PDFs automatically, so single papers can be off. Check the official call before you submit.', '통계는 공개 PDF를 자동으로 읽은 값이라 논문 한 편 단위로는 오차가 있습니다. 투고 전에는 학회의 공식 안내를 꼭 확인하세요.')),
  h('p', {}, t('Conference data: ', '학회 자료: '), ext(ORIGIN, 'kimtaeyeong1229/conference_2026'), ' · ', h('a', { href: '#/about' }, t('Method and sources', '자료 출처와 한계'))));

let S, turn = 0, cleanup = [];
const VIEWS = { '': home, papers, venues, format, calendar, rules, about };
async function route() {
  const my = ++turn; cleanup.splice(0).forEach(f => f()); tip();
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?'), [page, arg] = path.split('/'), view = VIEWS[page] || home;
  frame(VIEWS[page] ? page : '');
  if (!S) main.replaceChildren(h('div', { class: 'wrap' }, h('p', { class: 'mute', style: 'padding:120px 0' }, t('Loading conference data…', '학회 자료를 불러오는 중입니다.'))));
  try {
    S ||= await load('site.json'); if (my !== turn) return;
    const name = PAGES.find(p => p[0] === page)?.[1]; document.title = (name ? name + ' | ' : '') + t('AI Paper Hub', 'AI 논문 허브');
    scrollTo(0, 0); await view({ arg: decodeURIComponent(arg || ''), q: new URLSearchParams(query), live: () => my === turn });
  } catch (e) {
    console.error(e); if (my !== turn) return;
    main.replaceChildren(h('div', { class: 'wrap' }, h('h1', {}, t('Could not load the data', '자료를 불러오지 못했습니다')), h('p', { class: 'lede' }, B.local ? t('Check your internet connection and try again. The timeline and notes work offline.', '인터넷 연결을 확인하고 다시 시도하세요. 타임머신과 논문필기는 인터넷 없이도 열립니다.') : t('Check your internet connection and try again.', '인터넷 연결을 확인하고 다시 시도하세요.')), h('button', { class: 'btn go', onclick: route }, t('Try again', '다시 시도'))));
  }
}
const page = (title, lede, ...kids) => main.replaceChildren(h('div', { class: 'wrap' }, h('h1', {}, title), lede && h('p', { class: 'lede' }, lede), ...kids));
const legend = () => h('ul', { class: 'legend' }, Object.keys(F).map(k => h('li', {}, h('i', { style: 'background:' + HUE[k] }), F[k])));
const fieldHue = d => i => HUE[S.cycles[S.order[d.v[i]]].field];
const fieldPills = (f, go) => h('div', { class: 'pills' }, pill(!f, () => go(''), t('All fields', '모든 분야')), Object.keys(F).map(k => pill(f === k, () => go(k), F[k])));
const inField = f => S.order.filter(v => !f || S.cycles[v].field === f);
const venueLink = v => h('a', { href: '#/venues/' + v }, v);
const median = a => a.sort((x, y) => x - y)[a.length >> 1];
function labelsFor(d, want = () => true) {
  const g = new Map(); for (let i = 0; i < d.n; i++) if (want(i)) { if (!g.has(d.t[i])) g.set(d.t[i], [[], []]); const c = g.get(d.t[i]); c[0].push(d.x[i]); c[1].push(d.y[i]); }
  return [...g].filter(([k]) => S.topics[k].id !== 'etc').map(([k, [x, y]]) => ({ k, n: x.length, t: topicName(S.topics[k]), x: median(x), y: median(y) })).sort((a, b) => b.n - a.n);
}

/* ---------- 첫 화면 ---------- */
async function home({ live }) {
  const canvas = h('canvas', { 'aria-hidden': 'true' }), now = h('div', { class: 'now' }), mine = h('div', {}), total = S.order.reduce((a, v) => a + (S.stats[v]?.[2026]?.used || 0), 0);
  const due = S.order.flatMap(v => S.cycles[v].editions.filter(e => e.submit >= today()).map(e => ({ v, e }))).sort((a, b) => a.e.submit < b.e.submit ? -1 : 1);
  const wordRows = ['NeurIPS', 'ICML', 'ICLR', 'CVPR', 'ECCV', 'ACL', 'EMNLP', 'INTERSPEECH', 'RSS'].map(v => ({ name: v, m: dist(S.stats[v]?.[2026], 'words'), why: '–' }));
  main.replaceChildren(
    h('section', { class: 'hero' }, canvas, h('div', { class: 'in' }, h('h1', {}, B.local ? t('Find, submit, read and annotate AI papers', 'AI 논문, 찾고 내고 읽고 필기하기') : t('Find, submit and read AI papers', 'AI 논문, 찾고 내고 읽기')),
      h('p', {}, t(`See ${total.toLocaleString()} papers from 2026 on one map, check when and how to submit to 19 conferences, then ${B.local ? 'read with the timeline and your own notes' : 'follow the field on a timeline'}.`, `2026년 논문 ${total.toLocaleString()}편을 지도 한 장에서 보고, 학회 19곳의 투고 시기와 형식을 확인하고, ${B.local ? '고른 논문은 바로 필기하며 읽습니다' : '타임머신에서 흐름을 따라 읽습니다'}.`)),
      h('div', { class: 'pills' }, h('a', { class: 'btn go', href: '#/papers' }, t('Open the paper map', '논문 지도 열기')), h('a', { class: 'btn', href: 'timeline.html#today' }, t('New papers today', '오늘 나온 논문')), h('a', { class: 'btn', href: 'timeline.html' }, t('AI paper timeline', '타임머신 열기')), B.local && h('button', { class: 'btn', onclick: openNotes }, t('PDF notes', '논문필기 열기')))), legend(), now),
    h('div', { class: 'wrap' }, mine,
      h('h2', {}, t('Next deadlines', '다가오는 투고 마감')), h('div', { class: 'grid' }, due.slice(0, 8).map(({ v, e }) => { const n = daysTo(e.submit); return h('div', { class: 'card due' }, venueLink(`${v}`), h('b', {}, ymd(e.submit)), h('div', { class: 'd' }, n ? t(`${n} days left`, `${n}일 남음`) : t('Due today', '오늘 마감')), e.abstract && e.abstract < e.submit ? h('p', {}, `${t('Abstract due', '초록 마감')} ${md(e.abstract)}${e.abstract < today() ? t(' (closed)', ' (지남)') : ''}`) : null, h('p', {}, `${v} ${e.year}: ${span(e.start, e.end)}, ${e.place}`)); })),
      h('h2', {}, t('What a paper looks like', '학회마다 논문은 얼마나 긴가')), h('p', { class: 'lede' }, t('Main-text words in 2026. ', '2026년 본문 단어 수입니다. '), h('a', { href: '#/format' }, t('Compare all formats', '다른 항목도 비교하기'))), h('div', { class: 'card' }, h('div', { class: 'scroll' }, rangeChart(wordRows, M.words))),
      h('h2', {}, t('Each venue’s year', '학회의 한 해')), h('p', { class: 'lede' }, t('Five years laid over one calendar. ', '다섯 해의 기록을 달력 하나에 겹쳤습니다. '), h('a', { href: '#/calendar' }, t('Open the calendar', '전체 일정 보기'))), h('div', { class: 'card' }, yearStrip(['NeurIPS', 'ICML', 'ICLR', 'CVPR', 'ACL', 'INTERSPEECH', 'RSS'].map(v => ({ name: v, editions: S.cycles[v].editions.filter(e => e.year <= 2026) })))),
      h('h2', {}, t('Read further', '고른 논문 읽기')), h('div', { class: 'two' },
        h('div', { class: 'card' }, h('h3', {}, t('AI paper timeline', 'AI 논문 타임머신')), h('p', {}, t('830 papers and release news in order of time, with short Korean guides, reading paths and open problems. Award winners, journal papers and popular papers have their own rows.', '논문 830편과 출시 소식을 시간순으로 봅니다. 한국어 해설, 읽는 순서, 아직 풀리지 않은 빈틈 표가 있고, 우수논문상과 학술지 논문, 요즘 인기 논문도 따로 모았습니다.')), h('a', { class: 'btn', href: 'timeline.html' }, t('Open the timeline', '타임머신 열기'))),
        h('div', { class: 'card' }, h('h3', {}, t('Robot anatomy', '로봇 해부도')), h('p', {}, t('A tiny robot model that runs in your browser, in 8 stages from photo to action. Break any stage and watch it fail, then open 11 research questions with experiment plans (in Korean).', '사진이 동작이 되기까지 8단계가 브라우저에서 실제로 계산됩니다. 일부러 망가뜨려 보고, 실험 계획까지 있는 연구거리 11개를 골라 보세요.')), h('a', { class: 'btn', href: 'pipeline.html' }, t('Open the anatomy', '해부도 열기'))),
        B.local && h('div', { class: 'card' }, h('h3', {}, t('PDF notes', '논문필기')), h('p', {}, t('Write and highlight on PDFs, translate passages into Korean and make a one-page summary. AI features need Claude Code.', 'PDF에 펜과 형광펜으로 필기하고, 문장을 한글로 해석하고, 한 장으로 정리합니다. 해석과 정리에는 Claude Code가 필요합니다.')), h('button', { class: 'btn', onclick: openNotes }, t('Open PDF notes', '논문필기 열기')))),
      h('h2', {}, t('Go to a venue', '학회 바로 가기')), Object.keys(F).map(k => h('div', { class: 'mrow', style: 'margin-bottom:12px;grid-template-columns:110px minmax(0,1fr)' }, h('span', { class: 'mute' }, F[k]), h('div', { class: 'pills' }, inField(k).map(v => h('a', { class: 'pill', href: '#/venues/' + v }, v, h('small', {}, S.stats[v]?.[2026]?.used.toLocaleString() || t('not in 2026', '2026년 없음')))))))));
  myPapers(mine, live);
  const d = await load('map.json'); if (!live()) return;
  const map = new PaperMap(canvas, d, fieldHue(d), { quiet: true, ox: innerWidth > 940 ? .7 : .5 }), L = labelsFor(d).slice(0, 14); map.k = 1.25; map.boost = 1.7; cleanup.push(() => map.destroy());
  let at = 0; const show = () => {
    const l = L[at++ % L.length], by = new Map(); map.on = new Uint8Array(d.n); for (let i = 0; i < d.n; i++) if (d.t[i] === l.k) { map.on[i] = 1; by.set(d.v[i], (by.get(d.v[i]) || 0) + 1); } map.draw();
    now.replaceChildren(h('span', {}, t('Topic in view', '지금 켜진 주제')), h('b', {}, l.t), h('span', {}, [count(l.n), ...[...by].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([v, n]) => `${S.order[v]} ${n.toLocaleString()}`)].join(' · ')));
  };
  show(); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) { const id = setInterval(() => document.hidden || show(), 4500); cleanup.push(() => clearInterval(id)); }
}
async function myPapers(box, live) {   // 타임머신과 논문필기에서 읽고 있는 논문
  const my = B.get('my', {}), added = new Map(B.get('added', []).map(p => [p.id, p])), [docs] = await Promise.all([B.docs(), guides()]); if (!live()) return;
  const P = new Map([...(window.PAPERS || []).map(p => [p.id, p]), ...added]), rows = Object.entries(my).filter(([id, m]) => (m.s === 1 || m.s === 2) && P.has(id)).sort((a, b) => b[1].s - a[1].s || !!b[1].star - !!a[1].star).slice(0, 5);
  const recent = (docs || []).filter(d => d.meta).sort((a, b) => (b.meta.opened || b.meta.added || 0) - (a.meta.opened || a.meta.added || 0)).slice(0, 5);
  if (!rows.length && !recent.length) return;
  box.replaceChildren(h('h2', {}, t('My papers', '내 논문')), h('div', { class: 'two' },
    h('div', { class: 'card' }, h('h3', {}, t('Reading list', '읽을 것과 읽는 중')), rows.length ? h('ul', { class: 'list' }, rows.map(([id, m]) => h('li', {}, h('a', { href: 'timeline.html#' + encodeURIComponent(id) }, h('b', {}, P.get(id).k || P.get(id).t), h('small', {}, m.s === 2 ? t('Reading', '읽는 중') : t('To read', '읽을 것')))))) : h('p', {}, t('Nothing yet. Add papers from the map.', '아직 없습니다. 논문 지도에서 추가해 보세요.'))),
    B.local && h('div', { class: 'card' }, h('h3', {}, t('In PDF notes', '논문필기 서재')), recent.length ? h('ul', { class: 'list' }, recent.map(d => h('li', {}, h('a', { href: `${B.NOTES}/?doc=${encodeURIComponent(d.id)}`, target: '_blank', rel: 'noopener' }, h('b', {}, d.meta.title || d.meta.name || d.id))))) : h('p', {}, docs ? t('No PDFs yet.', '아직 넣은 PDF가 없습니다.') : OFF))));
}

/* ---------- 논문 지도 ---------- */
async function papers({ q, live }) {
  const canvas = h('canvas', { 'aria-label': t('Paper map. The list beside it has the same papers.', '논문 지도. 옆 목록에서도 같은 논문을 고를 수 있습니다.') }), info = h('div', {}), list = h('ul', { class: 'list' }), n = h('span', { class: 'mute', role: 'status' });
  const word = h('input', { type: 'search', placeholder: t('Search titles', '제목 검색 (영어)'), 'aria-label': t('Search titles', '제목 검색'), style: 'flex:1 1 220px' }), venue = h('select', { 'aria-label': t('Venue', '학회') }), topic = h('select', { 'aria-label': t('Topic', '주제') });
  const more = h('button', { class: 'btn', style: 'margin-top:14px', hidden: '', onclick: () => grow() }, t('Show more', '더 보기'));
  page(t('2026 paper map', '2026년 논문 지도'), t('Papers with similar wording sit close together. Drag to move, scroll to zoom, click a dot to open it.', '비슷한 말을 쓰는 논문끼리 가까이 있습니다. 끌어서 움직이고, 휠로 확대하고, 점을 눌러 논문을 여세요.'),
    h('div', { class: 'bar' }, word, venue, topic, h('button', { class: 'btn', onclick: () => { word.value = venue.value = topic.value = ''; info.replaceChildren(); map?.reset(); apply(); } }, t('Reset', '초기화')), n),
    h('div', { class: 'explore' }, h('div', { class: 'mapw' }, canvas, h('div', { class: 'zoom' }, h('button', { 'aria-label': t('Zoom in', '확대'), onclick: () => map?.zoom(1.6) }, '+'), h('button', { 'aria-label': t('Zoom out', '축소'), onclick: () => map?.zoom(1 / 1.6) }, '−')), legend()), h('div', {}, info, list, more)));
  let map, P, low, hits = [], shown = 0;
  const d = await load('map.json'); if (!live()) return;
  const tally = (a, size) => { const c = Array(size).fill(0); a.forEach(x => c[x]++); return c; }, nv = tally(d.v, S.order.length), nt = tally(d.t, S.topics.length);
  venue.append(h('option', { value: '' }, t('All venues', '모든 학회')), ...Object.keys(F).map(k => h('optgroup', { label: F[k] }, h('option', { value: 'f:' + k }, t(`All ${F[k]}`, `${F[k]} 전체`)), S.order.map((v, i) => S.cycles[v].field === k && nv[i] ? h('option', { value: v }, `${v} (${nv[i].toLocaleString()})`) : null))));
  topic.append(h('option', { value: '' }, t('All topics', '모든 주제')), ...S.topics.map((x, i) => nt[i] ? h('option', { value: x.id }, `${topicName(x)} (${nt[i].toLocaleString()})`) : null).filter(Boolean));
  venue.value = q.get('v') || ''; topic.value = q.get('t') || ''; word.value = q.get('q') || ''; if (venue.selectedIndex < 0) venue.value = ''; if (topic.selectedIndex < 0) topic.value = '';
  const sub = i => `${S.order[d.v[i]]} · ${topicName(S.topics[d.t[i]])}`;
  map = new PaperMap(canvas, d, fieldHue(d), { onPick: i => open(i), onHover: (e, i) => i < 0 || !P ? tip() : tip(e, P[i][0], sub(i)) }); map.labels = labelsFor(d); cleanup.push(() => map.destroy());
  function grow() { list.append(...hits.slice(shown, shown + 40).map(i => h('li', {}, h('button', { onclick: () => open(i, true) }, h('b', {}, P[i][0]), h('small', {}, sub(i)))))); shown += 40; more.hidden = shown >= hits.length; }
  function apply() {
    const v = venue.value, tp = topic.value, w = word.value.trim().toLowerCase().split(/\s+/).filter(Boolean), on = new Uint8Array(d.n); hits = [];
    for (let i = 0; i < d.n; i++) { const name = S.order[d.v[i]]; if (v && (v.startsWith('f:') ? S.cycles[name].field !== v.slice(2) : name !== v)) continue; if (tp && S.topics[d.t[i]].id !== tp) continue; if (w.length && (!low || !w.every(x => low[i].includes(x)))) continue; on[i] = 1; hits.push(i); }
    map.on = v || tp || w.length ? on : null; map.draw(); n.textContent = w.length && !low ? '' : count(hits.length);
    const u = new URLSearchParams(); if (v) u.set('v', v); if (tp) u.set('t', tp); if (w.length) u.set('q', word.value.trim()); history.replaceState(null, '', '#/papers' + (u.size ? '?' + u : ''));
    if (!P) return; list.replaceChildren(); shown = 0; grow(); if (!hits.length) list.append(h('li', { class: 'mute', style: 'padding:14px 2px' }, t('No papers match. Use fewer words or reset.', '맞는 논문이 없습니다. 검색어를 줄이거나 초기화해 보세요.')));
  }
  function open(i, center) {
    if (!P) return; if (center) map.focus(i); else { map.sel = i; map.draw(); } const p = P[i];
    info.replaceChildren(h('div', { class: 'card', style: 'margin-bottom:14px' }, h('div', { class: 'mute' }, sub(i)), h('h3', {}, p[0]), h('dl', {}, [...S.metrics, ...S.app_metrics].map((k, j) => [k, p[j + 2]]).filter(([k, x]) => x != null && k !== 'abstract_words').map(([k, x]) => h('div', {}, h('dt', {}, M[k]), h('dd', {}, num(x))))), paperActions(S, d, i, p), h('p', { class: 'mute', style: 'margin:12px 0 0' }, h('a', { href: '#/venues/' + S.order[d.v[i]] }, t(`${S.order[d.v[i]]} statistics`, `${S.order[d.v[i]]} 통계 보기`)))));
    info.scrollIntoView({ block: 'nearest' });
  }
  venue.onchange = topic.onchange = apply; let wait; word.oninput = () => { clearTimeout(wait); wait = setTimeout(() => live() && apply(), 160); };
  apply(); list.append(h('li', { class: 'mute', style: 'padding:14px 2px' }, t('Loading papers…', '논문 목록을 불러오는 중입니다.')));
  const got = await loadPapers(); if (!live()) return; P = got; low = P.map(p => p[0].toLowerCase()); apply();
}

/* ---------- 학회별 ---------- */
const ruleItems = a => h('ul', { class: 'rules' }, a.map(r => h('li', {}, KO ? r.text : r.text_en || r.text, ' ', r.url && +r.edition !== 2027 ? h('span', { class: 'tag' }, /^\d+$/.test(r.edition) ? t(`${r.edition} rule`, `${r.edition}년 기준`) : KO ? String(r.edition) : String(r.edition).replace('공통', 'common')) : null, ' ', r.url ? ext(r.url, t('Source', '출처')) : null)));
async function venues({ arg, live }) {
  const v = S.order.includes(arg) ? arg : S.order[0], c = S.cycles[v], st = S.stats[v] || {}, ys = YEARS.filter(y => st[y]), last = ys.at(-1), L = st[last], next = c.editions.find(e => e.year === 2027), past = c.editions.filter(e => e.year <= 2026), r = S.rules[v];
  document.title = `${v} | ${t('AI Paper Hub', 'AI 논문 허브')}`;
  const byYear = (draw, first = last) => { const bar = h('div', { class: 'pills', style: 'margin:0 0 14px' }), out = h('div', {}); const go = y => { bar.replaceChildren(...ys.map(q => pill(q === y, () => go(q), String(q)))); out.replaceChildren(...[draw(y)].flat().filter(Boolean)); }; go(first); return h('div', {}, bar, out); };
  const src = s => s.source === 'arXiv' ? t(' (arXiv versions)', ' (arXiv 공개본 기준)') : '', tile = (k, m) => h('div', { class: 'card' }, h('span', {}, M[k]), h('b', {}, num(m?.median)), h('span', { class: 'mute' }, m ? t(`Middle half ${num(m.p25)}–${num(m.p75)}`, `절반이 ${num(m.p25)}~${num(m.p75)}`) : ''));
  const months = a => { const m = a.map(s => +s.slice(5, 7)), k = [...new Set(m)].sort((x, y) => m.filter(z => z === y).length - m.filter(z => z === x).length).slice(0, 2).sort((x, y) => x - y); return k.map(month).join(t(' or ', '·')); };
  const mapBox = h('div', { class: 'explore short' }), sec = id => { const x = S.sectypes.find(s => s[0] === id); return x ? x[KO ? 1 : 2] : id; };
  page(v, t(`${c.full}. Held ${freq(c)}. Papers are usually due in ${months(past.map(e => e.submit))} and the conference meets in ${months(past.map(e => e.start))}.`, `${c.full}. 개최 주기는 ${c.freq}입니다. 최근에는 주로 ${months(past.map(e => e.submit))}에 원고를 받고 ${months(past.map(e => e.start))}에 열렸습니다.`),
    Object.keys(F).map(k => h('div', { class: 'pills', style: 'margin-bottom:7px' }, h('span', { class: 'mute', style: 'width:84px' }, F[k]), inField(k).map(x => h('a', { class: 'pill', href: '#/venues/' + x, 'aria-current': x === v ? 'page' : null }, x)))),
    next && h('p', { class: 'note' }, t(`Next: ${span(next.start, next.end)}, ${next.start.slice(0, 4)}, ${next.place}. Papers due ${ymd(next.submit)}${next.submit < today() ? ' (closed)' : ''}.`, `다음 회차: ${next.start.slice(0, 4)}년 ${span(next.start, next.end)}, ${next.place}. 투고 마감 ${ymd(next.submit)}${next.submit < today() ? ' (지남)' : ''}.`)),
    h('h2', {}, t(`${v} ${last} on the paper map`, `논문 지도에서 본 ${v} ${last}`)), st[2026] ? h('p', {}, h('a', { href: '#/papers?v=' + v }, t('Search these papers', '이 논문들 검색하기'))) : h('p', { class: 'note' }, t(`Not held in 2026. This shows ${last}, placed beside the 2026 papers with the most similar wording.`, `2026년에는 열리지 않아 ${last}년 논문을 보여 줍니다. 말이 가장 비슷한 2026년 논문 곁에 놓았습니다.`)), mapBox,
    h('h2', {}, t('Dates', '투고와 개최')), h('div', { class: 'card' }, yearStrip([{ name: v, editions: past }])),
    table([t('Edition', '회차'), [t('Abstract due', '초록 마감'), 'l'], [t('Paper due', '논문 마감'), 'l'], [t('Conference', '개최'), 'l'], [t('Place', '장소'), 'l'], t('Submitted', '투고'), t('Accepted', '채택'), t('Rate', '채택률')], c.editions.map(e => h('tr', {}, h('td', {}, ext(e.link, e.year)), h('td', { class: 'l' }, e.abstract || '–'), h('td', { class: 'l' }, e.submit), h('td', { class: 'l' }, span(e.start, e.end)), h('td', { class: 'w' }, e.place), h('td', {}, num(e.submitted)), h('td', {}, num(e.accepted)), h('td', {}, e.rate == null ? '–' : (e.rate * 100).toFixed(1) + '%')))),
    r && [h('h2', {}, r.edition === 2027 ? t('2027 submission rules', '2027년 투고 규칙') : t(`Submission rules (${r.edition})`, `투고 규칙 (${r.edition}년 기준)`)), h('p', { class: 'mute' }, t(`${r.status_en}. Checked ${r.checked}. Confirm at the source before you submit.`, `${r.status}. ${r.checked}에 확인한 내용이니 투고 전에 출처를 다시 보세요.`)), h('div', { class: 'card' }, h('h3', {}, t('Read first', '먼저 볼 것')), h('ul', { class: 'rules' }, (KO ? r.summary : r.summary_en).map(x => h('li', {}, x)))), Object.keys(RULE).filter(k => r.fields[k]?.length).map(k => h('details', { open: ['page_limit', 'author_limits'].includes(k) ? '' : null }, h('summary', {}, RULE[k]), ruleItems(r.fields[k])))],
    h('h2', {}, t(`A typical ${last} paper`, `${last}년 논문 한 편의 모습`)), h('p', { class: 'mute' }, t(`Medians of ${count(L.used)}`, `${count(L.used)}의 중앙값`) + src(L)), h('div', { class: 'tiles' }, ['body_pages', 'words', 'sentences', 'sections', 'figures', 'tables', 'refs'].map(k => tile(k, L.metrics[k]))),
    h('h2', {}, t('Appendix', '부록')), byYear(y => { const a = st[y].app, apart = S.supp[v]?.includes(y) && st[y].source !== 'arXiv'; return [apart && h('p', { class: 'note' }, t('Supplements are published as separate files, so this counts only appendices left inside the paper.', '부록을 별도 파일로 공개하는 해라, 논문 안에 남아 있는 부록만 셌습니다.')), h('p', {}, t(`${Math.round(a.share * 100)}% of papers (${num(a.n)} of ${num(st[y].used)}) have an appendix in the PDF.`, `${num(st[y].used)}편 중 ${num(a.n)}편(${Math.round(a.share * 100)}%)이 PDF 안에 부록을 붙였습니다.`) + src(st[y])), a.n >= 10 ? h('div', { class: 'tiles' }, S.app_metrics.map(k => tile(k, a.metrics[k]))) : h('p', { class: 'mute' }, t('Too few to summarise.', '수가 적어 통계를 내지 않았습니다.'))]; }),
    h('h2', {}, t('Section structure', '섹션 구성')), byYear(y => { const s = st[y].secs; if (!s) return h('p', { class: 'mute' }, t('No data.', '자료가 없습니다.')); return [h('p', {}, t(`${s.count_mean} sections on average, about ${num(s.per_section)} words each.`, `섹션은 평균 ${s.count_mean}개, 하나에 평균 ${num(s.per_section)}단어입니다.`)), h('div', { class: 'card' }, h('div', { class: 'scroll' }, sectionChart([...s.types], sec)), h('p', { class: 'mute', style: 'margin:10px 0 0' }, t('In paper order. Pale bars are sections found in under half of papers.', '논문에 나오는 순서입니다. 옅은 막대는 절반이 안 되는 논문에만 있는 섹션입니다.'))), h('h3', { style: 'margin:22px 0 4px' }, t('Common orders', '자주 쓰는 순서')), h('ol', { class: 'rules' }, s.orders.map(([o, p]) => h('li', {}, o.map(sec).join(' → '), ' ', h('span', { class: 'tag' }, Math.round(p * 100) + '%'))))]; }),
    h('h2', {}, t('Change over the years', '해마다 어떻게 달라졌나')), h('p', { class: 'mute' }, t('Dots are medians, bars the middle half.', '점은 중앙값, 막대는 가운데 절반입니다.')), h('div', { class: 'grid' }, S.metrics.map(k => h('div', { class: 'card' }, h('h3', { style: 'font-size:16px;margin-bottom:6px' }, M[k]), trendChart(YEARS.map(y => ({ year: y, m: dist(st[y], k) })), M[k])))),
    h('details', {}, h('summary', {}, t('Show as table', '표로 보기')), table([t('Median', '중앙값'), ...ys.map(String)], [...S.metrics, ...S.app_metrics].map(k => h('tr', {}, h('td', {}, M[k]), ys.map(y => h('td', {}, num(dist(st[y], k)?.median))))))),
    h('h2', {}, t('Format by topic', '주제별 포맷')), byYear(y => { const K = ['body_pages', 'words', 'sentences', 'sections', 'figures', 'tables', 'refs']; return [table([t('Topic', '주제'), t('Papers', '논문'), ...K.map(k => M[k]), M.app_pages], S.topics.filter(x => st[y].topics[x.id]).map(x => { const m = st[y].topics[x.id]; return h('tr', { class: m.n < 10 ? 'low' : null }, h('td', {}, y === 2026 ? h('a', { href: `#/papers?v=${v}&t=${x.id}` }, topicName(x)) : topicName(x)), h('td', {}, num(m.n)), K.map(k => h('td', {}, num(m[k]))), h('td', {}, m.an >= 5 ? num(m.app_pages) : '–')); })), h('p', { class: 'mute' }, t('Medians. Topics with under 10 papers are dimmed.', '중앙값입니다. 10편이 안 되는 주제는 흐리게 표시했습니다.'))]; }));
  await venueMap(v, st[2026] ? 0 : 1, mapBox, live);
}
async function venueMap(v, old, box, live) {
  box.replaceChildren(h('p', { class: 'mute' }, t('Loading the map…', '지도를 불러오는 중입니다.')));
  const [m, X] = await Promise.all([load('map.json'), old ? load(`latest_${v}.json`) : null]); if (!live()) return;
  const vi = S.order.indexOf(v), d = X ? { n: m.n + X.p.length, base: m.n, year: X.year, x: [...m.x, ...X.x], y: [...m.y, ...X.y], t: [...m.t, ...X.t], v: [...m.v, ...X.p.map(() => vi)] } : m;
  const mine = i => d.v[i] === vi, L = labelsFor(d, mine), hue = new Map(L.slice(0, 6).map((l, i) => [l.k, TOPHUE[i]])), total = d.v.filter(x => x === vi).length;
  const canvas = h('canvas', { 'aria-label': t('Paper map of this venue', '이 학회의 논문 지도') }), info = h('div', {}), chips = h('div', { class: 'pills' });
  const at = async i => X && i >= m.n ? X.p[i - m.n] : (await loadPapers())[i]; let names = null, sel = null; if (!X) loadPapers().then(p => names = p).catch(() => { });
  const title = i => X && i >= m.n ? X.p[i - m.n][0] : names?.[i]?.[0];
  const map = new PaperMap(canvas, d, i => hue.get(d.t[i]) || REST, { wheel: false, onHover: (e, i) => i < 0 || !title(i) ? tip() : tip(e, title(i), topicName(S.topics[d.t[i]])), onPick: async i => { map.sel = i; map.draw(); const p = await at(i); if (!live()) return; info.replaceChildren(h('div', { class: 'card', style: 'margin-bottom:14px' }, h('div', { class: 'mute' }, topicName(S.topics[d.t[i]])), h('h3', {}, p[0]), paperActions(S, d, i, p))); } });
  cleanup.push(() => map.destroy()); map.boost = total > 3000 ? 1.6 : total > 800 ? 2 : 2.6; map.labels = L.slice(0, 8);
  const draw = () => { map.on = Uint8Array.from({ length: d.n }, (_, i) => mine(i) && (sel === null || d.t[i] === sel)); map.draw(); chips.replaceChildren(...L.map(l => pill(sel === l.k, () => { sel = sel === l.k ? null : l.k; draw(); }, h('i', { style: 'background:' + (hue.get(l.k) || REST) }), l.t, h('small', {}, l.n.toLocaleString())))); };
  box.replaceChildren(h('div', { class: 'mapw' }, canvas, h('div', { class: 'zoom' }, h('button', { 'aria-label': t('Zoom in', '확대'), onclick: () => map.zoom(1.6) }, '+'), h('button', { 'aria-label': t('Zoom out', '축소'), onclick: () => map.zoom(1 / 1.6) }, '−'))), h('div', {}, info, h('p', { style: 'margin:0 0 4px;font-size:25px;font-weight:700' }, count(total)), h('p', { class: 'mute', style: 'margin:0 0 10px' }, t('The six largest topics have their own color. Choose a topic to light up only its papers. Ctrl + wheel zooms.', '많은 주제 여섯 개만 색을 나눴습니다. 주제를 누르면 그 논문만 켜집니다. Ctrl+휠로 확대합니다.')), chips));
  draw();
}

/* ---------- 포맷 비교 ---------- */
function format() {
  let y = 2026, k = 'words', f = ''; const box = h('div', {});
  page(t('Paper formats compared', '학회별 논문 포맷 비교'), t('Dots are medians, bars the middle half, lines the 10–90% range. 2022–2025 are samples of about 300 papers per venue; 2026 uses every paper that could be downloaded.', '점은 중앙값, 막대는 가운데 절반, 선은 10~90% 범위입니다. 2022~2025년은 학회마다 약 300편을 뽑았고 2026년은 받을 수 있는 논문 전체입니다.'), box);
  const draw = () => {
    const app = k.startsWith('app_'), vs = inField(f), apart = (v, q) => app && S.supp[v]?.includes(q) && S.stats[v]?.[q]?.source !== 'arXiv', D = (v, q) => apart(v, q) ? null : dist(S.stats[v]?.[q], k), n = m => (app ? m?.an : m?.n) || 0;
    const why = v => !S.cycles[v].editions.some(e => e.year === y) ? t('Not held this year', '열리지 않은 해') : apart(v, y) ? t('Supplement published separately', '부록을 따로 공개') : t('Not enough papers', '자료 부족'), has = vs.filter(v => S.stats[v]?.[y] && !apart(v, y));
    box.replaceChildren(h('div', { class: 'bar' }, h('div', { class: 'pills' }, YEARS.map(q => pill(q === y, () => { y = q; draw(); }, String(q)))), fieldPills(f, x => { f = x; draw(); })),
      h('div', { class: 'mrow' }, [[t('Main text', '본문'), S.metrics], [t('Appendix', '부록'), S.app_metrics]].flatMap(([a, K]) => [h('span', { class: 'mute' }, a), h('div', { class: 'pills' }, K.map(x => pill(x === k, () => { k = x; draw(); }, M[x])))])),
      h('div', { class: 'card' }, h('h3', { style: 'margin-bottom:12px' }, `${M[k]}, ${y}`), h('div', { class: 'scroll' }, rangeChart(vs.map(v => ({ name: v, m: D(v, y), why: why(v) })), M[k]))),
      h('h2', {}, t('Medians by year', '연도별 중앙값')), h('p', { class: 'mute' }, M[k] + (app ? t('. Only papers with an appendix.', '. 부록이 있는 논문만 계산했습니다.') : '')), table([t('Venue', '학회'), ...YEARS.map(String)], vs.map(v => h('tr', {}, h('td', {}, venueLink(v)), YEARS.map(q => h('td', {}, S.stats[v]?.[q] && apart(v, q) ? t('separate', '따로') : num(D(v, q)?.median)))))),
      h('h2', {}, t('Length by section', '섹션별 분량')), h('p', { class: 'mute' }, t(`Mean words in ${y}. Sections in under 10% of papers are blank.`, `${y}년 평균 단어 수입니다. 10%가 안 되는 논문에만 있는 섹션은 비웠습니다.`)), table([t('Venue', '학회'), t('Sections', '섹션 수'), ...S.sectypes.map(x => x[KO ? 1 : 2])], vs.filter(v => S.stats[v]?.[y]?.secs).map(v => { const s = S.stats[v][y].secs; return h('tr', {}, h('td', {}, venueLink(v)), h('td', {}, s.count_mean.toFixed(1)), S.sectypes.map(([id]) => { const x = s.types.find(z => z.id === id); return h('td', {}, x?.share >= .1 ? num(x.mean) : ''); })); })),
      h('h2', {}, t('Differences by topic', '주제에 따른 차이')), h('p', { class: 'mute' }, t(`${M[k]}, median in ${y}. Cells need 10 or more papers.`, `${y}년 ${M[k]} 중앙값입니다. 10편 이상인 칸만 채웠습니다.`)), table([t('Topic', '주제'), ...has], S.topics.filter(x => has.some(v => n(S.stats[v][y].topics[x.id]) >= 10)).map(x => h('tr', {}, h('td', {}, topicName(x)), has.map(v => { const m = S.stats[v][y].topics[x.id]; return h('td', {}, n(m) >= 10 ? num(m[k]) : ''); })))));
  };
  draw();
}

/* ---------- 일정 ---------- */
function calendar() {
  let f = ''; const box = h('div', {});
  page(t('Submission and conference calendar', '투고와 개최 일정'), t('2022 to 2026 laid over one year. Dots close together mean the venue takes papers at the same time every year.', '2022~2026년 기록을 한 해 위에 겹쳤습니다. 점이 모여 있으면 해마다 비슷한 때에 원고를 받는 학회입니다.'), box);
  const draw = () => {
    const vs = inField(f), past = v => S.cycles[v].editions.filter(e => e.year <= 2026), lead = v => { const a = past(v).map(e => (Date.parse(e.start) - Date.parse(e.submit)) / 864e5 / 30.4); return a.length ? median(a).toFixed(1) + t(' months', '개월') : '–'; };
    box.replaceChildren(h('div', { class: 'bar' }, fieldPills(f, x => { f = x; draw(); })), h('div', { class: 'card' }, yearStrip(vs.map(v => ({ name: v, editions: past(v) })))),
      h('p', { class: 'note' }, t('ACL venues take papers through ACL Rolling Review (ARR). The deadline here is the last ARR date each edition accepts. For RSS 2027 it is the Stage 1 extended abstract.', 'ACL 계열은 ARR에 먼저 투고해 심사를 받은 뒤 학회에 냅니다. 여기의 마감은 그 회차가 받는 마지막 ARR 투고일입니다. RSS 2027은 1단계 확장 초록 마감입니다.')),
      h('h2', {}, t('2027 editions', '2027년 회차')), table([t('Venue', '학회'), ...[t('Abstract due', '초록 마감'), t('Paper due', '논문 마감'), t('Decision', '결과 발표'), t('Conference', '개최'), t('Place', '장소')].map(x => [x, 'l'])], vs.map(v => [v, S.cycles[v].editions.find(e => e.year === 2027)]).filter(x => x[1]).sort((a, b) => a[1].submit < b[1].submit ? -1 : 1).map(([v, e]) => h('tr', { class: e.submit < today() ? 'low' : null }, h('td', {}, ext(e.link, v)), h('td', { class: 'l' }, e.abstract || '–'), h('td', { class: 'l' }, e.submit), h('td', { class: 'l' }, e.decision || '–'), h('td', { class: 'l' }, span(e.start, e.end)), h('td', { class: 'w' }, e.place)))), h('p', { class: 'mute' }, t('Dimmed rows are past the paper deadline.', '흐린 줄은 투고 마감이 지난 학회입니다.')),
      h('h2', {}, t('Cycle by venue', '학회별 주기')), table([t('Venue', '학회'), [t('Held', '개최 주기'), 'l'], ...YEARS.map(y => [String(y), 'l']), t('Due to held', '투고~개최')], vs.map(v => h('tr', {}, h('td', {}, venueLink(v)), h('td', { class: 'l' }, freq(S.cycles[v])), YEARS.map(y => { const e = S.cycles[v].editions.find(z => z.year === y); return h('td', { class: 'l' }, e ? `’${e.submit.slice(2, 4)} ${md(e.submit)} → ${md(e.start)}` : '–'); }), h('td', {}, lead(v))))));
  };
  draw();
}

/* ---------- 투고 규칙 ---------- */
function rules({ arg }) {
  let k = RULE[arg] ? arg : 'author_limits', f = ''; const box = h('div', {});
  page(t('Submission rules compared', '투고 규칙 비교'), t('Based on 2027 announcements. Where nothing is out yet, the latest earlier rule is shown with its year.', '2027년 공식 안내를 기준으로 합니다. 아직 공지되지 않은 항목은 가장 최근 규칙을 연도와 함께 적었습니다.'), box);
  const draw = () => box.replaceChildren(h('div', { class: 'pills', style: 'margin-bottom:12px' }, Object.keys(RULE).map(x => pill(x === k, () => { k = x; history.replaceState(null, '', '#/rules/' + k); draw(); }, RULE[x]))), h('div', { class: 'bar' }, fieldPills(f, x => { f = x; draw(); })),
    ...inField(f).filter(v => S.rules[v]).map(v => { const r = S.rules[v], a = r.fields[k] || []; return h('div', { class: 'rrow' }, h('div', {}, h('h3', {}, venueLink(v)), h('div', { class: 'mute' }, KO ? r.status : r.status_en)), a.length ? ruleItems(a) : h('p', { class: 'mute' }, t('Not found in the official pages.', '공식 안내에서 찾지 못했습니다.'))); }));
  draw();
}

/* ---------- 출처와 한계 ---------- */
function about() {
  page(t('Sources and limits', '자료 출처와 한계'), null, h('div', { class: 'prose' },
    h('h2', {}, t('Conference data', '학회 자료')), h('p', {}, t('Paper lists, statistics, dates and rule summaries are read live from ', '논문 목록, 통계, 일정, 규칙 요약은 '), ext(ORIGIN, 'AI Conferences 2026 (kimtaeyeong1229)'), t(' and kept in this browser for 12 hours. They are not copied into this folder. How they were collected is explained in ', '에서 그때그때 읽어 이 브라우저에 12시간 보관합니다. 이 폴더에는 복사해 두지 않았습니다. 모은 방법은 '), ext(ORIGIN + 'about.html', t('the original method page', '원본의 "만든 방법"')), t('.', '에 있습니다.')),
    h('p', {}, t('Dates come from ', '일정과 채택률의 원본은 '), ext('https://github.com/ccfddl/ccf-deadlines', 'ccf-deadlines'), t('. ', '입니다. '), t(`The data was built on ${S.built}.`, `자료를 만든 날은 ${S.built}입니다.`)),
    h('h2', {}, t('Reading the numbers', '숫자를 볼 때')), h('p', {}, t('Statistics are measured automatically from PDFs. Where official PDFs were not available, arXiv versions were used, so those venues may not be represented evenly. Map positions reflect similar wording; the axes have no meaning.', '통계는 PDF를 자동으로 읽어 쟀습니다. 공식 PDF를 받을 수 없는 학회는 arXiv 공개본을 써서 전체를 고르게 대표하지 않을 수 있습니다. 지도에서 가까운 논문은 비슷한 말을 쓴다는 뜻이고, 축에는 의미가 없습니다.')),
    h('h2', {}, B.local ? t('Timeline and notes', '타임머신과 논문필기') : t('Timeline', '타임머신')), h('p', {}, !B.local ? t('The timeline guides were written by Claude, some from abstracts only; check numbers in the original paper. Your reading status and memos stay in your own browser and are not sent anywhere. Paper search sends your query to OpenAlex, new papers and posts are read from Hugging Face, Bluesky and GitHub, and videos load from YouTube.', '타임머신의 해설은 Claude가 썼고 요약만 보고 쓴 것도 있으니, 숫자를 인용하기 전에 원문을 확인하세요. 읽음 표시와 메모는 보는 사람의 브라우저에만 저장되고 어디로도 보내지 않습니다. 새 논문 찾기의 검색어는 OpenAlex로 보내지고, 새 논문과 소개 글은 허깅페이스, 블루스카이, GitHub에서, 영상은 유튜브에서 불러옵니다.') : t('The timeline guides were written by Claude; check numbers in the original paper. Your reading status and memos stay in this browser, and PDFs and annotations stay in the notes folder on this PC. Using translation or summaries sends that paper’s content to your own Claude account.', '타임머신의 해설은 Claude가 썼으니 숫자를 인용하기 전에 원문을 확인하세요. 읽음 표시와 메모는 이 브라우저에, PDF와 필기는 이 컴퓨터의 notes 폴더에 저장됩니다. 해석이나 정리를 쓰면 그 논문 내용이 본인의 Claude 계정으로 보내집니다.')),
    B.local && h('h2', {}, t('Automatic PDFs', 'PDF 자동 받기')), B.local && h('p', {}, t('Works for arXiv, ACL venues, ICLR, ICML, COLT, MICCAI, INTERSPEECH and RSS. For the others, download the PDF from the original page and drop it into the notes window.', 'arXiv, ACL 계열, ICLR, ICML, COLT, MICCAI, INTERSPEECH, RSS 논문은 "PDF 필기"를 누르면 바로 받아 엽니다. 나머지는 원문 쪽에서 PDF를 받아 논문필기 창에 끌어다 놓으세요.'))));
}
addEventListener('hashchange', route); addEventListener('scroll', () => tip(), { passive: true });
route();
