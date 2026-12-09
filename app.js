'use strict';

/* =========================================================
   ルーティン帳
   ずっと続く習慣を、漏れなく適切なタイミングでこなすためのアプリ。
   データはこの端末のブラウザ内（localStorage）にだけ保存する。
   ========================================================= */

const STORAGE_KEY = 'routine-app-v1';
const DAY_BOUNDARY_HOUR = 4; // この時刻までは前日として扱う（飲み会で遅くなった日のため）
const APP_VERSION = '0.3.0';

/** カテゴリに選べる色（遅れのオレンジと紛れない色にしている） */
const CAT_COLORS = ['#d9569b', '#d9a21b', '#1f9eaa', '#8a5cf0', '#3b74e8', '#2fa66a', '#9a7350', '#8a8a8a'];
const DEFAULT_COLORS = { beauty: '#d9569b', meal: '#d9a21b', house: '#1f9eaa', people: '#8a5cf0' };

/** 最初から入っているカテゴリ。名前・文言・色はあとから自由に変えられる */
function defaultCategories() {
  return [
    { id: 'beauty', name: '美容・健康', kind: 'routine', doneLabel: '完了', color: DEFAULT_COLORS.beauty },
    { id: 'meal', name: '食事', kind: 'meal', doneLabel: '', color: DEFAULT_COLORS.meal },
    { id: 'house', name: '家事', kind: 'routine', doneLabel: '完了', color: DEFAULT_COLORS.house },
    { id: 'people', name: '友人・家族', kind: 'routine', doneLabel: '完了', color: DEFAULT_COLORS.people },
  ];
}
/** 「近日」の定義（アプリ全体で1つ） */
const SOON_OPTIONS = [
  { key: 'd3', mode: 'days', days: 3, label: '3日以内' },
  { key: 'd7', mode: 'days', days: 7, label: '7日以内' },
  { key: 'd14', mode: 'days', days: 14, label: '14日以内' },
  { key: 'week', mode: 'thisWeek', label: '今週中' },
  { key: 'next', mode: 'nextWeek', label: '来週末まで' },
];
const defaultSettings = () => ({ soon: 'd7' });
const KIND_TYPES = { routine: ['interval', 'fixed'], meal: ['rotation', 'daily'] };
const PLACEHOLDERS = { beauty: '例：美容院、眉サロン、歯科検診', meal: '例：朝食、夕食、サプリ（朝）', house: '例：トイレ掃除、靴磨き', people: '例：Aさん、実家' };
const TYPE_LABELS = { interval: '間隔', fixed: '曜日・日付', rotation: 'ローテーション', daily: '毎日（サプリ等）' };
const SLOTS = [{ id: 'morning', name: '朝' }, { id: 'noon', name: '昼' }, { id: 'night', name: '夜' }];
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
const WEEKDAYS_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 月曜始まりで表示
const SKIP_REASONS = { event: '飲み・イベント', other: 'その他' };
const UNIT_LABELS = { day: '日', week: '週間', month: 'か月' };
const DONE_LABEL_PRESETS = ['完了', '会った', '行った', 'やった'];

const ICONS = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><path d="M4 10.5L12 4l8 6.5V20h-5.5v-6h-5v6H4z"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><rect x="3.5" y="5" width="17" height="15.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><rect x="13" y="5" width="4" height="4"/><rect x="7" y="10" width="4" height="4"/><rect x="15" y="15" width="4" height="4"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
};

/* ===== 日付ユーティリティ（日付は 'YYYY-MM-DD' の文字列で扱う） ===== */
const pad = n => String(n).padStart(2, '0');
const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function today() { const n = new Date(); n.setHours(n.getHours() - DAY_BOUNDARY_HOUR); return fmt(n); }
function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); }
function addMonths(s, n) {
  const d = parse(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return fmt(d);
}
function diffDays(a, b) { // b − a（日数）
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}
const weekdayOf = s => parse(s).getDay();
function lastDayOfMonth(s) { const d = parse(s); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }
function dateLabel(s) {
  const d = parse(s);
  const base = `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]})`;
  return d.getFullYear() !== parse(today()).getFullYear() ? `${d.getFullYear()}/${base}` : base;
}
function longDate(s) { const d = parse(s); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAYS[d.getDay()]}）`; }
function stampDate(s) { const d = parse(s); return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${WEEKDAYS_EN[d.getDay()]}`; }
function relLabel(days) {
  if (days < 0) return `${-days}日遅れ`;
  if (days === 0) return '今日';
  if (days === 1) return '明日';
  return `あと${days}日`;
}

/* ===== 汎用 ===== */
const $ = sel => document.querySelector(sel);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const slotName = id => (SLOTS.find(s => s.id === id) || SLOTS[0]).name;
const slotIndex = id => SLOTS.findIndex(s => s.id === id);
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
const count2 = n => pad(n);

/* ===== 保存 ===== */
function defaultState() { return { version: 3, categories: defaultCategories(), items: [], records: [], settings: defaultSettings(), meta: { createdAt: today(), lastBackup: null } }; }
function normalizeState(s) {
  if (!s || !Array.isArray(s.items) || !Array.isArray(s.records)) return null;
  if (!Array.isArray(s.categories) || !s.categories.length) s.categories = defaultCategories(); // v1 からの引き継ぎ
  s.categories.forEach(c => { if (!c.color && DEFAULT_COLORS[c.id]) c.color = DEFAULT_COLORS[c.id]; });
  s.categories.forEach((c, i) => { // 色のないカテゴリには、まだ使われていない色を割り当てる
    if (c.color) return;
    const used = new Set(s.categories.map(x => x.color).filter(Boolean));
    c.color = CAT_COLORS.find(col => !used.has(col)) || CAT_COLORS[i % CAT_COLORS.length];
  });
  s.settings = { ...defaultSettings(), ...(s.settings || {}) };
  if (!SOON_OPTIONS.some(o => o.key === s.settings.soon)) s.settings.soon = 'd7';
  s.meta = s.meta || { createdAt: today(), lastBackup: null };
  s.version = 3;
  return s;
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) { const s = normalizeState(JSON.parse(raw)); if (s) return s; }
  } catch (e) { /* 読めなければ空で始める */ }
  return defaultState();
}
let state = loadState();
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (e) { toast('保存に失敗しました。空き容量を確認してください'); }
}

/* ===== カテゴリ ===== */
const cats = () => state.categories;
const catOf = id => state.categories.find(c => c.id === id) || state.categories[0];
const catIndex = id => state.categories.findIndex(c => c.id === id);
const typesOf = c => KIND_TYPES[c.kind] || KIND_TYPES.routine;
const isMeetCat = c => c.doneLabel === '会った';
const itemCountOf = catId => state.items.filter(i => i.categoryId === catId).length;
const colorOf = catId => catOf(catId).color || '#8a8a8a';
/** カテゴリ色の小さな四角 */
const csq = color => `<i class="csq" style="background:${esc(color)}"></i>`;
function nextUnusedColor() {
  const used = new Set(cats().map(c => c.color));
  return CAT_COLORS.find(c => !used.has(c)) || CAT_COLORS[cats().length % CAT_COLORS.length];
}

/* ===== 近日の定義（アプリ全体で1つ） ===== */
const soonOption = () => SOON_OPTIONS.find(o => o.key === state.settings.soon) || SOON_OPTIONS[1];
/** 近日に含める最後の日 */
function soonLimit(t) {
  const o = soonOption();
  if (o.mode === 'days') return addDays(t, o.days);
  const toSunday = (7 - weekdayOf(t)) % 7; // 週は月曜始まり・日曜終わり
  return addDays(t, toSunday + (o.mode === 'nextWeek' ? 7 : 0));
}
function soonNote(t) {
  const o = soonOption();
  if (o.mode === 'days') return `近日＝${o.label}の予定（設定で変更できます）`;
  return `近日＝${o.label}（${dateLabel(soonLimit(t))}まで）の予定（設定で変更できます）`;
}

/* ===== 参照系 ===== */
const itemById = id => state.items.find(i => i.id === id);
const activeItems = () => state.items.filter(i => !i.archived);
const isFood = item => item.type === 'rotation' || item.type === 'daily';
const byCat = (a, b) => catIndex((a.item || a).categoryId) - catIndex((b.item || b).categoryId);
const bySlot = (a, b) => slotIndex(a.slot) - slotIndex(b.slot);

function doneDates(item) {
  return [...new Set(state.records.filter(r => r.itemId === item.id && r.status === 'done').map(r => r.date))].sort();
}
function lastDone(item) { const d = doneDates(item); return d.length ? d[d.length - 1] : null; }

function addInterval(date, iv) {
  const n = Math.max(1, Number(iv.n) || 1);
  if (iv.unit === 'day') return addDays(date, n);
  if (iv.unit === 'week') return addDays(date, n * 7);
  return addMonths(date, n);
}
function matchesFixed(date, fx) {
  if (fx.freq === 'daily') return true;
  if (fx.freq === 'weekly') return fx.weekdays.includes(weekdayOf(date));
  const d = parse(date).getDate();
  if (fx.monthDay === 'end') return d === lastDayOfMonth(date);
  return d === Number(fx.monthDay);
}
function nextFixed(date, fx, inclusive) {
  let d = inclusive ? date : addDays(date, 1);
  for (let i = 0; i < 800; i++) { if (matchesFixed(d, fx)) return d; d = addDays(d, 1); }
  return d;
}
function prevFixed(date, fx) {
  let d = addDays(date, -1);
  for (let i = 0; i < 800; i++) { if (matchesFixed(d, fx)) return d; d = addDays(d, -1); }
  return d;
}

