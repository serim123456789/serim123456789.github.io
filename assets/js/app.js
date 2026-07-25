/* =========================================================
   My Home — 개인 홈페이지
   소개 · 관계 · 디데이 · 일정/체크리스트 · 달력 연동
   저장소: localStorage (서버 없음)
   ========================================================= */
(() => {
'use strict';

const KEY = 'myhome.v1';
const THEME_KEY = 'myhome.theme';
const CATS = ['할일', '약속', '공부', '기념일', '건강'];

/* ---------- 유틸 ---------- */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const pad = n => String(n).padStart(2, '0');
const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => fmt(new Date());
const dayDiff = (a, b) => Math.round((parseD(a) - parseD(b)) / 86400000);
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return fmt(d); };
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const korDate = s => { const d = parseD(s); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`; };
const shortDate = s => { const d = parseD(s); return `${d.getMonth() + 1}.${d.getDate()} (${DOW[d.getDay()]})`; };
const hhmm = t => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${pad(m)}`;
};
/* 이번 주(일~토) 범위 */
const weekRange = s => { const d = parseD(s); const st = addDays(s, -d.getDay()); return [st, addDays(st, 6)]; };
/* 매년 반복 날짜의 다음(또는 오늘) 발생일 */
function nextYearly(dateStr) {
  const t = parseD(dateStr), now = parseD(today());
  let c = new Date(now.getFullYear(), t.getMonth(), t.getDate());
  if (c < now) c = new Date(now.getFullYear() + 1, t.getMonth(), t.getDate());
  return fmt(c);
}
function ddayText(n) { return n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `D+${-n}`; }

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('is-on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('is-on'), 2400);
}

/* ---------- 상태 ---------- */
const seed = () => ({
  profile: { name: '', tagline: '', bio: '', photo: '', insta: '', email: '', site: '' },
  relations: [],
  ddays: [],
  events: [],
  _seeded: false
});

let state = load();
let view = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: today(), scope: 'day' };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return firstRun();
    const s = { ...seed(), ...JSON.parse(raw) };
    s.profile = { ...seed().profile, ...(s.profile || {}) };
    ['relations', 'ddays', 'events'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
    return s;
  } catch (e) {
    console.warn('저장된 데이터를 읽지 못했습니다.', e);
    return seed();
  }
}

/* 처음 방문했을 때 보여줄 예시 데이터 (자유롭게 지우고 쓰세요) */
function firstRun() {
  const s = seed();
  s._seeded = true;
  s.profile = {
    name: '서림', tagline: '기록하고 만드는 걸 좋아하는 사람',
    bio: '작은 것도 기록해 두면 언젠가 이야기가 된다고 믿어요.\n요즘은 웹사이트 만드는 법을 배우고 있습니다.',
    photo: '', insta: '', email: '', site: ''
  };
  s.ddays = [
    { id: uid(), emoji: '🎂', title: '내 생일', date: nextYearly(`${new Date().getFullYear()}-05-14`), yearly: true },
    { id: uid(), emoji: '🎯', title: '다음 목표일', date: addDays(today(), 30), yearly: false }
  ];
  s.relations = [
    { id: uid(), name: '가족', relation: '가족', since: '', sinceLabel: '', memo: '언제나 내 편', photo: '' },
    { id: uid(), name: '단짝 친구', relation: '친구', since: addDays(today(), -365), sinceLabel: '친구가 된 날', memo: '웃음이 제일 잘 통하는 사이', photo: '' }
  ];
  s.events = [
    { id: uid(), title: '내 홈페이지 사진 넣기', date: today(), time: '', cat: '할일', place: '', memo: '프로필과 관계 카드에 사진을 올려보기', done: false },
    { id: uid(), title: '이번 주 계획 세우기', date: today(), time: '20:00', cat: '공부', place: '', memo: '', done: false },
    { id: uid(), title: '친구와 약속', date: addDays(today(), 3), time: '14:00', cat: '약속', place: '카페', memo: '', done: false }
  ];
  return s;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    toast('저장 공간이 가득 찼어요. 사진 수를 줄여 주세요.');
    console.error(e);
  }
}