/** 次回の予定日。未完了は常に1件だけ（遅れても積み重ならない） */
function nextDue(item) {
  const ld = lastDone(item);
  let due;
  if (item.type === 'interval') {
    if (ld) due = addInterval(ld, item.interval);
    else if (item.baseDate) due = addInterval(item.baseDate, item.interval);
    else due = item.startDate; // 前回がわからない → 登録日が期限
  } else {
    due = ld ? nextFixed(ld, item.fixed, false) : nextFixed(item.startDate, item.fixed, true);
  }
  if (item.resumeDate && due < item.resumeDate) {
    due = item.type === 'fixed' ? nextFixed(item.resumeDate, item.fixed, true) : item.resumeDate;
  }
  return due;
}
function manualStatus(item, t) {
  const due = nextDue(item);
  const days = diffDays(t, due);
  const bucket = days < 0 ? 'overdue' : days === 0 ? 'today' : due <= soonLimit(t) ? 'soon' : 'later';
  return { due, days, bucket };
}
function avgIntervalDays(item) {
  const d = doneDates(item);
  if (d.length < 2) return null;
  return diffDays(d[0], d[d.length - 1]) / (d.length - 1);
}
function scheduleLabel(item) {
  if (item.type === 'interval') return `${item.interval.n}${UNIT_LABELS[item.interval.unit]}ごと`;
  if (item.type === 'fixed') {
    const f = item.fixed;
    if (f.freq === 'daily') return '毎日';
    if (f.freq === 'weekly') return '毎週 ' + WEEK_ORDER.filter(w => f.weekdays.includes(w)).map(w => WEEKDAYS[w]).join('・');
    return '毎月 ' + (f.monthDay === 'end' ? '月末' : `${f.monthDay}日`);
  }
  if (item.type === 'rotation') return `${slotName(item.slot)} ・ ${item.rotation.patterns.length}パターンを順番に`;
  return `毎日 ・ ${slotName(item.slot)}`;
}
function lastLabel(item, t) {
  const ld = lastDone(item);
  if (!ld) return 'まだ記録なし';
  const n = diffDays(ld, t);
  if (isMeetCat(catOf(item.categoryId))) return `最後に会ってから${n}日`;
  return `前回 ${dateLabel(ld)}（${n === 0 ? '今日' : `${n}日前`}）`;
}

/* 食事（押さなければ完了扱い） */
const skipOf = (itemId, date) => state.records.find(r => r.itemId === itemId && r.date === date && r.status === 'skip');
/** その日に食べるパターンの番号。基準日からスキップしなかった日数を数えて決める（あとから過去を直しても正しくなる） */
function rotationIndexOn(item, date) {
  const rot = item.rotation;
  const n = rot.patterns.length;
  if (!n || date < rot.anchorDate) return null;
  let start = rot.patterns.findIndex(p => p.id === rot.anchorPatternId);
  if (start < 0) start = 0;
  let skips = 0;
  for (const r of state.records) {
    if (r.itemId === item.id && r.status === 'skip' && r.date >= rot.anchorDate && r.date < date) skips++;
  }
  const steps = diffDays(rot.anchorDate, date) - skips;
  return (((start + steps) % n) + n) % n;
}
function patternOn(item, date) {
  const i = rotationIndexOn(item, date);
  return i === null ? null : item.rotation.patterns[i];
}

/* ===== 更新系 ===== */
function addRecord(rec) {
  const r = { id: uid(), createdAt: new Date().toISOString(), ...rec };
  state.records.push(r);
  save();
  return r;
}
function removeRecord(id) { state.records = state.records.filter(r => r.id !== id); save(); }

function completeItem(item, date) {
  const r = addRecord({ itemId: item.id, date, status: 'done' });
  toast(`${item.name}：記録しました。次回 ${dateLabel(nextDue(item))}`, () => { removeRecord(r.id); render(); });
  render();
}
function setSkip(item, date, reason) {
  const ex = skipOf(item.id, date);
  if (ex) ex.reason = reason;
  else addRecord({ itemId: item.id, date, status: 'skip', reason });
  save();
}
function clearSkip(item, date) {
  state.records = state.records.filter(r => !(r.itemId === item.id && r.date === date && r.status === 'skip'));
  save();
}
function rebaseRotation(item, newPatterns, chosenId) {
  const t = today();
  let curId = chosenId && newPatterns.some(p => p.id === chosenId) ? chosenId : null;
  if (!curId) {
    const old = item.rotation.patterns;
    const idx = rotationIndexOn(item, t);
    if (idx !== null) {
      for (let k = 0; k < old.length; k++) { // 今日のパターンが消えていたら、次にあるものへ
        const cand = old[(idx + k) % old.length];
        if (newPatterns.some(p => p.id === cand.id)) { curId = cand.id; break; }
      }
    }
  }
  item.rotation.patterns = newPatterns;
  item.rotation.anchorDate = t;
  item.rotation.anchorPatternId = curId || newPatterns[0].id;
}
function archiveItem(item) {
  if (item.type === 'rotation') {
    const p = patternOn(item, today());
    item.rotation.pausedPatternId = p ? p.id : null;
  }
  item.archived = true;
  item.archivedAt = today();
  save();
}
function resumeItem(item) {
  const t = today();
  item.archived = false;
  item.resumeDate = t;
  if (item.type === 'rotation') {
    item.rotation.anchorDate = t;
    item.rotation.anchorPatternId = item.rotation.pausedPatternId || item.rotation.patterns[0].id;
  }
  if (isFood(item)) item.startDate = t;
  save();
}
function deleteItem(item) {
  state.items = state.items.filter(i => i.id !== item.id);
  state.records = state.records.filter(r => r.itemId !== item.id);
  save();
}

/* ===== 画面遷移 ===== */
const nav = { stack: [{ name: 'home' }] };
const current = () => nav.stack[nav.stack.length - 1];
function go(view) { nav.stack.push(view); render(); window.scrollTo(0, 0); }
function back() { if (nav.stack.length > 1) nav.stack.pop(); render(); }
function switchTab(name) {
  const v = { name };
  if (name === 'calendar') { const t = today(); v.ym = t.slice(0, 7); v.sel = t; }
  nav.stack = [v];
  render();
  window.scrollTo(0, 0);
}

/* ===== 描画 ===== */
function render() {
  const v = current();
  if ((v.name === 'item' && !itemById(v.id)) || (v.name === 'category' && !state.categories.some(c => c.id === v.cat))) {
    nav.stack.pop();
    if (!nav.stack.length) nav.stack = [{ name: 'home' }];
    return render();
  }
  let html = '';
  if (v.name === 'home') html = viewHome();
  else if (v.name === 'category') html = viewCategory(v.cat);
  else if (v.name === 'item') html = viewItem(v.id);
  else if (v.name === 'form') html = viewForm(v);
  else if (v.name === 'catform') html = viewCatForm(v);
  else if (v.name === 'calendar') html = viewCalendar(v);
  else if (v.name === 'settings') html = viewSettings();
  $('#app').innerHTML = html + tabbar();
}

function tabbar() {
  const root = nav.stack[0].name;
  const b = (name, label, icon) => `<button class="${root === name ? 'on' : ''}" data-action="tab" data-tab="${name}">${ICONS[icon]}<span>${label}</span></button>`;
  return `<nav class="tabbar"><div class="tabbar-inner">${b('home', 'ホーム', 'home')}${b('calendar', 'カレンダー', 'calendar')}${b('settings', '設定', 'settings')}</div></nav>`;
}
function topbar(title, right = '', color = '') {
  const showBack = nav.stack.length > 1;
  return `<header class="topbar">${showBack ? `<button class="back" data-action="back">${ICONS.back}戻る</button>` : ''}<h1>${color ? csq(color) : ''}${esc(title)}</h1>${right}</header>`;
}
/** セクション見出し：日本語＋小さな英字ラベル＋件数 */
function section(ja, en, body, opts = {}) {
  const count = opts.count != null ? `<span class="count">${count2(opts.count)}</span>` : '';
  const note = opts.note ? `<p class="section-note">${opts.note}</p>` : '';
  return `<section class="section"><h2 class="section-title ${opts.cls || ''}">${ja}${en ? `<span class="en">${en}</span>` : ''}${count}</h2>${body}${note}</section>`;
}
const card = inner => `<div class="card">${inner}</div>`;
const emptyCard = (msg, extra = '') => `<div class="card"><div class="empty">${msg}${extra}</div></div>`;

function banners() {
  let html = '';
  if (isIOS() && !isStandalone()) {
    html += `<div class="banner"><strong>ホーム画面に追加して使ってください</strong>ブラウザのタブで記録したデータは、ホーム画面のアプリとは別に保存されます。Chromeの共有ボタン →「ホーム画面に追加」から追加し、アイコンから開いてください。</div>`;
  }
  if (state.items.length) {
    const t = today();
    const lb = state.meta.lastBackup;
    const days = lb ? diffDays(lb, t) : diffDays(state.meta.createdAt, t);
    if ((lb && days >= 30) || (!lb && days >= 14)) {
      html += `<div class="banner"><strong>${lb ? `最後のバックアップから${days}日経っています` : 'まだバックアップがありません'}</strong>機種変更などでデータが消えないよう、ときどき書き出しておきましょう。<div><button class="btn btn-soft btn-small" data-action="tab" data-tab="settings">設定を開く</button></div></div>`;
    }
  }
  return html;
}

/* --- 行のパーツ --- */
function manualRow(item, st, mode) {
  const t = today();
  const c = catOf(item.categoryId);
  const relCls = st.days < 0 ? 'late' : st.days === 0 ? 'today' : '';
  const rel = `<span class="rel ${relCls}">${relLabel(st.days)}</span>`;
  const date = `<span class="d">${dateLabel(st.due)}</span>`;
  let subs;
  if (mode === 'home') {
    const extra = isMeetCat(c) ? ` ・ ${esc(lastLabel(item, t))}` : '';
    subs = [`<span class="cat">${esc(c.name)}</span> ・ ${rel} ・ ${date}${extra}`];
  } else {
    subs = [`${rel} ・ 次回 ${date}`, `${esc(scheduleLabel(item))} ・ ${esc(lastLabel(item, t))}`];
  }
  return `<div class="row clickable has-c" style="--c:${esc(c.color)}" data-action="open-item" data-id="${item.id}">
    <span class="mark mark-${st.bucket}"></span>
    <div class="row-main"><div class="row-title">${esc(item.name)}</div>${subs.map(s => `<div class="row-sub">${s}</div>`).join('')}</div>
    <button class="btn btn-done" data-action="complete" data-id="${item.id}">${esc(c.doneLabel || '完了')}</button>
  </div>`;
}
function foodRow(item, date, nested) {
  const t = today();
  const sk = skipOf(item.id, date);
  let title = item.name;
  let info = '';
  if (item.type === 'rotation') {
    const idx = rotationIndexOn(item, date);
    const p = idx === null ? null : item.rotation.patterns[idx];
    title = p ? p.name : '―';
    info = p ? `${item.name} ・ ${idx + 1}/${item.rotation.patterns.length}` : item.name;
  }
  const doneWord = item.type === 'rotation' ? '食べた' : '飲んだ';
  let status = '';
  if (sk) status = `スキップ（${SKIP_REASONS[sk.reason] || 'その他'}）`;
  else if (date < t) status = doneWord;
  else if (date > t) status = '予定';
  const sub = [info, status].filter(Boolean).join(' ・ ');
  const btn = sk
    ? `<button class="btn btn-ghost btn-small" data-action="unskip" data-id="${item.id}" data-date="${date}">取り消し</button>`
    : `<button class="btn btn-ghost btn-small" data-action="skip" data-id="${item.id}" data-date="${date}">スキップ</button>`;
  const lead = nested ? '' : `<span class="slot-badge">${slotName(item.slot)}</span>`;
  return `<div class="row clickable has-c ${nested ? 'sub-row' : ''} ${sk ? 'is-skipped' : ''}" style="--c:${esc(colorOf(item.categoryId))}" data-action="open-item" data-id="${item.id}">
    ${lead}
    <div class="row-main"><div class="row-title">${esc(title)}</div>${sub ? `<div class="row-sub">${esc(sub)}</div>` : ''}</div>
    ${btn}
  </div>`;
}
function foodRowsForDate(date) {
  const foods = activeItems().filter(i => isFood(i) && i.startDate <= date);
  let html = '';
  for (const slot of SLOTS) {
    const rots = foods.filter(i => i.type === 'rotation' && i.slot === slot.id);
    const dailies = foods.filter(i => i.type === 'daily' && i.slot === slot.id);
    rots.forEach(r => { html += foodRow(r, date, false); });
    dailies.forEach(d => { html += foodRow(d, date, rots.length > 0); });
  }
  return html;
}

/* --- ホーム --- */
function viewHome() {
  const t = today();
  let html = `<header class="home-head"><div class="date">${stampDate(t)}</div><h1>今日のルーティン</h1></header>`;
  html += banners();

  if (!state.items.length) {
    html += section('はじめに', 'START', emptyCard('まだ項目がありません。<br>カテゴリを開いて項目を追加するか、サンプルデータで試してみてください。',
      `<div><button class="btn btn-primary" data-action="load-sample">サンプルデータで試す</button></div>`));
    html += section('カテゴリ', 'CATEGORY', categoryGrid(t));
    return html;
  }

  const manual = activeItems().filter(i => !isFood(i)).map(item => ({ item, st: manualStatus(item, t) }));
  const overdue = manual.filter(x => x.st.bucket === 'overdue').sort((a, b) => a.st.days - b.st.days || byCat(a, b));
  const todays = manual.filter(x => x.st.bucket === 'today').sort(byCat);
  const soon = manual.filter(x => x.st.bucket === 'soon').sort((a, b) => a.st.days - b.st.days || byCat(a, b));

  if (overdue.length) {
    html += section('遅れ', 'OVERDUE', card(overdue.map(x => manualRow(x.item, x.st, 'home')).join('')), { cls: 'alert', count: overdue.length });
  }

  const foodRows = foodRowsForDate(t);
  let todayBody = '';
  if (foodRows) todayBody += card(foodRows);
  if (todays.length) todayBody += card(todays.map(x => manualRow(x.item, x.st, 'home')).join(''));
  if (!todayBody) todayBody = emptyCard('今日やることはありません');
  html += section('今日', 'TODAY', todayBody, { count: todays.length, note: foodRows ? '食事・サプリは押さなければ完了扱い（朝4時に確定）。食べなかったときだけスキップを押します。' : '' });

  html += section('近日', 'UPCOMING', soon.length ? card(soon.map(x => manualRow(x.item, x.st, 'home')).join('')) : emptyCard('近日の予定はありません'),
    { count: soon.length, note: soonNote(t) });

  html += section('カテゴリ', 'CATEGORY', categoryGrid(t));
  return html;
}
function categoryGrid(t) {
  const tiles = cats().map(c => {
    const its = activeItems().filter(i => i.categoryId === c.id);
    let body;
    if (c.kind === 'meal') {
      const rots = its.filter(i => i.type === 'rotation' && i.startDate <= t).sort(bySlot);
      body = rots.length
        ? `<div>${rots.map(r => { const p = patternOn(r, t); return `<div class="meal-line"><b>${slotName(r.slot)}</b>${skipOf(r.id, t) ? 'スキップ' : esc(p ? p.name : '―')}</div>`; }).join('')}</div>`
        : `<div class="meal-line">${its.length ? `${its.length}項目` : '項目なし'}</div>`;
    } else {
      const sts = its.map(i => manualStatus(i, t));
      const late = sts.filter(s => s.bucket === 'overdue').length;
      const td = sts.filter(s => s.bucket === 'today').length;
      const sn = sts.filter(s => s.bucket === 'soon').length;
      const stat = (k, n, cls) => `<div class="stat"><span class="k">${k}</span><span class="v ${n ? cls : ''}">${count2(n)}</span></div>`;
      body = its.length
        ? `<div class="stats">${stat('遅れ', late, 'alert')}${stat('今日', td, 'on')}${stat('近日', sn, 'on')}</div>`
        : `<div class="meal-line">項目なし</div>`;
    }
    return `<button class="cat-tile" style="--c:${esc(c.color)}" data-action="open-cat" data-cat="${c.id}"><div class="name">${csq(c.color)}${esc(c.name)}</div>${body}</button>`;
  }).join('');
  return `<div class="cat-grid">${tiles}<button class="cat-tile add" data-action="new-cat">＋ カテゴリを追加</button></div>`;
}

/* --- カテゴリ --- */
function archivedBlock(catId) {
  const arch = state.items.filter(i => i.categoryId === catId && i.archived);
  if (!arch.length) return '';
  const rows = arch.map(i => `<div class="row clickable" data-action="open-item" data-id="${i.id}"><div class="row-main"><div class="row-title">${esc(i.name)}</div><div class="row-sub">${esc(scheduleLabel(i))}</div></div></div>`).join('');
  return `<section class="section"><details class="archived"><summary>お休み中（${arch.length}）</summary>${card(rows)}</details></section>`;
}
function catSettingsButton(c) {
  return `<section class="section"><button class="btn btn-ghost btn-block" data-action="edit-cat" data-cat="${c.id}">カテゴリの設定</button></section>`;
}
function viewCategory(catId) {
  const c = catOf(catId);
  const t = today();
  let html = topbar(c.name, `<button class="link-btn" data-action="new-item" data-cat="${c.id}">＋追加</button>`, c.color);
  const addBtn = `<div><button class="btn btn-primary" data-action="new-item" data-cat="${c.id}">項目を追加</button></div>`;

  if (c.kind === 'meal') {
    const its = activeItems().filter(i => i.categoryId === c.id);
    if (!its.length) return html + section('項目', 'ITEMS', emptyCard('まだ項目がありません。<br>「朝食」「夕食」をローテーションで、サプリを「毎日」で追加します。', addBtn)) + archivedBlock(c.id) + catSettingsButton(c);
    const foodRows = foodRowsForDate(t);
    html += section('今日', 'TODAY', foodRows ? card(foodRows) : emptyCard('今日の食事はありません'),
      { note: '押さなければ食べた・飲んだ扱い（朝4時に確定）。スキップすると順番は進みません。' });

    const rots = its.filter(i => i.type === 'rotation').sort(bySlot);
    if (rots.length) {
      html += section('ローテーション', 'ROTATION', rots.map(r => {
        const ti = rotationIndexOn(r, t);
        const tomorrowIdx = rotationIndexOn(r, addDays(t, 1));
        const list = r.rotation.patterns.map((p, i) => `<li class="${i === ti ? 'is-today' : ''}"><span class="num">${count2(i + 1)}</span><span class="pname">${esc(p.name)}</span>${i === ti ? `<span class="pill today">${skipOf(r.id, t) ? 'スキップ → 明日' : '今日'}</span>` : i === tomorrowIdx ? '<span class="pill">明日</span>' : ''}</li>`).join('');
        return `<div class="card"><div class="row clickable" data-action="open-item" data-id="${r.id}"><span class="slot-badge">${slotName(r.slot)}</span><div class="row-main"><div class="row-title">${esc(r.name)}</div><div class="row-sub">${r.rotation.patterns.length}パターン ・ タップで編集・履歴</div></div></div><ul class="pattern-list" style="border-top:1px solid var(--line)">${list}</ul></div>`;
      }).join(''));
    }
    const dailies = its.filter(i => i.type === 'daily').sort(bySlot);
    if (dailies.length) {
      html += section('毎日の項目', 'DAILY', card(dailies.map(d => `<div class="row clickable" data-action="open-item" data-id="${d.id}"><span class="slot-badge">${slotName(d.slot)}</span><div class="row-main"><div class="row-title">${esc(d.name)}</div><div class="row-sub">今日：${skipOf(d.id, t) ? 'スキップ' : '予定どおり'}</div></div></div>`).join('')));
    }
    html += `<section class="section"><button class="btn btn-soft btn-block" data-action="period-skip">期間でまとめてスキップ（旅行など）</button></section>`;
    return html + archivedBlock(c.id) + catSettingsButton(c);
  }

  const list = activeItems().filter(i => i.categoryId === c.id).map(item => ({ item, st: manualStatus(item, t) })).sort((a, b) => a.st.days - b.st.days);
  html += section('項目', 'ITEMS', list.length ? card(list.map(x => manualRow(x.item, x.st, 'category')).join('')) : emptyCard('まだ項目がありません', addBtn),
    { count: list.length || null, note: list.length ? '次回が近い順。予定より早く完了しても、その日から次回を計算します。' : '' });
  return html + archivedBlock(c.id) + catSettingsButton(c);
}