/* ---------- 이미지: 축소 후 dataURL ---------- */
function readImage(file, max = 720) {
  return new Promise((res, rej) => {
    if (!file || !file.type.startsWith('image/')) return rej(new Error('이미지가 아닙니다'));
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const img = new Image();
      img.onerror = rej;
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * r)), h = Math.max(1, Math.round(img.height * r));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function paintAvatar(el, photo, name) {
  el.dataset.has = photo ? '1' : '0';
  el.innerHTML = photo
    ? `<img src="${photo}" alt="${esc(name || '사진')}">`
    : `<span class="avatar__fallback">${esc((name || '?').trim().charAt(0) || '?')}</span>`;
}

/* =========================================================
   렌더 — 프로필
   ========================================================= */
function renderProfile() {
  const p = state.profile;
  const name = p.name || '이름을 입력해 주세요';
  $('#profileName').textContent = name;
  $('#profileTagline').textContent = p.tagline || '한 줄 소개를 적어보세요';
  $('#profileBio').textContent = p.bio || '';
  $('#profileGreeting').textContent = p.name ? `안녕하세요, ${p.name}입니다 👋` : '안녕하세요 👋';
  const label = p.name ? `${p.name}의 홈` : 'My Home';
  $('#brandName').textContent = label;
  $('#footName').textContent = label;
  document.title = p.name ? `${p.name}의 홈 · My Home` : 'My Home';
  paintAvatar($('#profilePhoto'), p.photo, p.name);

  const links = [];
  if (p.insta) {
    const id = p.insta.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '');
    links.push(`<li><a href="https://instagram.com/${encodeURIComponent(id)}" target="_blank" rel="noopener">📷 @${esc(id)}</a></li>`);
  }
  if (p.email) links.push(`<li><a href="mailto:${esc(p.email)}">✉️ ${esc(p.email)}</a></li>`);
  if (p.site) {
    const u = /^https?:\/\//.test(p.site) ? p.site : 'https://' + p.site;
    links.push(`<li><a href="${esc(u)}" target="_blank" rel="noopener">🔗 ${esc(u.replace(/^https?:\/\//, ''))}</a></li>`);
  }
  $('#profileLinks').innerHTML = links.join('');
}

/* =========================================================
   렌더 — 디데이
   ========================================================= */
function ddayOf(d) {
  const target = d.yearly ? nextYearly(d.date) : d.date;
  return { target, n: dayDiff(target, today()) };
}
function renderDdays() {
  const list = state.ddays
    .map(d => ({ d, ...ddayOf(d) }))
    .sort((a, b) => (a.n < 0) - (b.n < 0) || Math.abs(a.n) - Math.abs(b.n));

  $('#ddayEmpty').hidden = list.length > 0;
  $('#ddayList').innerHTML = list.map(({ d, target, n }) => {
    let extra = korDate(target);
    if (d.yearly) {
      const yrs = parseD(target).getFullYear() - parseD(d.date).getFullYear();
      if (yrs > 0) extra += ` · ${yrs}주년`;
    }
    const cls = n === 0 ? 'is-today' : n < 0 ? 'is-past' : '';
    return `<li><button class="dday ${cls}" data-edit="dday" data-id="${d.id}">
      <span class="dday__emoji">${esc(d.emoji || '📌')}</span>
      <span class="dday__title">${esc(d.title)}</span>
      <span class="dday__num">${ddayText(n)}</span>
      <span class="dday__date">${esc(extra)}</span>
    </button></li>`;
  }).join('');
}

/* =========================================================
   렌더 — 관계
   ========================================================= */