/* --- 項目の詳細 --- */
function historyCard(item, filterStatus) {
  const recs = state.records.filter(r => r.itemId === item.id && (!filterStatus || r.status === filterStatus)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  if (!recs.length) return emptyCard('まだ記録はありません');
  const t = today();
  const c = catOf(item.categoryId);
  return card(recs.slice(0, 60).map(r => {
    const n = diffDays(r.date, t);
    const label = r.status === 'done' ? (c.doneLabel || '完了') : `スキップ（${SKIP_REASONS[r.reason] || 'その他'}）`;
    return `<div class="hist-row"><div class="d">${dateLabel(r.date)} <span class="s">${n === 0 ? '今日' : n > 0 ? `${n}日前` : `${-n}日後`}</span></div><span class="s">${esc(label)}</span><button class="icon-btn" data-action="delete-record" data-rid="${r.id}" aria-label="この記録を削除">${ICONS.close}</button></div>`;
  }).join(''));
}
function viewItem(id) {
  const item = itemById(id);
  const c = catOf(item.categoryId);
  const t = today();
  let html = topbar(item.name, `<button class="link-btn" data-action="edit-item" data-id="${item.id}">編集</button>`);
  const kv = (k, v) => `<div class="kv"><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const memo = item.memo ? kv('メモ', `<span class="memo">${esc(item.memo)}</span>`) : '';

  if (isFood(item)) {
    const sk = skipOf(item.id, t);
    let hero;
    if (item.archived) {
      hero = `<div class="detail-hero"><div class="label">状態</div><div class="big">お休み中</div></div>`;
    } else if (item.type === 'rotation') {
      const p = patternOn(item, t);
      hero = `<div class="detail-hero"><div class="label">今日（${slotName(item.slot)}）のパターン</div><div class="big" style="font-size:22px">${esc(p ? p.name : '―')}</div><div class="rel ${sk ? 'late' : 'today'}">${sk ? `スキップ（${SKIP_REASONS[sk.reason] || 'その他'}）` : '予定どおり'}</div></div>`;
    } else {
      hero = `<div class="detail-hero"><div class="label">今日（${slotName(item.slot)}）</div><div class="big">${sk ? 'スキップ' : '予定どおり'}</div></div>`;
    }
    html += `<div class="section">${card(hero + kv('カテゴリ', csq(c.color) + esc(c.name)) + kv('設定', esc(scheduleLabel(item))) + memo)}</div>`;
    if (!item.archived) {
      html += `<div class="section btn-row">${sk
        ? `<button class="btn btn-ghost" data-action="unskip" data-id="${item.id}" data-date="${t}">今日のスキップを取り消す</button>`
        : `<button class="btn btn-soft" data-action="skip" data-id="${item.id}" data-date="${t}">今日をスキップ</button>`}<button class="btn btn-soft" data-action="period-skip" data-id="${item.id}">期間でスキップ</button></div>`;
    }
    if (item.type === 'rotation') {
      const ti = item.archived ? null : rotationIndexOn(item, t);
      const tm = item.archived ? null : rotationIndexOn(item, addDays(t, 1));
      html += section('パターン', 'PATTERNS', card(`<ul class="pattern-list">${item.rotation.patterns.map((p, i) => `<li class="${i === ti ? 'is-today' : ''}"><span class="num">${count2(i + 1)}</span><span class="pname">${esc(p.name)}</span>${i === ti ? '<span class="pill today">今日</span>' : i === tm ? '<span class="pill">明日</span>' : ''}</li>`).join('')}</ul>`),
        { note: '順番の入れ替え・追加・削除は「編集」から。' });
    }
    html += section('スキップの記録', 'SKIPPED', historyCard(item, 'skip'), { note: '過去の日付のスキップはカレンダーからも直せます。' });
  } else {
    let hero;
    if (item.archived) {
      hero = `<div class="detail-hero"><div class="label">状態</div><div class="big">お休み中</div></div>`;
    } else {
      const st = manualStatus(item, t);
      const cls = st.days < 0 ? 'late' : st.days === 0 ? 'today' : '';
      hero = `<div class="detail-hero"><div class="label">次回</div><div class="big mono">${dateLabel(st.due)}</div><div class="rel ${cls}">${relLabel(st.days)}</div></div>`;
    }
    const avg = avgIntervalDays(item);
    const avgText = avg === null ? '' : kv('実際の平均', avg >= 14 ? `約${(avg / 7).toFixed(1)}週ごと` : `約${avg.toFixed(1)}日ごと`);
    html += `<div class="section">${card(hero + kv('カテゴリ', csq(c.color) + esc(c.name)) + kv('周期', esc(scheduleLabel(item))) + kv(isMeetCat(c) ? '最後に会った日' : '前回', esc(lastLabel(item, t))) + avgText + memo)}</div>`;
    if (!item.archived) {
      html += `<div class="section btn-row"><button class="btn btn-primary" data-action="complete" data-id="${item.id}">${esc(c.doneLabel || '完了')}（今日）</button><button class="btn btn-ghost" data-action="record-date" data-id="${item.id}">日付を指定して記録</button></div>`;
      const ld = lastDone(item);
      if (ld) {
        html += `<div class="section" style="margin-top:10px"><button class="btn btn-ghost btn-block" data-action="undo-last" data-id="${item.id}">未完了に戻す（${dateLabel(ld)}の記録を取り消す）</button><p class="section-note">ドタキャンなどでやり直しになったときに。次回の予定が前の状態に戻ります。</p></div>`;
      }
    }
    html += section('履歴', 'HISTORY', historyCard(item));
  }

  html += `<section class="section">
    ${item.archived
      ? `<button class="btn btn-soft btn-block" data-action="resume-item" data-id="${item.id}">再開する</button>`
      : `<button class="btn btn-soft btn-block" data-action="archive-item" data-id="${item.id}">お休みにする</button>`}
    <button class="btn btn-danger btn-block" data-action="delete-item" data-id="${item.id}">削除する</button>
    <p class="section-note">お休みにすると一覧から消えますが、記録は残り、いつでも再開できます。削除すると記録も消えます。</p>
  </section>`;
  return html;
}

/* --- 項目の追加・編集フォーム --- */
function newDraft(catId) {
  const c = catOf(catId);
  return {
    mode: 'new', id: null, categoryId: c.id, name: '', memo: '', type: typesOf(c)[0],
    intervalN: '1', intervalUnit: 'month', baseDate: '',
    freq: 'weekly', weekdays: [1], monthDay: '1',
    slot: 'morning', patterns: [{ id: uid(), name: '' }, { id: uid(), name: '' }], todayPatternId: null,
  };
}
function draftFromItem(item) {
  const d = newDraft(item.categoryId);
  d.mode = 'edit';
  d.id = item.id;
  d.name = item.name;
  d.memo = item.memo || '';
  d.type = item.type;
  if (item.type === 'interval') { d.intervalN = String(item.interval.n); d.intervalUnit = item.interval.unit; }
  if (item.type === 'fixed') { d.freq = item.fixed.freq; d.weekdays = [...item.fixed.weekdays]; d.monthDay = String(item.fixed.monthDay); }
  if (isFood(item)) d.slot = item.slot;
  if (item.type === 'rotation') {
    d.patterns = item.rotation.patterns.map(p => ({ ...p }));
    const p = patternOn(item, today());
    d.todayPatternId = p ? p.id : d.patterns[0].id;
  }
  return d;
}
function seg(key, value, options) {
  return `<div class="seg">${options.map(([v, label]) => `<button type="button" class="${String(value) === String(v) ? 'on' : ''}" data-action="draft-set" data-key="${key}" data-value="${esc(v)}">${label}</button>`).join('')}</div>`;
}
const formGroup = (label, body, hint = '') => `<div class="form-group"><label class="form-label">${label}</label>${body}${hint ? `<div class="form-hint">${hint}</div>` : ''}</div>`;
const isFoodType = t => t === 'rotation' || t === 'daily';
function todayPatternOptions(d) {
  const named = d.patterns.filter(p => p.name.trim());
  if (!named.length) return '<option value="">（パターン名を入力してください）</option>';
  const sel = named.some(p => p.id === d.todayPatternId) ? d.todayPatternId : named[0].id;
  return named.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
}
function viewForm(v) {
  const d = v.draft;
  const c = catOf(d.categoryId);
  const types = typesOf(c);
  let html = topbar(d.mode === 'new' ? '項目を追加' : '項目を編集', `<button class="link-btn" data-action="form-save">保存</button>`);

  let fields = formGroup('名前', `<input class="input" data-field="name" value="${esc(d.name)}" placeholder="${esc(PLACEHOLDERS[c.id] || '項目の名前')}" maxlength="40">`);
  const sameKind = cats().filter(x => x.kind === c.kind);
  if (sameKind.length > 1) {
    fields += formGroup('カテゴリ', `<select class="select" data-field="categoryId" data-rerender>${sameKind.map(x => `<option value="${x.id}" ${x.id === d.categoryId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`);
  }
  fields += formGroup('種類', seg('type', d.type, types.map(t => [t, TYPE_LABELS[t]])), {
    interval: '前回やった日から数えて、決まった間隔で次回が来ます（美容院、友人など）。',
    fixed: '決まった曜日・日付に来ます（毎週月曜のトイレ掃除など）。',
    rotation: 'パターンを順番に回します。押さなければ食べた扱いになり、朝4時に次へ進みます。',
    daily: '毎日同じことをします。押さなければ完了扱いです。',
  }[d.type]);

  if (d.type === 'interval') {
    fields += formGroup('間隔', `<div class="inline"><input class="input" type="number" inputmode="numeric" min="1" max="999" data-field="intervalN" value="${esc(d.intervalN)}"><select class="select" data-field="intervalUnit">${Object.entries(UNIT_LABELS).map(([u, l]) => `<option value="${u}" ${u === d.intervalUnit ? 'selected' : ''}>${l}ごと</option>`).join('')}</select></div>`);
    if (d.mode === 'new') {
      fields += formGroup('前回やった日', `<input class="input" type="date" data-field="baseDate" value="${esc(d.baseDate)}" max="${today()}">`, 'わからなければ空欄でOK。空欄だと今日が期限になります。');
    } else {
      fields += `<div class="form-group"><div class="form-hint" style="margin:0">次回は「最後に完了した日＋間隔」で計算し直します。過去の日付で記録したいときは、詳細画面の「日付を指定して記録」を使います。</div></div>`;
    }
  }
  if (d.type === 'fixed') {
    let body = seg('freq', d.freq, [['daily', '毎日'], ['weekly', '毎週'], ['monthly', '毎月']]);
    if (d.freq === 'weekly') {
      body += `<div class="wd mt8">${WEEK_ORDER.map(w => `<button type="button" class="${d.weekdays.includes(w) ? 'on' : ''}" data-action="draft-wd" data-w="${w}">${WEEKDAYS[w]}</button>`).join('')}</div>`;
    }
    if (d.freq === 'monthly') {
      const opts = [];
      for (let i = 1; i <= 28; i++) opts.push(`<option value="${i}" ${String(i) === String(d.monthDay) ? 'selected' : ''}>${i}日</option>`);
      opts.push(`<option value="end" ${d.monthDay === 'end' ? 'selected' : ''}>月末</option>`);
      body += `<select class="select mt8" data-field="monthDay">${opts.join('')}</select>`;
    }
    fields += formGroup('繰り返し', body, '遅れた場合は完了するまで表示され続け、完了した日より後の最初の予定日が次回になります。');
  }
  if (isFoodType(d.type)) {
    fields += formGroup('時間帯', seg('slot', d.slot, SLOTS.map(s => [s.id, s.name])));
  }
  if (d.type === 'rotation') {
    const rows = d.patterns.map((p, i) => `<div class="pat-edit"><span class="num">${count2(i + 1)}</span><input class="input" data-pattern-index="${i}" value="${esc(p.name)}" placeholder="例：納豆ご飯＋味噌汁" maxlength="60">
      <button type="button" class="icon-btn" data-action="draft-pat-up" data-i="${i}" aria-label="上へ" ${i === 0 ? 'disabled' : ''}>${ICONS.up}</button>
      <button type="button" class="icon-btn" data-action="draft-pat-down" data-i="${i}" aria-label="下へ" ${i === d.patterns.length - 1 ? 'disabled' : ''}>${ICONS.down}</button>
      <button type="button" class="icon-btn" data-action="draft-pat-del" data-i="${i}" aria-label="削除">${ICONS.close}</button></div>`).join('');
    fields += formGroup('パターン（この順番で回ります）', `${rows}<button type="button" class="btn btn-ghost btn-small mt8" data-action="draft-pat-add">＋ パターンを追加</button>`);
    fields += formGroup('今日食べるパターン', `<select class="select" id="today-pattern" data-field="todayPatternId">${todayPatternOptions(d)}</select>`, 'ここから順番に進みます。');
  }
  fields += formGroup('メモ（任意）', `<textarea class="textarea" data-field="memo" placeholder="担当者、使う道具など" maxlength="500">${esc(d.memo)}</textarea>`);

  html += `<div class="section">${card(fields)}</div>`;
  if (v.error) html += `<p class="form-error">${esc(v.error)}</p>`;
  html += `<section class="section"><button class="btn btn-primary btn-block" data-action="form-save">保存する</button></section>`;
  return html;
}

function saveForm() {
  const v = current();
  const d = v.draft;
  const name = d.name.trim();
  if (!name) { v.error = '名前を入力してください'; return render(); }
  const n = parseInt(d.intervalN, 10);
  if (d.type === 'interval' && !(n >= 1)) { v.error = '間隔は1以上の数字で入力してください'; return render(); }
  if (d.type === 'fixed' && d.freq === 'weekly' && !d.weekdays.length) { v.error = '曜日を1つ以上選んでください'; return render(); }
  const patterns = d.patterns.map(p => ({ id: p.id, name: p.name.trim() })).filter(p => p.name);
  if (d.type === 'rotation' && !patterns.length) { v.error = 'パターンを1つ以上入力してください'; return render(); }

  const t = today();
  let item = d.mode === 'edit' ? itemById(d.id) : null;
  const isNew = !item;
  if (isNew) item = { id: uid(), createdAt: t, startDate: t, archived: false };
  const prevType = item.type;
  item.name = name;
  item.memo = d.memo.trim();
  item.categoryId = d.categoryId;
  item.type = d.type;
  delete item.interval; delete item.fixed;
  if (d.type === 'interval') {
    item.interval = { n, unit: d.intervalUnit };
    if (isNew && d.baseDate) item.baseDate = d.baseDate > t ? t : d.baseDate;
  }
  if (d.type === 'fixed') {
    item.fixed = { freq: d.freq, weekdays: [...d.weekdays].sort((a, b) => a - b), monthDay: d.monthDay === 'end' ? 'end' : Number(d.monthDay) };
  }
  if (isFoodType(d.type)) item.slot = d.slot;
  if (d.type === 'rotation') {
    const chosen = patterns.some(p => p.id === d.todayPatternId) ? d.todayPatternId : patterns[0].id;
    if (isNew || prevType !== 'rotation' || !item.rotation) {
      item.rotation = { patterns, anchorDate: t, anchorPatternId: chosen };
    } else {
      const cur = patternOn(item, t);
      const sameOrder = item.rotation.patterns.map(p => p.id).join() === patterns.map(p => p.id).join();
      if (sameOrder && cur && cur.id === chosen) item.rotation.patterns = patterns; // 名前の変更だけなら順番は触らない
      else rebaseRotation(item, patterns, chosen);
    }
  } else {
    delete item.rotation;
  }
  if (isNew) state.items.push(item);
  save();
  toast(isNew ? `「${name}」を追加しました` : '保存しました');
  nav.stack.pop();
  if (isNew) nav.stack.push({ name: 'item', id: item.id });
  render();
  window.scrollTo(0, 0);
}

/* --- カテゴリの追加・編集フォーム --- */
function newCatDraft() { return { mode: 'new', id: null, kind: 'routine', name: '', doneLabel: '完了', color: nextUnusedColor() }; }
function catDraftFrom(c) { return { mode: 'edit', id: c.id, kind: c.kind, name: c.name, doneLabel: c.doneLabel || '完了', color: c.color }; }
function viewCatForm(v) {
  const d = v.draft;
  let html = topbar(d.mode === 'new' ? 'カテゴリを追加' : 'カテゴリの設定', `<button class="link-btn" data-action="catform-save">保存</button>`);
  let fields = formGroup('名前', `<input class="input" data-field="name" value="${esc(d.name)}" placeholder="例：仕事" maxlength="20">`);
  fields += formGroup('色', `<div class="swatches">${CAT_COLORS.map(col => `<button type="button" class="swatch ${col === d.color ? 'on' : ''}" style="--c:${col}" data-action="draft-set" data-key="color" data-value="${col}" aria-label="色 ${col}"></button>`).join('')}</div>`);
  if (d.kind === 'routine') {
    fields += formGroup('完了ボタンの文言',
      `<input class="input" data-field="doneLabel" id="done-label" value="${esc(d.doneLabel)}" maxlength="6">
       <div class="chips">${DONE_LABEL_PRESETS.map(p => `<button type="button" class="${p === d.doneLabel ? 'on' : ''}" data-action="draft-set" data-key="doneLabel" data-value="${p}">${p}</button>`).join('')}</div>`,
      '「会った」にすると、一覧に「最後に会ってから◯日」と表示します。');
  } else {
    fields += `<div class="form-group"><div class="form-hint" style="margin:0">食事カテゴリはローテーション・毎日の項目専用です。名前と色だけ変更できます。</div></div>`;
  }
  html += `<div class="section">${card(fields)}</div>`;
  if (v.error) html += `<p class="form-error">${esc(v.error)}</p>`;
  html += `<section class="section"><button class="btn btn-primary btn-block" data-action="catform-save">保存する</button>`;
  if (d.mode === 'edit' && d.kind !== 'meal') {
    html += `<button class="btn btn-danger btn-block" data-action="delete-cat" data-cat="${d.id}">このカテゴリを削除</button>`;
  }
  html += `</section>`;
  if (d.mode === 'new') html += `<p class="section-note">追加したカテゴリでは「間隔」「曜日・日付」の項目を作れます。</p>`;
  return html;
}
function saveCatForm() {
  const v = current();
  const d = v.draft;
  const name = d.name.trim();
  if (!name) { v.error = '名前を入力してください'; return render(); }
  if (cats().some(c => c.name === name && c.id !== d.id)) { v.error = '同じ名前のカテゴリがあります'; return render(); }
  const doneLabel = (d.doneLabel || '').trim() || '完了';
  const color = CAT_COLORS.includes(d.color) ? d.color : nextUnusedColor();
  if (d.mode === 'new') {
    const c = { id: uid(), name, kind: 'routine', doneLabel, color };
    state.categories.push(c);
    save();
    toast(`カテゴリ「${name}」を追加しました`);
    nav.stack.pop();
    nav.stack.push({ name: 'category', cat: c.id });
  } else {
    const c = catOf(d.id);
    c.name = name;
    c.color = color;
    if (c.kind === 'routine') c.doneLabel = doneLabel;
    save();
    toast('保存しました');
    nav.stack.pop();
  }
  render();
  window.scrollTo(0, 0);
}

/* --- カレンダー --- */
function viewCalendar(v) {
  const t = today();
  const [y, m] = v.ym.split('-').map(Number);
  const first = `${v.ym}-01`;
  const offset = weekdayOf(first);
  const daysInMonth = lastDayOfMonth(first);
  const weeks = Math.ceil((offset + daysInMonth) / 7);
  const gridStart = addDays(first, -offset);
  const gridEnd = addDays(gridStart, weeks * 7 - 1);

  const info = {};
  const at = date => (info[date] = info[date] || { done: [], due: [], skip: false, late: 0 });
  for (const r of state.records) {
    if (r.date < gridStart || r.date > gridEnd) continue;
    const it = itemById(r.itemId);
    if (!it) continue;
    if (r.status === 'done') at(r.date).done.push(colorOf(it.categoryId));
    else if (r.status === 'skip') at(r.date).skip = true;
  }
  const manual = activeItems().filter(i => !isFood(i)).map(item => ({ item, st: manualStatus(item, t) }));
  for (const x of manual) {
    if (x.st.days < 0) at(t).late++;
    else at(x.st.due).due.push(colorOf(x.item.categoryId));
  }

  let cells = WEEKDAYS_EN.map(w => `<div class="cal-wd">${w}</div>`).join('');
  for (let i = 0; i < weeks * 7; i++) {
    const date = addDays(gridStart, i);
    const inf = info[date];
    let dots = '';
    if (inf) {
      dots += inf.done.slice(0, 3).map(col => `<span class="dot" style="background:${esc(col)}"></span>`).join('');
      dots += inf.due.slice(0, 3).map(col => `<span class="dot ring" style="border-color:${esc(col)}"></span>`).join('');
      if (inf.late) dots += `<span class="dot late"></span>`;
      if (inf.skip) dots += `<span class="skip-mark">✕</span>`;
    }
    const out = date.slice(0, 7) !== v.ym;
    cells += `<button class="cal-cell ${out ? 'out' : ''} ${date === t ? 'is-today' : ''} ${date === v.sel ? 'is-sel' : ''}" data-action="cal-select" data-date="${date}"><span class="n">${parse(date).getDate()}</span><span class="dots">${dots}</span></button>`;
  }
  const legend = `<div class="cal-legend"><span><span class="dot"></span>完了</span><span><span class="dot ring"></span>次回の予定（点の色＝カテゴリ）</span><span><span class="dot late"></span>遅れ</span><span><span class="skip-mark">✕</span>食事のスキップ</span></div>`;

  let html = topbar('カレンダー', `<button class="link-btn" data-action="cal-today">今日</button>`);
  html += `<div class="section">${card(`<div class="cal-head"><button class="icon-btn" data-action="cal-move" data-d="-1" aria-label="前の月">${ICONS.left}</button><span class="ym">${y}.${pad(m)}</span><button class="icon-btn" data-action="cal-move" data-d="1" aria-label="次の月">${ICONS.right}</button></div><div class="cal-grid">${cells}</div>${legend}`)}</div>`;

  // 選択した日の内訳
  const sel = v.sel;
  html += `<section class="section"><h2 class="section-title">${longDate(sel)}</h2>`;
  let any = false;
  const doneRecs = state.records.filter(r => r.date === sel && r.status === 'done').map(r => ({ r, item: itemById(r.itemId) })).filter(x => x.item).sort(byCat);
  if (doneRecs.length) {
    any = true;
    html += `<p class="section-note" style="margin:0 2px 6px">完了した記録</p>` + card(doneRecs.map(({ item }) => {
      const c = catOf(item.categoryId);
      return `<div class="row clickable has-c" style="--c:${esc(c.color)}" data-action="open-item" data-id="${item.id}"><span class="mark mark-today"></span><div class="row-main"><div class="row-title">${esc(item.name)}</div><div class="row-sub"><span class="cat">${esc(c.name)}</span> ・ ${esc(c.doneLabel || '完了')}</div></div></div>`;
    }).join(''));
  }
  const dueHere = manual.filter(x => (x.st.days < 0 ? t : x.st.due) === sel).sort((a, b) => a.st.days - b.st.days || byCat(a, b));
  if (dueHere.length) {
    any = true;
    html += `<p class="section-note" style="margin:12px 2px 6px">${sel === t ? '今日やること・遅れ' : '予定'}</p>` + card(dueHere.map(x => manualRow(x.item, x.st, 'home')).join(''));
  }
  const foodRows = foodRowsForDate(sel);
  if (foodRows) {
    any = true;
    html += `<p class="section-note" style="margin:12px 2px 6px">食事</p>` + card(foodRows);
  }
  if (!any) html += emptyCard('この日の記録・予定はありません');
  html += `</section>`;
  return html;
}

/* --- 設定 --- */
function viewSettings() {
  const t = today();
  const lb = state.meta.lastBackup;
  let html = topbar('設定');
  const catRows = cats().map((c, i) => `<div class="cat-row">
      <div class="row-main" data-action="edit-cat" data-cat="${c.id}"><div class="row-title">${csq(c.color)}${esc(c.name)}</div><div class="row-sub">${itemCountOf(c.id)}項目${c.kind === 'routine' ? ` ・ ボタン「${esc(c.doneLabel)}」` : ' ・ 食事専用'}</div></div>
      <button class="icon-btn" data-action="cat-move" data-cat="${c.id}" data-d="-1" aria-label="上へ" ${i === 0 ? 'disabled' : ''}>${ICONS.up}</button>
      <button class="icon-btn" data-action="cat-move" data-cat="${c.id}" data-d="1" aria-label="下へ" ${i === cats().length - 1 ? 'disabled' : ''}>${ICONS.down}</button>
    </div>`).join('');
  const so = soonOption();
  html += section('近日の範囲', 'UPCOMING', card(`<div class="card-pad"><div class="seg seg-wrap">${SOON_OPTIONS.map(o => `<button type="button" class="${o.key === so.key ? 'on' : ''}" data-action="set-soon" data-key="${o.key}">${o.label}</button>`).join('')}</div>
    <div class="small muted mt8">ホームの「近日」に出す予定の範囲です。すべてのカテゴリで共通です。${so.mode === 'days' ? '' : `いまの設定だと${dateLabel(soonLimit(t))}までが近日になります（週は月曜始まり）。`}</div></div>`));
  html += section('カテゴリ', 'CATEGORY', card(catRows) + `<button class="btn btn-ghost btn-block mt8" data-action="new-cat">＋ カテゴリを追加</button>`,
    { note: '名前をタップすると編集できます（名前・色・完了ボタンの文言）。矢印でホームでの並び順を変えられます。' });
  html += section('バックアップ', 'BACKUP', card(`<div class="card-pad"><div class="small muted">データはこの端末のブラウザの中だけに保存されています。機種変更やブラウザのデータ削除に備えて、月に1回くらい書き出してください。</div>
    <div class="small mt8">最後のバックアップ：<strong class="mono">${lb ? `${dateLabel(lb)}（${diffDays(lb, t)}日前）` : 'まだありません'}</strong></div>
    <div class="btn-row mt16"><button class="btn btn-primary" data-action="export">書き出す</button><button class="btn btn-ghost" data-action="import">読み込む</button></div></div>`));
  html += section('お試し', 'SAMPLE', card(`<div class="card-pad"><div class="small muted">美容院・トイレ掃除・朝食のローテーションなどの例を入れて、動きを確かめられます。今のデータは置き換わります。</div><button class="btn btn-ghost btn-block mt16" data-action="load-sample">サンプルデータを入れる</button></div>`));
  html += section('データ', 'DATA', card(`<div class="card-pad"><button class="btn btn-danger btn-block" data-action="reset-all">すべてのデータを削除</button></div>`));
  html += section('このアプリについて', 'ABOUT', card(`
    <div class="kv"><span class="k">日付の切り替え</span><span class="v mono">${pad(DAY_BOUNDARY_HOUR)}:00</span></div>
    <div class="kv"><span class="k">保存場所</span><span class="v">この端末のブラウザ内</span></div>
    <div class="kv"><span class="k">項目数</span><span class="v mono">${state.items.length} / 記録 ${state.records.length}</span></div>
    <div class="kv"><span class="k">バージョン</span><span class="v mono">${APP_VERSION}</span></div>`),
    { note: 'iPhoneでは、Chromeの共有ボタン →「ホーム画面に追加」で追加し、ホーム画面のアイコンから開いて使ってください。' });
  return html;
}

/* ===== シート（下から出るパネル）とトースト ===== */
let sheetCtx = null;
function openSheet(html, ctx = null) {
  sheetCtx = ctx;
  $('#sheet-root').innerHTML = `<div class="sheet-backdrop" data-action="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
}
function closeSheet() { $('#sheet-root').innerHTML = ''; sheetCtx = null; }
function openConfirm({ title, message, okLabel, danger, onOk }) {
  openSheet(`<h2>${esc(title)}</h2><p>${message}</p>
    <button class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-block" data-action="confirm-ok">${esc(okLabel)}</button>
    <button class="btn btn-soft btn-block" data-action="close-sheet">キャンセル</button>`, { onOk });
}
function openNotice(title, message) {
  openSheet(`<h2>${esc(title)}</h2><p>${message}</p><button class="btn btn-primary btn-block" data-action="close-sheet">OK</button>`);
}

let toastTimer = null;
function toast(msg, undo) {
  clearTimeout(toastTimer);
  const root = $('#toast-root');
  root.innerHTML = `<div class="toast" role="status"><span class="msg">${esc(msg)}</span>${undo ? '<button data-action="toast-undo">取り消す</button>' : ''}</div>`;
  root._undo = undo || null;
  toastTimer = setTimeout(() => { root.innerHTML = ''; root._undo = null; }, undo ? 5000 : 2500);
}

/* ===== バックアップ ===== */
async function exportBackup() {
  const data = JSON.stringify({ app: 'routine-app', version: 2, exportedAt: new Date().toISOString(), state }, null, 2);
  const name = `routine-backup-${today().replace(/-/g, '')}.json`;
  const file = new File([data], name, { type: 'application/json' });
  const mark = () => { state.meta.lastBackup = today(); save(); render(); toast('バックアップを書き出しました'); };
  if (isIOS() && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); mark(); }
    catch (e) { if (e.name !== 'AbortError') toast('書き出しに失敗しました'); }
    return;
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  mark();
}
function importBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const obj = JSON.parse(reader.result);
      const s = normalizeState(obj && obj.state);
      if (!s) throw new Error('format');
      openConfirm({
        title: 'バックアップを読み込みますか？',
        message: `項目 ${s.items.length}件・記録 ${s.records.length}件のデータで、今のデータを<strong>置き換えます</strong>。`,
        okLabel: '読み込む',
        onOk: () => { state = s; save(); switchTab('home'); toast('読み込みました'); },
      });
    } catch (e) {
      toast('このファイルは読み込めませんでした');
    }
  };
  reader.readAsText(file);
}

/* ===== サンプルデータ ===== */
function buildSample() {
  const t = today();
  const items = [];
  const records = [];
  const add = (o, dones = []) => {
    const item = { id: uid(), createdAt: addDays(t, -60), startDate: addDays(t, -60), archived: false, memo: '', ...o };
    items.push(item);
    dones.forEach(date => records.push({ id: uid(), itemId: item.id, date, status: 'done', createdAt: new Date().toISOString() }));
    return item;
  };
  const week = wds => ({ freq: 'weekly', weekdays: wds, monthDay: 1 });

  add({ categoryId: 'beauty', name: '美容院', type: 'interval', interval: { n: 6, unit: 'week' }, memo: '次回は少し短めに' }, [addDays(t, -82), addDays(t, -40)]);
  add({ categoryId: 'beauty', name: '眉サロン', type: 'interval', interval: { n: 4, unit: 'week' } }, [addDays(t, -58), addDays(t, -30)]);
  add({ categoryId: 'beauty', name: '歯科検診', type: 'interval', interval: { n: 6, unit: 'month' } }, [addDays(t, -120)]);
  add({ categoryId: 'beauty', name: 'コンタクトの交換', type: 'interval', interval: { n: 2, unit: 'week' } }, [addDays(t, -14)]);

  const toilet = week([1]);
  add({ categoryId: 'house', name: 'トイレ掃除', type: 'fixed', fixed: toilet }, [prevFixed(t, toilet)]);
  const bath = week([6]);
  add({ categoryId: 'house', name: 'お風呂の排水口', type: 'fixed', fixed: bath }, [prevFixed(prevFixed(t, bath), bath)]);
  const shirt = week([0]);
  add({ categoryId: 'house', name: 'シャツのアイロン', type: 'fixed', fixed: shirt }, [prevFixed(t, shirt)]);
  add({ categoryId: 'house', name: '靴磨き', type: 'interval', interval: { n: 2, unit: 'week' } }, [addDays(t, -10)]);
  add({ categoryId: 'house', name: 'エアコンのフィルター', type: 'interval', interval: { n: 3, unit: 'month' } }, [addDays(t, -80)]);

  // 友人・家族は「会う」ではなく「日程調整」を項目にする（ドタキャンされたら未完了に戻す）
  add({ categoryId: 'people', name: '実家に帰る日を決める', type: 'interval', interval: { n: 6, unit: 'month' } }, [addDays(t, -178)]);
  add({ categoryId: 'people', name: 'Aさんと日程調整', type: 'interval', interval: { n: 1, unit: 'month' } }, [addDays(t, -50), addDays(t, -27)]);
  add({ categoryId: 'people', name: 'Bさんと日程調整', type: 'interval', interval: { n: 2, unit: 'week' } }, [addDays(t, -19)]);
  add({ categoryId: 'people', name: '大学の友人と日程調整', type: 'interval', interval: { n: 3, unit: 'month' } }, [addDays(t, -30)]);

  const mp = ['オートミール＋ヨーグルト', '納豆ご飯＋味噌汁', '食パン＋ゆで卵'].map(name => ({ id: uid(), name }));
  const np = ['鶏むね肉のサラダ＋玄米', '鮭の弁当', '豆腐とブロッコリー＋玄米', 'サバ缶定食'].map(name => ({ id: uid(), name }));
  const start = addDays(t, -10);
  const breakfast = add({ categoryId: 'meal', name: '朝食', type: 'rotation', slot: 'morning', startDate: start, rotation: { patterns: mp, anchorDate: start, anchorPatternId: mp[0].id } });
  const dinner = add({ categoryId: 'meal', name: '夕食', type: 'rotation', slot: 'night', startDate: start, rotation: { patterns: np, anchorDate: start, anchorPatternId: np[0].id } });
  add({ categoryId: 'meal', name: 'サプリ（朝）', type: 'daily', slot: 'morning', startDate: start });
  add({ categoryId: 'meal', name: 'サプリ（夜）', type: 'daily', slot: 'night', startDate: start });
  const skip = (item, date, reason) => records.push({ id: uid(), itemId: item.id, date, status: 'skip', reason, createdAt: new Date().toISOString() });
  skip(dinner, addDays(t, -3), 'event');
  skip(dinner, addDays(t, -7), 'event');
  skip(breakfast, addDays(t, -6), 'other');

  return { version: 3, categories: defaultCategories(), items, records, settings: defaultSettings(), meta: { createdAt: addDays(t, -60), lastBackup: addDays(t, -5) } };
}

/* ===== 操作 ===== */
const ACTIONS = {
  'tab': ds => switchTab(ds.tab),
  'back': () => back(),
  'open-cat': ds => go({ name: 'category', cat: ds.cat }),
  'open-item': ds => go({ name: 'item', id: ds.id }),
  'new-item': ds => go({ name: 'form', draft: newDraft(ds.cat) }),
  'edit-item': ds => { const it = itemById(ds.id); if (it) go({ name: 'form', draft: draftFromItem(it) }); },

  'new-cat': () => go({ name: 'catform', draft: newCatDraft() }),
  'edit-cat': ds => go({ name: 'catform', draft: catDraftFrom(catOf(ds.cat)) }),
  'catform-save': () => saveCatForm(),
  'cat-move': ds => {
    const list = state.categories;
    const i = catIndex(ds.cat);
    const j = i + Number(ds.d);
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    save();
    render();
  },
  'delete-cat': ds => {
    const c = catOf(ds.cat);
    const n = itemCountOf(c.id);
    if (n) {
      return openNotice('まだ項目があります', `「${esc(c.name)}」には項目が${n}件あります（お休み中を含む）。各項目の「編集」で別のカテゴリに移すか、削除してから、カテゴリを削除してください。`);
    }
    openConfirm({
      title: `「${c.name}」を削除しますか？`, message: 'このカテゴリには項目がないので、削除しても記録は消えません。', okLabel: '削除する', danger: true,
      onOk: () => { state.categories = state.categories.filter(x => x.id !== c.id); save(); back(); toast('カテゴリを削除しました'); },
    });
  },

  'set-soon': ds => { state.settings.soon = ds.key; save(); render(); toast(`近日を「${soonOption().label}」にしました`); },
  'undo-last': ds => {
    const it = itemById(ds.id);
    if (!it) return;
    const recs = state.records.filter(r => r.itemId === it.id && r.status === 'done')
      .sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1));
    const last = recs[recs.length - 1];
    if (!last) return;
    openConfirm({
      title: '未完了に戻しますか？',
      message: `${dateLabel(last.date)}の記録を取り消して、「${esc(it.name)}」を未完了に戻します。次回の予定は前の状態に戻ります。`,
      okLabel: '未完了に戻す',
      onOk: () => { removeRecord(last.id); render(); const st = manualStatus(it, today()); toast(`未完了に戻しました（${relLabel(st.days)}）`); },
    });
  },
  'complete': ds => { const it = itemById(ds.id); if (it) completeItem(it, today()); },
  'record-date': ds => {
    const it = itemById(ds.id);
    if (!it) return;
    openSheet(`<h2>日付を指定して記録</h2><p>記録し忘れた日を後から入れられます。次回はこの日から計算し直します。</p>
      <div class="field"><input class="input" type="date" id="record-date-input" value="${today()}" max="${today()}"></div>
      <button class="btn btn-primary btn-block" data-action="record-date-save">記録する</button>
      <button class="btn btn-soft btn-block" data-action="close-sheet">キャンセル</button>`, { itemId: it.id });
  },
  'record-date-save': () => {
    const it = itemById(sheetCtx && sheetCtx.itemId);
    const date = $('#record-date-input').value;
    if (!it || !date) return;
    closeSheet();
    completeItem(it, date > today() ? today() : date);
  },

  'skip': ds => {
    const it = itemById(ds.id);
    if (!it) return;
    openSheet(`<h2>スキップの理由</h2><p>${dateLabel(ds.date)}・${esc(it.name)}。スキップすると順番は進みません。</p>
      <button class="btn btn-primary btn-block" data-action="skip-reason" data-reason="event">${SKIP_REASONS.event}</button>
      <button class="btn btn-ghost btn-block" data-action="skip-reason" data-reason="other">${SKIP_REASONS.other}</button>
      <button class="btn btn-soft btn-block" data-action="close-sheet">キャンセル</button>`, { itemId: it.id, date: ds.date });
  },
  'skip-reason': ds => {
    const it = itemById(sheetCtx && sheetCtx.itemId);
    if (!it) return;
    setSkip(it, sheetCtx.date, ds.reason);
    closeSheet();
    toast('スキップしました');
    render();
  },
  'unskip': ds => { const it = itemById(ds.id); if (it) { clearSkip(it, ds.date); toast('スキップを取り消しました'); render(); } },
  'period-skip': ds => {
    const foods = activeItems().filter(isFood).sort(bySlot);
    if (!foods.length) return toast('食事の項目がありません');
    const t = today();
    openSheet(`<h2>期間でまとめてスキップ</h2><p>旅行などで食べない期間をまとめて記録します。未来の日付も入れられます。</p>
      <div class="field inline"><input class="input" style="width:auto;flex:1;min-width:0" type="date" id="ps-from" value="${t}"><span class="muted">〜</span><input class="input" style="width:auto;flex:1;min-width:0" type="date" id="ps-to" value="${addDays(t, 2)}"></div>
      <div class="field">${foods.map(f => `<label class="check-row"><input type="checkbox" class="ps-item" value="${f.id}" ${!ds.id || ds.id === f.id ? 'checked' : ''}><span>${slotName(f.slot)}｜${esc(f.name)}</span></label>`).join('')}</div>
      <div class="field"><label class="form-label">理由</label><select class="select" id="ps-reason"><option value="event">${SKIP_REASONS.event}</option><option value="other">${SKIP_REASONS.other}</option></select></div>
      <button class="btn btn-primary btn-block" data-action="period-skip-save">スキップを記録</button>
      <button class="btn btn-soft btn-block" data-action="close-sheet">キャンセル</button>`);
  },
  'period-skip-save': () => {
    const from = $('#ps-from').value;
    const to = $('#ps-to').value;
    const reason = $('#ps-reason').value;
    const ids = [...document.querySelectorAll('.ps-item:checked')].map(el => el.value);
    if (!from || !to || to < from) return toast('期間を正しく入力してください');
    if (!ids.length) return toast('対象を1つ以上選んでください');
    if (diffDays(from, to) > 90) return toast('一度に指定できるのは90日までです');
    let n = 0;
    for (const id of ids) {
      const it = itemById(id);
      for (let d = from; d <= to; d = addDays(d, 1)) { if (d >= it.startDate) { setSkip(it, d, reason); n++; } }
    }
    closeSheet();
    toast(`${n}件のスキップを記録しました`);
    render();
  },

  'delete-record': ds => {
    const r = state.records.find(x => x.id === ds.rid);
    if (!r) return;
    openConfirm({ title: 'この記録を削除しますか？', message: `${dateLabel(r.date)}の記録を削除します。`, okLabel: '削除する', danger: true, onOk: () => { removeRecord(r.id); render(); toast('記録を削除しました'); } });
  },
  'archive-item': ds => { const it = itemById(ds.id); if (it) { archiveItem(it); toast(`「${it.name}」をお休みにしました`); render(); } },
  'resume-item': ds => { const it = itemById(ds.id); if (it) { resumeItem(it); toast(`「${it.name}」を再開しました`); render(); } },
  'delete-item': ds => {
    const it = itemById(ds.id);
    if (!it) return;
    const n = state.records.filter(r => r.itemId === it.id).length;
    openConfirm({ title: `「${it.name}」を削除しますか？`, message: `記録 ${n}件も一緒に削除され、元に戻せません。記録を残したい場合は「お休みにする」を使ってください。`, okLabel: '削除する', danger: true, onOk: () => { deleteItem(it); back(); toast('削除しました'); } });
  },

  'draft-set': ds => {
    const v = current();
    v.draft[ds.key] = ds.value;
    render();
  },
  'draft-wd': ds => {
    const d = current().draft;
    const w = Number(ds.w);
    d.weekdays = d.weekdays.includes(w) ? d.weekdays.filter(x => x !== w) : [...d.weekdays, w];
    render();
  },
  'draft-pat-add': () => { current().draft.patterns.push({ id: uid(), name: '' }); render(); const inputs = document.querySelectorAll('[data-pattern-index]'); if (inputs.length) inputs[inputs.length - 1].focus(); },
  'draft-pat-del': ds => { const p = current().draft.patterns; p.splice(Number(ds.i), 1); if (!p.length) p.push({ id: uid(), name: '' }); render(); },
  'draft-pat-up': ds => { const p = current().draft.patterns; const i = Number(ds.i); if (i > 0) { [p[i - 1], p[i]] = [p[i], p[i - 1]]; render(); } },
  'draft-pat-down': ds => { const p = current().draft.patterns; const i = Number(ds.i); if (i < p.length - 1) { [p[i + 1], p[i]] = [p[i], p[i + 1]]; render(); } },
  'form-save': () => saveForm(),

  'cal-select': ds => { current().sel = ds.date; if (ds.date.slice(0, 7) !== current().ym) current().ym = ds.date.slice(0, 7); render(); },
  'cal-move': ds => { const v = current(); v.ym = addMonths(`${v.ym}-01`, Number(ds.d)).slice(0, 7); render(); },
  'cal-today': () => { const v = current(); const t = today(); v.ym = t.slice(0, 7); v.sel = t; render(); },

  'export': () => exportBackup(),
  'import': () => $('#import-file').click(),
  'load-sample': () => {
    const apply = () => { state = buildSample(); save(); switchTab('home'); toast('サンプルデータを入れました'); };
    if (state.items.length) openConfirm({ title: 'サンプルデータを入れますか？', message: '今のデータは<strong>すべて置き換わります</strong>（カテゴリも初期状態に戻ります）。', okLabel: '置き換える', danger: true, onOk: apply });
    else apply();
  },
  'reset-all': () => openConfirm({
    title: 'すべてのデータを削除しますか？', message: '項目・記録・追加したカテゴリがすべて消え、元に戻せません。先にバックアップを書き出しておくことをおすすめします。', okLabel: 'すべて削除する', danger: true,
    onOk: () => { state = defaultState(); save(); switchTab('home'); toast('すべてのデータを削除しました'); },
  }),

  'close-sheet': () => closeSheet(),
  'confirm-ok': () => { const fn = sheetCtx && sheetCtx.onOk; closeSheet(); if (fn) fn(); },
  'toast-undo': () => { const root = $('#toast-root'); const fn = root._undo; root.innerHTML = ''; root._undo = null; if (fn) fn(); },
};

const isFormView = v => v.name === 'form' || v.name === 'catform';
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action];
  if (!fn) return;
  e.preventDefault();
  fn(el.dataset, el, e);
});
document.addEventListener('input', e => {
  const v = current();
  if (!isFormView(v)) return;
  const el = e.target;
  if (el.dataset.field && el.dataset.rerender === undefined) v.draft[el.dataset.field] = el.value;
  if (el.id === 'done-label') { // 入力に合わせて候補ボタンの選択表示だけ更新
    document.querySelectorAll('.chips button').forEach(b => b.classList.toggle('on', b.dataset.value === el.value.trim()));
  }
  if (el.dataset.patternIndex !== undefined) {
    const p = v.draft.patterns[Number(el.dataset.patternIndex)];
    if (p) p.name = el.value;
    const sel = $('#today-pattern'); // 画面全体を描き直さずに選択肢だけ更新（入力中のフォーカスを保つ）
    if (sel) sel.innerHTML = todayPatternOptions(v.draft);
  }
});
document.addEventListener('change', e => {
  const v = current();
  const el = e.target;
  if (el.id === 'import-file') {
    if (el.files && el.files[0]) importBackup(el.files[0]);
    el.value = '';
    return;
  }
  if (!isFormView(v)) return;
  if (el.dataset.field) v.draft[el.dataset.field] = el.value;
  if (el.dataset.rerender !== undefined) {
    const c = catOf(v.draft.categoryId);
    if (!typesOf(c).includes(v.draft.type)) v.draft.type = typesOf(c)[0];
    render();
  }
});

/* ===== 起動 ===== */
let lastToday = today();
function refreshIfDayChanged() {
  if (today() !== lastToday) { lastToday = today(); render(); }
}
setInterval(refreshIfDayChanged, 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshIfDayChanged(); });

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
render();