function renderPeople() {
  const list = state.relations;
  $('#peopleEmpty').hidden = list.length > 0;
  $('#peopleList').innerHTML = list.map(r => {
    let days = '';
    if (r.since) {
      const n = dayDiff(today(), r.since) + 1;         // 한국식: 만난 날을 1일로
      const anni = nextYearly(r.since);
      const left = dayDiff(anni, today());
      const label = r.sinceLabel || '함께한 날';
      days = `${esc(label)} <b>${n.toLocaleString('ko-KR')}일</b>`;
      if (n > 0 && n % 100 === 0) {
        days += ` · 오늘이 ${n}일! 🎉`;                   // 100일 단위 기념일
      } else if (n > 0) {
        const nextMs = (Math.floor(n / 100) + 1) * 100;  // 다음 100일 단위
        days += ` · ${nextMs}일까지 ${nextMs - n}일`;
      }
      days += ` · 기념일 ${ddayText(left)}`;
    }
    return `<li><button class="person" data-edit="relation" data-id="${r.id}">
      <span class="avatar avatar--sm" data-has="0"></span>
      <span class="person__body">
        <span class="person__name">${esc(r.name)}${r.relation ? `<span class="person__rel">${esc(r.relation)}</span>` : ''}</span>
        ${r.memo ? `<span class="person__memo">${esc(r.memo)}</span>` : ''}
        ${days ? `<span class="person__days">${days}</span>` : ''}
      </span>
    </button></li>`;
  }).join('');

  // 아바타는 innerHTML 후 개별 주입 (이미지 dataURL 안전)
  $$('#peopleList .person').forEach((btn, i) => {
    const r = list.find(x => x.id === btn.dataset.id) || list[i];
    if (r) paintAvatar($('.avatar', btn), r.photo, r.name);
  });
}

/* =========================================================
   일정 / 달력 연결
   ========================================================= */
const sortEv = (a, b) => a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99');
const evOn = d => state.events.filter(e => e.date === d).sort(sortEv);

/* 해당 월에 표시할 디데이 발생(가상 항목) */
function ddayMarks(y, m) {
  const out = [];
  state.ddays.forEach(d => {
    const base = parseD(d.date);
    if (d.yearly) {
      const c = new Date(y, base.getMonth(), base.getDate());
      if (c.getMonth() === m) out.push({ date: fmt(c), title: d.title, emoji: d.emoji, dd: d });
    } else if (base.getFullYear() === y && base.getMonth() === m) {
      out.push({ date: d.date, title: d.title, emoji: d.emoji, dd: d });
    }
  });
  return out;
}

function renderCalendar() {
  const { y, m } = view;
  $('#calTitle').textContent = `${y}년 ${m + 1}월`;

  const first = new Date(y, m, 1);
  const start = addDays(fmt(first), -first.getDay());
  // 앞뒤 달 칸에도 기념일 점이 보이도록 인접 3개월분을 모은다
  const marks = [
    ...ddayMarks(m === 0 ? y - 1 : y, (m + 11) % 12),
    ...ddayMarks(y, m),
    ...ddayMarks(m === 11 ? y + 1 : y, (m + 1) % 12)
  ];
  const cells = [];

  for (let i = 0; i < 42; i++) {
    const ds = addDays(start, i);
    const d = parseD(ds);
    const out = d.getMonth() !== m;
    if (i >= 35 && out) break;                       // 6주째가 전부 다음 달이면 생략

    const evs = evOn(ds);
    const mk = marks.filter(x => x.date === ds);
    const dots = [...mk.map(() => '기념일'), ...evs.map(e => e.cat || '할일')].slice(0, 4);
    const allDone = evs.length > 0 && evs.every(e => e.done);
    const cls = [
      'day',
      out ? 'day--out' : '',
      d.getDay() === 0 ? 'day--sun' : d.getDay() === 6 ? 'day--sat' : '',
      ds === today() ? 'day--today' : '',
      ds === view.sel ? 'day--sel' : '',
      allDone ? 'day--done' : ''
    ].filter(Boolean).join(' ');

    const titles = [...mk.map(x => `${x.emoji || '📌'} ${x.title}`), ...evs.map(e => e.title)].join(', ');
    cells.push(`<button class="${cls}" data-date="${ds}"
        aria-label="${d.getMonth() + 1}월 ${d.getDate()}일${titles ? ' — ' + esc(titles) : ''}"
        ${ds === view.sel ? 'aria-current="date"' : ''}
        ${titles ? `title="${esc(titles)}"` : ''}>
      <span class="day__num">${d.getDate()}</span>
      <span class="day__dots">${dots.map(c => `<i class="d-${c}"></i>`).join('')}</span>
    </button>`);
  }
  $('#calGrid').innerHTML = cells.join('');
}

/* 범위에 맞는 일정 모으기 */
function scopedEvents() {
  const list = [...state.events].sort(sortEv);
  const t = today();
  if (view.scope === 'day')   return list.filter(e => e.date === view.sel);
  if (view.scope === 'week')  { const [a, b] = weekRange(view.sel); return list.filter(e => e.date >= a && e.date <= b); }
  if (view.scope === 'upcoming') return list.filter(e => e.date >= t || !e.done);
  return list;
}

function renderChecklist() {
  const list = scopedEvents();
  const titles = {
    day: view.sel === today() ? '오늘의 체크리스트' : `${shortDate(view.sel)} 체크리스트`,
    week: '이번 주 체크리스트',
    upcoming: '예정된 일 · 남은 일',
    all: '전체 일정'
  };
  $('#clTitle').textContent = titles[view.scope];

  const done = list.filter(e => e.done).length;
  const pct = list.length ? Math.round(done / list.length * 100) : 0;
  $('#clBar').style.width = pct + '%';
  $('#clMeta').textContent = list.length
    ? `${list.length}개 중 ${done}개 완료 · ${pct}%`
    : '등록된 일정이 없어요';

  // 선택한 날짜의 디데이/기념일 안내 (체크 불가, 정보용)
  const fixed = view.scope === 'day'
    ? ddayMarks(parseD(view.sel).getFullYear(), parseD(view.sel).getMonth()).filter(x => x.date === view.sel)
    : [];

  $('#todoEmpty').hidden = list.length > 0 || fixed.length > 0;

  const fixedHtml = fixed.map(f => `<li class="todo__item">
      <span class="todo__check" aria-hidden="true" style="border:0">${esc(f.emoji || '📌')}</span>
      <div class="todo__body">
        <p class="todo__title">${esc(f.title)}</p>
        <p class="todo__sub"><span class="todo__fixed">디데이 · 기념일</span><span>${esc(korDate(f.date))}</span></p>
      </div>
    </li>`).join('');

  const itemsHtml = list.map(e => {
    const over = !e.done && e.date < today();
    return `<li class="todo__item ${e.done ? 'is-done' : ''} ${over ? 'is-over' : ''}">
      <input class="todo__check" type="checkbox" data-toggle="${e.id}" ${e.done ? 'checked' : ''}
             aria-label="${esc(e.title)} 완료 표시">
      <div class="todo__body">
        <p class="todo__title">${esc(e.title)}</p>
        <p class="todo__sub">
          <span class="tag tag-${esc(e.cat || '할일')}">${esc(e.cat === '공부' ? '공부·일' : (e.cat || '할일'))}</span>
          <span>${esc(view.scope === 'day' ? (hhmm(e.time) || '하루 종일') : shortDate(e.date) + (e.time ? ' ' + hhmm(e.time) : ''))}</span>
          ${e.place ? `<span>📍 ${esc(e.place)}</span>` : ''}
          ${over ? '<span class="todo__over">지난 일정</span>' : ''}
        </p>
        ${e.memo ? `<p class="todo__note">${esc(e.memo)}</p>` : ''}
      </div>
      <span class="todo__acts">
        <button class="mini" data-gcal="${e.id}" title="Google 캘린더에 추가" aria-label="Google 캘린더에 추가">📅</button>
        <button class="mini" data-edit="event" data-id="${e.id}" title="수정" aria-label="수정">✏️</button>
      </span>
    </li>`;
  }).join('');

  $('#todoList').innerHTML = fixedHtml + itemsHtml;
}

function renderToday() {
  const t = today();
  $('#todayDate').textContent = korDate(t);
  const list = evOn(t);
  const done = list.filter(e => e.done).length;
  const pct = list.length ? Math.round(done / list.length * 100) : 0;
  $('#todayRing').style.setProperty('--pct', pct);
  $('#todayPct').textContent = pct;
  $('#todaySummary').textContent = list.length
    ? `일정 ${list.length}개 중 ${done}개 완료`
    : '오늘 등록된 일정이 없어요.';

  const next = list.find(e => !e.done) || state.events.filter(e => e.date > t).sort(sortEv)[0];
  $('#nextUp').textContent = next
    ? (next.date === t ? `다음: ${next.title}${next.time ? ' · ' + hhmm(next.time) : ''}` : `다가오는 일정: ${shortDate(next.date)} ${next.title}`)
    : '';
}

function renderAll() {
  renderProfile(); renderDdays(); renderPeople();
  renderCalendar(); renderChecklist(); renderToday();
}

/* =========================================================
   달력 파일(.ics) / Google 캘린더 연동
   ========================================================= */
const icsEsc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const stampNow = () => {
  const d = new Date();
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
};
/* 시작 시각 +1시간 → { date:'YYYY-MM-DD', hm:'HHMMSS' } (자정 넘김 처리) */
function plusHour(dateStr, t) {
  const [h, m] = t.split(':').map(Number);
  const over = h + 1 >= 24;
  return { date: over ? addDays(dateStr, 1) : dateStr, hm: `${pad((h + 1) % 24)}${pad(m)}00` };
}
const icsDT = (dateStr, hm) => `${dateStr.replace(/-/g, '')}T${hm}`;

function buildICS(events, ddays) {
  const st = stampNow();
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//My Home//KR', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', `X-WR-CALNAME:${icsEsc((state.profile.name || 'My') + ' 홈 일정')}`];

  events.forEach(e => {
    const d = e.date.replace(/-/g, '');
    L.push('BEGIN:VEVENT', `UID:ev-${e.id}@myhome`, `DTSTAMP:${st}`);
    if (e.time) {
      const end = plusHour(e.date, e.time);
      L.push(`DTSTART:${d}T${e.time.replace(':', '')}00`);
      L.push(`DTEND:${icsDT(end.date, end.hm)}`);
    } else {
      L.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDays(e.date, 1).replace(/-/g, '')}`);
    }
    L.push(`SUMMARY:${icsEsc((e.done ? '✔ ' : '') + e.title)}`);
    if (e.place) L.push(`LOCATION:${icsEsc(e.place)}`);
    const desc = [e.memo, e.cat ? `분류: ${e.cat}` : ''].filter(Boolean).join('\n');
    if (desc) L.push(`DESCRIPTION:${icsEsc(desc)}`);
    L.push(`CATEGORIES:${icsEsc(e.cat || '할일')}`, 'END:VEVENT');
  });

  (ddays || []).forEach(d => {
    const ds = d.date.replace(/-/g, '');
    L.push('BEGIN:VEVENT', `UID:dd-${d.id}@myhome`, `DTSTAMP:${st}`,
      `DTSTART;VALUE=DATE:${ds}`, `DTEND;VALUE=DATE:${addDays(d.date, 1).replace(/-/g, '')}`);
    if (d.yearly) L.push('RRULE:FREQ=YEARLY');
    L.push(`SUMMARY:${icsEsc(`${d.emoji || '📌'} ${d.title}`)}`, 'CATEGORIES:기념일',
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(d.title + ' 하루 전')}`, 'END:VALARM',
      'END:VEVENT');
  });

  L.push('END:VCALENDAR');
  return L.join('\r\n');
}

function download(name, text, type = 'text/calendar;charset=utf-8') {
  // .ics \uB294 \uC77C\uBD80 \uCE98\uB9B0\uB354 \uC571\uC758 \uD55C\uAE00 \uC778\uC2DD\uC744 \uC704\uD574 BOM \uC744 \uBD99\uC774\uACE0, JSON \uC740 \uBD99\uC774\uC9C0 \uC54A\uB294\uB2E4
  const body = type.startsWith('text/calendar') ? '\uFEFF' + text : text;
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function gcalUrl(e) {
  const d = e.date.replace(/-/g, '');
  let dates;
  if (e.time) {
    const end = plusHour(e.date, e.time);
    dates = `${d}T${e.time.replace(':', '')}00/${icsDT(end.date, end.hm)}`;
  } else {
    dates = `${d}/${addDays(e.date, 1).replace(/-/g, '')}`;
  }
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: e.title, dates,
    details: [e.memo, e.cat ? `분류: ${e.cat}` : '', '— My Home에서 보냄'].filter(Boolean).join('\n'),
    location: e.place || ''
  });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}

/* =========================================================
   다이얼로그
   ========================================================= */
let relPhotoTmp = '';

function openDialog(kind, id) {
  const dlg = $(`#dlg-${kind}`), form = $(`#form-${kind}`);
  form.reset();
  // form.name / form.id / form.title 은 DOM 고유 속성과 충돌하므로 항상 elements 로 접근
  const F = form.elements;
  const set = (k, v) => { if (F[k]) F[k].value = v ?? ''; };
  const delBtn = $('[data-role=del]', form);
  if (delBtn) delBtn.hidden = !id;

  if (kind === 'profile') {
    const p = state.profile;
    ['name', 'tagline', 'bio', 'insta', 'email', 'site'].forEach(k => set(k, p[k]));
  }
  if (kind === 'relation') {
    const r = state.relations.find(x => x.id === id);
    $('.dlg__title', form).textContent = r ? '인물 수정' : '인물 추가';
    relPhotoTmp = r?.photo || '';
    set('id', r?.id);
    ['name', 'relation', 'since', 'sinceLabel', 'memo'].forEach(k => set(k, r?.[k]));
    paintAvatar($('#relPreview'), relPhotoTmp, r?.name);
  }
  if (kind === 'dday') {
    const d = state.ddays.find(x => x.id === id);
    $('.dlg__title', form).textContent = d ? '디데이 수정' : '디데이 추가';
    set('id', d?.id);
    set('emoji', d?.emoji);
    set('title', d?.title);
    set('date', d?.date || today());
    F.yearly.checked = !!d?.yearly;
  }
  if (kind === 'event') {
    const e = state.events.find(x => x.id === id);
    $('.dlg__title', form).textContent = e ? '일정 수정' : '일정 추가';
    set('id', e?.id);
    set('title', e?.title);
    set('date', e?.date || view.sel || today());
    set('time', e?.time);
    set('cat', e?.cat || '할일');
    set('place', e?.place);
    set('memo', e?.memo);
  }
  dlg.showModal();
}

function bindForm(kind, onSave) {
  const form = $(`#form-${kind}`);
  form.addEventListener('submit', ev => {
    const action = ev.submitter?.value;
    if (action === 'cancel') return;
    const fd = new FormData(form);
    const id = fd.get('id');
    if (action === 'delete') {
      if (id && confirm('정말 삭제할까요? 되돌릴 수 없어요.')) {
        const bag = { relation: 'relations', dday: 'ddays', event: 'events' }[kind];
        state[bag] = state[bag].filter(x => x.id !== id);
        save(); renderAll(); toast('삭제했어요');
      }
      return;
    }
    onSave(fd, id);
    save(); renderAll();
  });
}

/* =========================================================
   이벤트 바인딩
   ========================================================= */
function init() {
  /* 테마 */
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;
  $('#themeToggle').addEventListener('click', () => {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const cur = document.documentElement.dataset.theme || (dark ? 'dark' : 'light');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem(THEME_KEY, next);
  });

  /* 열기 버튼 */
  document.addEventListener('click', e => {
    const open = e.target.closest('[data-open]');
    if (open) { openDialog(open.dataset.open); return; }
    const edit = e.target.closest('[data-edit]');
    if (edit) { openDialog(edit.dataset.edit, edit.dataset.id); return; }
    const day = e.target.closest('.day');
    if (day) {
      view.sel = day.dataset.date;
      const d = parseD(view.sel);
      if (d.getMonth() !== view.m) { view.y = d.getFullYear(); view.m = d.getMonth(); }
      view.scope = 'day';
      $$('.seg__btn').forEach(b => b.classList.toggle('is-on', b.dataset.scope === 'day'));
      renderCalendar(); renderChecklist();
      return;
    }
    const g = e.target.closest('[data-gcal]');
    if (g) {
      const ev = state.events.find(x => x.id === g.dataset.gcal);
      if (ev) { window.open(gcalUrl(ev), '_blank', 'noopener'); toast('Google 캘린더 창을 열었어요'); }
    }
  });

  /* 체크박스 */
  $('#todoList').addEventListener('change', e => {
    const cb = e.target.closest('[data-toggle]');
    if (!cb) return;
    const ev = state.events.find(x => x.id === cb.dataset.toggle);
    if (!ev) return;
    ev.done = cb.checked;
    save();
    renderChecklist(); renderCalendar(); renderToday();
    if (ev.done) {
      const rest = scopedEvents().filter(x => !x.done).length;
      toast(rest === 0 ? '모두 완료! 오늘 정말 잘했어요 🎉' : `완료! 남은 일 ${rest}개`);
    }
  });

  /* 달력 이동 */
  $('#calPrev').addEventListener('click', () => { if (--view.m < 0) { view.m = 11; view.y--; } renderCalendar(); });
  $('#calNext').addEventListener('click', () => { if (++view.m > 11) { view.m = 0; view.y++; } renderCalendar(); });
  $('#calToday').addEventListener('click', () => {
    const n = new Date();
    view.y = n.getFullYear(); view.m = n.getMonth(); view.sel = today();
    renderCalendar(); renderChecklist();
  });

  /* 범위 탭 */
  $$('.seg__btn').forEach(b => b.addEventListener('click', () => {
    $$('.seg__btn').forEach(x => x.classList.toggle('is-on', x === b));
    view.scope = b.dataset.scope;
    renderChecklist();
  }));

  /* 빠른 추가 */
  $('#quickAdd').addEventListener('submit', e => {
    e.preventDefault();
    const t = $('#quickText').value.trim();
    if (!t) return;
    state.events.push({ id: uid(), title: t, date: view.scope === 'day' ? view.sel : today(), time: '', cat: '할일', place: '', memo: '', done: false });
    $('#quickText').value = '';
    save(); renderAll(); toast('체크리스트에 추가했어요');
  });

  /* 사진 입력 */
  $('#profilePhotoInput').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { state.profile.photo = await readImage(f, 800); save(); renderProfile(); toast('프로필 사진을 바꿨어요'); }
    catch { toast('사진을 불러오지 못했어요'); }
    e.target.value = '';
  });
  $('#relPhotoInput').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { relPhotoTmp = await readImage(f, 480); paintAvatar($('#relPreview'), relPhotoTmp, $('#form-relation').elements.name.value); }
    catch { toast('사진을 불러오지 못했어요'); }
    e.target.value = '';
  });

  /* 폼 저장 */
  bindForm('profile', fd => {
    Object.assign(state.profile, {
      name: (fd.get('name') || '').trim(), tagline: (fd.get('tagline') || '').trim(),
      bio: (fd.get('bio') || '').trim(), insta: (fd.get('insta') || '').trim(),
      email: (fd.get('email') || '').trim(), site: (fd.get('site') || '').trim()
    });
    toast('소개를 저장했어요');
  });

  bindForm('relation', (fd, id) => {
    const item = {
      id: id || uid(),
      name: (fd.get('name') || '').trim(),
      relation: (fd.get('relation') || '').trim(),
      since: fd.get('since') || '',
      sinceLabel: (fd.get('sinceLabel') || '').trim(),
      memo: (fd.get('memo') || '').trim(),
      photo: relPhotoTmp
    };
    const i = state.relations.findIndex(x => x.id === id);
    i >= 0 ? state.relations[i] = item : state.relations.push(item);
    toast(i >= 0 ? '수정했어요' : `${item.name}을(를) 추가했어요`);
  });

  bindForm('dday', (fd, id) => {
    const item = {
      id: id || uid(),
      emoji: (fd.get('emoji') || '').trim() || '📌',
      title: (fd.get('title') || '').trim(),
      date: fd.get('date'),
      yearly: fd.get('yearly') === 'on'
    };
    const i = state.ddays.findIndex(x => x.id === id);
    i >= 0 ? state.ddays[i] = item : state.ddays.push(item);
    toast('디데이를 저장했어요');
  });

  bindForm('event', (fd, id) => {
    const prev = state.events.find(x => x.id === id);
    const item = {
      id: id || uid(),
      title: (fd.get('title') || '').trim(),
      date: fd.get('date'),
      time: fd.get('time') || '',
      cat: CATS.includes(fd.get('cat')) ? fd.get('cat') : '할일',
      place: (fd.get('place') || '').trim(),
      memo: (fd.get('memo') || '').trim(),
      done: prev ? prev.done : false
    };
    const i = state.events.findIndex(x => x.id === id);
    i >= 0 ? state.events[i] = item : state.events.push(item);
    view.sel = item.date;
    const d = parseD(item.date);
    view.y = d.getFullYear(); view.m = d.getMonth();
    toast(i >= 0 ? '일정을 수정했어요' : '일정을 달력과 체크리스트에 넣었어요');
  });

  /* 연동 */
  $('#icsAll').addEventListener('click', () => {
    if (!state.events.length && !state.ddays.length) return toast('내보낼 일정이 없어요');
    download('my-home.ics', buildICS(state.events, state.ddays));
    toast('my-home.ics 를 저장했어요');
  });
  $('#icsMonth').addEventListener('click', () => {
    const p = `${view.y}-${pad(view.m + 1)}`;
    const evs = state.events.filter(e => e.date.startsWith(p));
    const dds = state.ddays.filter(d => ddayMarks(view.y, view.m).some(x => x.dd.id === d.id));
    if (!evs.length && !dds.length) return toast('이번 달에는 일정이 없어요');
    download(`my-home-${p}.ics`, buildICS(evs, dds));
    toast(`${view.m + 1}월 일정을 저장했어요`);
  });
  $('#gcalOpen').addEventListener('click', () => window.open('https://calendar.google.com/', '_blank', 'noopener'));

  /* 백업 */
  $('#expJson').addEventListener('click', () => {
    download(`my-home-backup-${today()}.json`, JSON.stringify(state, null, 2), 'application/json');
    toast('백업 파일을 저장했어요');
  });
  $('#impJson').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const data = JSON.parse(fr.result);
        if (typeof data !== 'object' || data === null) throw new Error('형식 오류');
        if (!confirm('현재 기록을 백업 파일 내용으로 덮어씁니다. 계속할까요?')) return;
        state = { ...seed(), ...data };
        state.profile = { ...seed().profile, ...(state.profile || {}) };
        ['relations', 'ddays', 'events'].forEach(k => { if (!Array.isArray(state[k])) state[k] = []; });
        save(); renderAll(); toast('백업을 불러왔어요');
      } catch { toast('백업 파일을 읽을 수 없어요'); }
    };
    fr.readAsText(f);
    e.target.value = '';
  });
  $('#resetAll').addEventListener('click', () => {
    if (!confirm('모든 기록(사진·관계·디데이·일정)을 지웁니다. 되돌릴 수 없어요. 계속할까요?')) return;
    localStorage.removeItem(KEY);
    state = seed();
    save(); renderAll(); toast('처음 상태로 되돌렸어요');
  });

  renderAll();
  if (state._seeded) {
    state._seeded = false; save();
    setTimeout(() => toast('예시 내용이 들어 있어요. 눌러서 내 이야기로 바꿔보세요!'), 700);
  }
}

document.addEventListener('DOMContentLoaded', init);
})();
