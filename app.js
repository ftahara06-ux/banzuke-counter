'use strict';

const VER = '0.3.0';

/* ===== 機種 ===== */
const MODELS = {
  banzuke: { name: '押忍！番長番付', gLabel: '自分G数', gHint: '台のアプリの値を入力', gField: 'games' },
  otome5: { name: '戦国乙女5', gLabel: '今のG数', gHint: '前回の当たりからのG数', gField: 'curG' },
};

/* ===== マスタデータ（番長番付） ===== */
const ROLES = [
  { id: 'bell', name: 'ベル', color: '#eab308' },
  { id: 'suika', name: 'スイカ', color: '#22c55e' },
  { id: 'cherry', name: 'チェリー', color: '#ef4444' },
];
const RAINBOW = 'linear-gradient(90deg,#ef4444,#f59e0b,#eab308,#22c55e,#3b82f6,#a855f7)';
const CZ_COLORS = [
  { id: 'blue', name: '青', css: '#2563eb' },
  { id: 'yellow', name: '黄', css: '#ca8a04' },
  { id: 'green', name: '緑', css: '#16a34a' },
  { id: 'red', name: '赤', css: '#dc2626' },
  { id: 'rainbow', name: '虹', css: RAINBOW },
];
const HIT_TYPES = { cz: 'CZ', upper: '上位CZ', direct: '直撃' };
const RESULTS = { win: '当たり', lose: 'ハズレ' };
const ENDS = [
  { id: 'hiru', name: '昼', hint: 'デフォルト', color: '#0284c7' },
  { id: 'yugata', name: '夕方', hint: '偶数設定期待度UP', color: '#ea580c' },
  { id: 'sojiro', name: '宗次郎', hint: '高設定期待度UP', color: '#b91c1c' },
  { id: 'botan', name: '牡丹とサキの舎弟', hint: '設定4以上濃厚', color: '#7c3aed', confirm: { level: 4, kind: 'atleast' } },
  { id: 'mai', name: '舞衣', hint: '設定5の期待度UP', color: '#0f766e' },
  { id: 'misao', name: '操と雫', hint: '設定6濃厚', color: '#db2777', confirm: { level: 6, kind: 'exact' } },
];
const TROPHIES = [
  { id: 'copper', name: '銅', level: 2, kind: 'atleast', css: '#b87333' },
  { id: 'silver', name: '銀', level: 3, kind: 'atleast', css: '#a8b0b8' },
  { id: 'gold', name: '金', level: 4, kind: 'atleast', css: '#e0b020' },
  { id: 'thunder', name: '稲妻', level: 5, kind: 'atleast', css: '#7c3aed' },
  { id: 'rainbow', name: '虹', level: 6, kind: 'exact', css: RAINBOW },
];

/* ===== マスタデータ（戦国乙女5） ===== */
const OT_MAX_CYCLE = 6;
const OT_ZONES = [50, 100, 200, 300, 400, 500]; // 1周期目の規定ゲーム数の区切り
const OT_STAGES = { enbu: '焔舞', shien: '紫炎' };
const OT_STRAPS = [
  { id: 'goemon', name: 'ゴエモン', diff: true },
  { id: 'nobunaga', name: 'ノブナガ', diff: true },
  { id: 'hideyoshi', name: 'ヒデヨシ', diff: true },
  { id: 'kansuke', name: 'カンスケ' },
  { id: 'mitsuhide', name: 'ミツヒデ' },
  { id: 'yoshiteru', name: 'ヨシテル' },
];
const OT_STAMPS = [
  { id: 'none', name: 'なし', mark: '—', css: '#6b7280' },
  { id: 'ka', name: '可', mark: '可', css: '#2563eb', confirm: { level: 2, kind: 'atleast' } },
  { id: 'kichi', name: '吉', mark: '吉', css: '#15803d', confirm: { level: 3, kind: 'atleast' } },
  { id: 'ryo', name: '良', mark: '良', css: '#b45309', confirm: { level: 4, kind: 'atleast' } },
  { id: 'yu', name: '優', mark: '優', css: '#7c3aed', confirm: { level: 5, kind: 'atleast' } },
  { id: 'goku', name: '極', mark: '極', css: '#dc2626', confirm: { level: 6, kind: 'exact' } },
];

/* ===== ユーティリティ ===== */
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const num = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : null; };
const prob = (g, n) => (g && n ? '1/' + (g / n).toFixed(1) : '—');
const pct = (a, b) => (b ? ((a / b) * 100).toFixed(1) + '%' : '—');
const czc = (id) => CZ_COLORS.find((c) => c.id === id);
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ===== 保存（IndexedDB） ===== */
const DB = (() => {
  let dbp;
  const open = () => {
    if (!dbp) {
      dbp = new Promise((res, rej) => {
        const r = indexedDB.open('banzuke-counter', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
    }
    return dbp;
  };
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction('kv', mode);
      const req = fn(t.objectStore('kv'));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = () => rej(t.error);
    });
  };
  return {
    get: (k) => tx('readonly', (s) => s.get(k)),
    set: (k, v) => tx('readwrite', (s) => s.put(v, k)),
    del: (k) => tx('readwrite', (s) => s.delete(k)),
  };
})();

/* ===== 状態 ===== */
const emptyState = () => ({ activeId: null, sessions: [], stores: [], reasons: [], lastModel: 'banzuke' });
let S = emptyState();
let loadFailed = false; // 読み込みに失敗したときは、上書きを防ぐため保存しない
let newModel = null; // 開始画面で選んでいる機種
let odraft = null; // 戦国乙女5の入力の下書き
let editingId = null; // 過去の記録を修正中のときのID
let tab = 'play';
let pop = null;
let draft = null; // 当選入力の下書き
let cdraft = null; // 確定入力の下書き
const imgURLs = {};

const cur = () => {
  const id = editingId || S.activeId;
  return S.sessions.find((s) => s.id === id) || null;
};
const emptyEnds = () => Object.fromEntries(ENDS.map((e) => [e.id, 0]));
function newSession(model, date, store, machine) {
  return normalize({
    id: uid(), model, status: 'active', date, store, machine,
    createdAt: Date.now(), updatedAt: Date.now(),
  });
}
function normalize(s) {
  if (!MODELS[s.model]) s.model = 'banzuke'; // 機種名のない古い記録は番長番付
  s.confirms = s.confirms || [];
  if (s.model === 'otome5') {
    s.log = s.log || [];
    s.stamps = Object.assign(Object.fromEntries(OT_STAMPS.map((x) => [x.id, 0])), s.stamps || {});
    s.startG = s.startG ?? null;
    s.curG = s.curG ?? null;
    return s;
  }
  s.games = s.games ?? null;
  s.roles = Object.assign({ bell: 0, suika: 0, cherry: 0 }, s.roles || {});
  s.ends = Object.assign(emptyEnds(), s.ends || {});
  s.hits = s.hits || [];
  return s;
}
function save() {
  if (loadFailed) { toast('データを読み込めていません。開き直してください'); return; }
  const s = cur();
  if (s) s.updatedAt = Date.now();
  DB.set('state', S).catch(() => toast('保存に失敗しました'));
}
function addStore(name) {
  if (name && !S.stores.includes(name)) S.stores.unshift(name);
  S.stores = S.stores.slice(0, 30);
}

/* ===== 計算 ===== */
const confirmLabel = (c) => (c.kind === 'exact' || c.level === 6 ? `設定${c.level}` : `設定${c.level}以上`);
function strongest(s) {
  let best = null;
  for (const c of s.confirms) {
    const score = c.level * 2 + (c.kind === 'exact' ? 1 : 0);
    if (!best || score > best.score) best = { ...c, score };
  }
  return best;
}
function hitStats(s) {
  const cz = s.hits.filter((h) => h.type === 'cz');
  const up = s.hits.filter((h) => h.type === 'upper');
  const di = s.hits.filter((h) => h.type === 'direct');
  const byColor = CZ_COLORS.map((c) => {
    const a = cz.filter((h) => h.color === c.id);
    return { c, n: a.length, w: a.filter((h) => h.result === 'win').length, l: a.filter((h) => h.result === 'lose').length };
  });
  return {
    cz, up, di, byColor,
    czw: cz.filter((h) => h.result === 'win').length,
    czl: cz.filter((h) => h.result === 'lose').length,
    uw: up.filter((h) => h.result === 'win').length,
    ul: up.filter((h) => h.result === 'lose').length,
  };
}
function removeLast(s, source) {
  for (let i = s.confirms.length - 1; i >= 0; i--) {
    if (s.confirms[i].source === source) { s.confirms.splice(i, 1); return true; }
  }
  return false;
}

/* ===== 描画 ===== */
function render() { renderHeader(); renderTabs(); renderMain(); }

function renderHeader() {
  const s = cur();
  $('#sessInfo').textContent = s
    ? [MODELS[s.model].name, s.date, s.store || '店舗未入力', s.machine ? s.machine + '番台' : ''].filter(Boolean).join('  ')
    : '遊技を開始してください';
  const g = $('#gInput');
  g.disabled = !s;
  const md = MODELS[s ? s.model : 'banzuke'];
  $('#gLabel').textContent = md.gLabel;
  g.placeholder = md.gHint;
  if (document.activeElement !== g) g.value = s && s[md.gField] != null ? s[md.gField] : '';
  const b = $('#confirmBadge');
  const st = s && strongest(s);
  if (st) { b.textContent = confirmLabel(st) + '確定'; b.classList.remove('hidden'); }
  else b.classList.add('hidden');
  $('#editBanner').classList.toggle('hidden', !editingId);
}

function renderTabs() {
  document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
}

function renderMain() {
  const s = cur();
  const m = $('#main');
  const d = $('#dock');
  if (tab === 'rec') {
    m.innerHTML = recHTML();
    d.classList.add('hidden');
  } else if (!s) {
    m.innerHTML = `<div class="empty"><p>遊技中の記録がありません。</p><button class="primary big" data-act="goRec">記録タブで遊技を始める</button></div>`;
    d.classList.add('hidden');
  } else if (tab === 'play') {
    m.innerHTML = s.model === 'otome5' ? otPlayHTML(s) : playHTML(s);
    d.innerHTML = s.model === 'otome5' ? otDockHTML(s) : dockHTML(s);
    d.classList.remove('hidden');
  } else {
    m.innerHTML = s.model === 'otome5' ? otHintHTML(s) : hintHTML(s);
    d.classList.add('hidden');
  }
  document.body.style.setProperty('--dockh', d.classList.contains('hidden') ? '0px' : d.offsetHeight + 'px');
  if (pop) {
    const el = document.querySelector(`[data-pop="${pop}"]`);
    if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    pop = null;
  }
}

/* --- 実戦タブ --- */
function dockHTML(s) {
  const hits = Object.entries(HIT_TYPES)
    .map(([k, v]) => `<button class="hb hb-${k}" data-act="hitOpen" data-type="${k}">${v}</button>`).join('');
  const roles = ROLES.map((r) => `
    <div class="rc" style="--c:${r.color}" data-pop="role-${r.id}">
      <div class="rtop"><span class="rname">${r.name}</span><span class="rprob">${prob(s.games, s.roles[r.id])}</span></div>
      <div class="rcount">${s.roles[r.id]}</div>
      <div class="rbtns">
        <button class="minus" data-act="role" data-id="${r.id}" data-d="-1" aria-label="${r.name}を1減らす">−</button>
        <button class="plus" data-act="role" data-id="${r.id}" data-d="1" aria-label="${r.name}を1増やす">＋</button>
      </div>
    </div>`).join('');
  return `<div class="hitbtns">${hits}</div><div class="roles">${roles}</div>`;
}

function playHTML(s) {
  const st = hitStats(s);
  const nc = st.cz.length, nu = st.up.length, n = nc + nu;
  let h = `<section class="sec"><h2>当選の集計</h2>
    <div class="stats3">
      <div><span>CZ</span><b>${nc}</b></div>
      <div><span>上位CZ</span><b>${nu}</b></div>
      <div><span>直撃</span><b>${st.di.length}</b></div>
    </div>
    <div class="ratio"><span>CZ : 上位CZ</span><b>${n ? `${pct(nc, n)} : ${pct(nu, n)}` : '—'}</b><small>${nu ? (nc / nu).toFixed(1) + ' : 1' : ''}</small></div>
  </section>`;

  h += `<section class="sec"><h2>CZ 色別</h2><table class="tbl">
    <thead><tr><th>色</th><th>回数</th><th>当たり</th><th>ハズレ</th><th>成功率</th></tr></thead><tbody>
    ${st.byColor.map((x) => `<tr><td><span class="chip" style="background:${x.c.css}"></span>${x.c.name}</td><td>${x.n}</td><td>${x.w}</td><td>${x.l}</td><td>${pct(x.w, x.n)}</td></tr>`).join('')}
    <tr class="total"><td>合計</td><td>${nc}</td><td>${st.czw}</td><td>${st.czl}</td><td>${pct(st.czw, nc)}</td></tr>
    </tbody></table></section>`;

  h += `<section class="sec"><h2>上位CZ</h2><div class="stats3">
    <div><span>回数</span><b>${nu}</b></div>
    <div><span>当たり</span><b>${st.uw}</b></div>
    <div><span>成功率</span><b>${pct(st.uw, nu)}</b></div>
  </div></section>`;

  const list = s.hits.map((x, i) => ({ x, i })); // 古いものが上、新しいものが下
  h += `<section class="sec"><h2>当選履歴（${s.hits.length}件）<small>タップで修正</small></h2>`;
  if (list.length) {
    h += `<ul class="hlist">${list.map(({ x, i }) => `
      <li><button class="hitem" data-act="hitEdit" data-id="${x.id}">
        <span class="hno">#${i + 1}</span>
        <span class="hg">${x.g != null ? x.g + 'G' : '—'}</span>
        <span class="htype t-${x.type}">${HIT_TYPES[x.type]}</span>
        ${x.color ? `<span><span class="chip" style="background:${czc(x.color).css}"></span>${czc(x.color).name}</span>` : ''}
        ${x.result ? `<span class="hres r-${x.result}">${RESULTS[x.result]}</span>` : ''}
      </button></li>`).join('')}</ul>`;
  } else {
    h += `<p class="mut">まだ記録がありません。下の「CZ」「上位CZ」「直撃」から入力します。</p>`;
  }
  return h + `</section>`;
}

/* --- 示唆タブ --- */
function hintHTML(s) {
  const tot = ENDS.reduce((a, e) => a + s.ends[e.id], 0);
  let h = `<section class="sec"><h2>AT終了画面（${tot}回）<small>画像タップで＋1</small></h2><div class="egrid">
    ${ENDS.map((e) => `
    <div class="ecard" data-pop="end-${e.id}">
      <button class="eimg" data-act="end" data-id="${e.id}" data-d="1" style="--c:${e.color}" aria-label="${e.name}を1増やす">
        ${imgURLs[e.id] ? `<img src="${imgURLs[e.id]}" alt="">` : `<span>${e.name}</span>`}
        <em class="ecount">${s.ends[e.id]}</em>
      </button>
      <div class="einfo"><b>${e.name}</b><span class="${e.confirm ? 'strong' : ''}">${e.hint}</span><span class="mut">${pct(s.ends[e.id], tot)}</span></div>
      <div class="ebtns">
        <button class="minus" data-act="end" data-id="${e.id}" data-d="-1" aria-label="${e.name}を1減らす">−</button>
        <button class="plus" data-act="end" data-id="${e.id}" data-d="1">＋</button>
      </div>
    </div>`).join('')}
  </div></section>`;

  h += `<section class="sec"><h2>トロフィー<small>＋で確定記録に追加</small></h2><div class="tlist">
    ${TROPHIES.map((t) => {
      const n = s.confirms.filter((c) => c.source === 'trophy:' + t.id).length;
      return `<div class="trow" data-pop="tro-${t.id}">
        <span class="tchip" style="background:${t.css}"></span>
        <div class="tname"><b>${t.name}</b><span>${confirmLabel(t)}</span></div>
        <span class="tcount">${n}</span>
        <button class="minus" data-act="tro" data-id="${t.id}" data-d="-1" aria-label="${t.name}を1減らす">−</button>
        <button class="plus" data-act="tro" data-id="${t.id}" data-d="1" aria-label="${t.name}を1増やす">＋</button>
      </div>`;
    }).join('')}
  </div></section>`;

  h += confirmsHTML(s);

  h += `<section class="sec"><h2>終了画面の画像</h2>
    <p class="mut">写真から各画面の画像を選ぶと、上のボタンに表示されます。画像はこの端末の中にだけ保存されます。</p>
    <div class="imglist">${ENDS.map((e) => `<div class="imgrow"><span>${e.name}</span>
      <label class="btn">${imgURLs[e.id] ? '変更' : '選ぶ'}<input type="file" accept="image/*" data-img="${e.id}" hidden></label>
      ${imgURLs[e.id] ? `<button class="small" data-act="imgDel" data-id="${e.id}">削除</button>` : ''}
    </div>`).join('')}</div></section>`;
  return h;
}

function confirmsHTML(s) {
  let h = `<section class="sec"><h2>設定確定の記録</h2>`;
  h += s.confirms.length
    ? `<ul class="clist">${s.confirms.map((c) => `<li>
        <b>${confirmLabel(c)}</b><span>${esc(c.reason || '')}</span>
        <span class="mut">${c.g != null ? c.g + 'G' : ''}</span>
        <button class="small" data-act="cDel" data-id="${c.id}">削除</button></li>`).join('')}</ul>`
    : `<p class="mut">まだありません。</p>`;
  return h + `<button class="wide" data-act="cOpen">＋ 手動で追加</button></section>`;
}

/* --- 記録タブ --- */
function basicForm(s) {
  return `<div class="form">
    <label class="fld"><span>日付</span><input type="date" data-field="date" value="${esc(s.date)}"></label>
    <label class="fld"><span>店舗名</span><input type="text" data-field="store" list="storeList" value="${esc(s.store)}" placeholder="店舗名"></label>
    <label class="fld"><span>台番号</span><input type="text" inputmode="numeric" data-field="machine" value="${esc(s.machine)}" placeholder="123"></label>
    ${s.model === 'otome5' ? `<label class="fld"><span>${OT_STARTG_LABEL}</span><input type="number" inputmode="numeric" pattern="[0-9]*" data-field="startG" value="${s.startG ?? ''}" placeholder="0"></label>` : ''}
  </div>`;
}

const OT_STARTG_LABEL = '打ち始めのG数（前回の当たりから。途中から打つ時だけ）';

function recHTML() {
  const storeList = `<datalist id="storeList">${S.stores.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`;
  const active = S.sessions.find((s) => s.id === S.activeId);
  let h = storeList;

  if (editingId) {
    const s = cur();
    h += `<section class="sec"><h2>修正中の記録<small>${MODELS[s.model].name}</small></h2>${basicForm(s)}
      <p class="mut" style="margin-top:8px">「実戦」「示唆」タブで、この記録のカウントや履歴を修正できます。</p>
      <button class="primary wide big" data-act="endEdit">修正を終える</button></section>`;
  } else if (active) {
    h += `<section class="sec"><h2>遊技中<small>${MODELS[active.model].name}</small></h2>${basicForm(active)}
      <div class="btnrow"><button data-act="recShare" data-id="${active.id}">結果を共有</button><button data-act="recCsv" data-id="${active.id}">CSVを保存</button></div>
      <button class="primary wide big" data-act="finish">遊技を終了して保存</button></section>`;
  } else {
    const nm = newModel || S.lastModel;
    h += `<section class="sec"><h2>新しい遊技を始める</h2><div class="form">
      <div class="fld"><span>機種</span><div class="kinds">${Object.entries(MODELS).map(([k, v]) =>
        `<button data-act="model" data-v="${k}" class="${k === nm ? 'sel' : ''}">${v.name}</button>`).join('')}</div></div>
      <label class="fld"><span>日付</span><input id="newDate" type="date" value="${today()}"></label>
      <label class="fld"><span>店舗名</span><input id="newStore" type="text" list="storeList" placeholder="店舗名"></label>
      <label class="fld"><span>台番号</span><input id="newMachine" type="text" inputmode="numeric" placeholder="123"></label>
      <label id="newStartGRow" class="fld ${nm === 'otome5' ? '' : 'hidden'}"><span>${OT_STARTG_LABEL}</span><input id="newStartG" type="number" inputmode="numeric" pattern="[0-9]*" placeholder="0"></label>
    </div><button class="primary wide big" data-act="start">遊技を始める</button></section>`;
  }

  const done = S.sessions.filter((s) => s.status === 'done')
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);
  h += `<section class="sec"><h2>過去の記録（${done.length}件）</h2>`;
  h += done.length
    ? `<ul class="rlist">${done.map((s) => {
        const cf = strongest(s);
        return `<li>
          <div class="rmodel">${MODELS[s.model].name}</div>
          <div class="rmain"><b>${esc(s.date)}</b> ${esc(s.store || '店舗未入力')} ${s.machine ? esc(s.machine) + '番台' : ''}</div>
          <div class="rsub">${s.model === 'otome5' ? otBrief(s) : bzBrief(s)}${cf ? ` ／ <span class="cf">${confirmLabel(cf)}確定</span>` : ''}</div>
          <div class="ract">
            <button class="small" data-act="recEdit" data-id="${s.id}">修正</button>
            <button class="small" data-act="recShare" data-id="${s.id}">共有</button>
            <button class="small" data-act="recCsv" data-id="${s.id}">CSV</button>
            <button class="small danger" data-act="recDel" data-id="${s.id}">削除</button>
          </div></li>`;
      }).join('')}</ul>`
    : `<p class="mut">まだありません。</p>`;
  h += `</section>`;

  h += `<section class="sec"><h2>データの書き出し・バックアップ</h2>
    <button class="wide" data-act="csvAll">全記録をCSVで保存</button>
    <div class="btnrow">
      <button data-act="backup">バックアップを保存</button>
      <label class="btn">バックアップから復元<input id="restoreFile" type="file" accept="application/json,.json" hidden></label>
    </div>
    <p class="mut" style="margin-top:8px">バックアップには終了画面の画像は含まれません。</p>
  </section>
  <p class="ver">スロットカウンター v${VER}</p>`;
  return h;
}
function bzBrief(s) {
  const st = hitStats(s);
  return `自分G ${s.games ?? '—'} ／ CZ ${st.cz.length} ／ 上位 ${st.up.length} ／ 直撃 ${st.di.length}`;
}

/* ===== シート（下から出る入力画面） ===== */
function openSheet(html) {
  $('#sheetBody').innerHTML = html;
  $('#sheet').classList.remove('hidden');
  document.body.classList.add('noscroll');
}
function closeSheet() {
  $('#sheet').classList.add('hidden');
  document.body.classList.remove('noscroll');
  draft = null;
  cdraft = null;
  odraft = null;
}
const sheetErr = (msg) => { const e = $('#sheetErr'); if (e) e.textContent = msg; };

function openHit(type, id) {
  const s = cur();
  draft = id ? { ...s.hits.find((h) => h.id === id) } : { type, g: null, color: null, result: null };
  const isNew = !id;
  let h = `<div class="shead"><h3>${HIT_TYPES[draft.type]}${isNew ? '' : 'を修正'}</h3><button class="small" data-act="sheetClose">閉じる</button></div>
    <label class="fld"><span>ハマりG数（前回の当たりから）</span>
    <input id="hitG" type="number" inputmode="numeric" pattern="[0-9]*" value="${draft.g ?? ''}" placeholder="例：245"></label>`;
  if (draft.type === 'cz') {
    h += `<p class="lbl">色</p><div class="colors">${CZ_COLORS.map((c) =>
      `<button data-act="dColor" data-v="${c.id}" class="${draft.color === c.id ? 'sel' : ''}" style="background:${c.css}">${c.name}</button>`).join('')}</div>`;
  }
  if (draft.type !== 'direct') {
    h += `<p class="lbl">結果（押すと記録されます）</p><div class="results">
      <button class="win ${draft.result === 'win' ? 'sel' : ''}" data-act="dResult" data-v="win">当たり</button>
      <button class="lose ${draft.result === 'lose' ? 'sel' : ''}" data-act="dResult" data-v="lose">ハズレ</button></div>`;
  } else {
    h += `<button class="primary wide big" data-act="dSave">記録する</button>`;
  }
  h += `<p id="sheetErr" class="err"></p>`;
  if (!isNew) h += `<button class="danger wide" data-act="hitDel">この履歴を削除</button>`;
  openSheet(h);
}

function commitHit() {
  const s = cur();
  const rec = {
    id: draft.id || uid(),
    type: draft.type,
    g: num($('#hitG').value),
    color: draft.type === 'cz' ? draft.color : null,
    result: draft.type === 'direct' ? null : draft.result,
    at: draft.at || Date.now(),
  };
  const idx = s.hits.findIndex((h) => h.id === rec.id);
  if (idx >= 0) s.hits[idx] = rec; else s.hits.push(rec);
  const label = `${HIT_TYPES[rec.type]}${rec.color ? ' ' + czc(rec.color).name : ''}${rec.result ? ' ' + RESULTS[rec.result] : ''}`;
  closeSheet(); save(); render();
  toast(`${label} を記録しました`);
}

function openConfirm() {
  cdraft = { level: null, kind: 'atleast' };
  openSheet(`<div class="shead"><h3>設定確定を追加</h3><button class="small" data-act="sheetClose">閉じる</button></div>
    <p class="lbl">設定</p><div class="levels">${[1, 2, 3, 4, 5, 6].map((n) => `<button data-act="cLevel" data-v="${n}">${n}</button>`).join('')}</div>
    <p class="lbl">種類</p><div class="kinds">
      <button data-act="cKind" data-v="exact">設定◯（ちょうど）</button>
      <button data-act="cKind" data-v="atleast" class="sel">設定◯以上</button></div>
    <label class="fld" style="margin-top:12px"><span>きっかけ</span><input id="cReason" type="text" list="reasonList" placeholder="例：AT中のボイス"></label>
    <datalist id="reasonList">${S.reasons.map((r) => `<option value="${esc(r)}">`).join('')}</datalist>
    <label class="fld" style="margin-top:8px"><span>ゲーム数（任意）</span><input id="cG" type="number" inputmode="numeric" pattern="[0-9]*"></label>
    <p id="sheetErr" class="err"></p>
    <button class="primary wide big" data-act="cSave">記録する</button>`);
}

function commitConfirm() {
  if (!cdraft.level) { sheetErr('設定を選んでください'); return; }
  const s = cur();
  const reason = $('#cReason').value.trim();
  s.confirms.push({ id: uid(), level: cdraft.level, kind: cdraft.kind, reason, g: num($('#cG').value), source: 'manual', at: Date.now() });
  if (reason && !S.reasons.includes(reason)) S.reasons = [reason, ...S.reasons].slice(0, 30);
  closeSheet(); save(); render();
  toast('設定確定を記録しました');
}

/* ===== 戦国乙女5 ===== */
const otWin = (e) => e.type !== 'strap' && e.result === 'win';
const otZoneOf = (g) => [...OT_ZONES].reverse().find((z) => g != null && g >= z) ?? null;
const otStrap = (id) => OT_STRAPS.find((x) => x.id === id);

// 履歴を「当たりまで」の単位に分ける。strap は滞在モード（3体を優先し、同じなら新しい方）
function otBlocks(s) {
  const mk = (entries, win) => ({
    entries, win,
    strap: entries.filter((e) => e.type === 'strap').reduce((b, e) => (b && b.n > e.n ? b : e), null),
  });
  const wins = [];
  let c = [];
  for (const e of s.log) {
    c.push(e);
    if (otWin(e)) { wins.push(mk(c, e)); c = []; }
  }
  return { wins, now: mk(c, null) };
}
function otNextCycle(entries) {
  let c = 1;
  for (const e of entries) {
    if (e.type === 'omen') c = Math.min(OT_MAX_CYCLE, e.cycle + 1);
    else if (e.type === 'attack') c = e.cycle;
  }
  return c;
}
function otStats(s) {
  const { wins, now } = otBlocks(s);
  const all = [...wins, now];
  const omens = s.log.filter((e) => e.type === 'omen');
  const sumG = wins.reduce((a, b) => a + (b.win.g || 0), 0);
  const nowG = Math.max(s.curG || 0, ...now.entries.map((e) => e.g || 0));
  const atk = (blocks) => {
    const a = blocks.flatMap((b) => b.entries.filter((e) => e.type === 'attack'));
    const inn = a.filter((e) => e.entered);
    return { n: a.length, inn: inn.length, w: inn.filter(otWin).length };
  };
  const isKan = (b) => !!b.strap && b.strap.chara === 'kansuke';
  const known = wins.filter((b) => b.strap);
  const first = omens.filter((e) => e.cycle === 1);
  const zoned = first.filter((e) => e.zone);
  return {
    zoneN: zoned.length,
    zoneNone: first.length - zoned.length,
    zones: OT_ZONES.map((z) => {
      const a = zoned.filter((e) => e.zone === z);
      return { z, n: a.length, w: a.filter(otWin).length };
    }),
    wins, now,
    total: Math.max(0, sumG + nowG - (s.startG || 0)),
    avg: wins.length ? Math.round(sumG / wins.length) : null,
    cycles: Array.from({ length: OT_MAX_CYCLE }, (_, i) => {
      const a = omens.filter((e) => e.cycle === i + 1);
      return { c: i + 1, n: a.length, w: a.filter(otWin).length, aw: s.log.filter((e) => e.type === 'attack' && e.cycle === i + 1 && otWin(e)).length };
    }),
    stages: Object.entries(OT_STAGES).map(([id, name]) => {
      const a = omens.filter((e) => e.stage === id);
      return { id, name, n: a.length, w: a.filter(otWin).length };
    }),
    omenN: omens.length,
    atk: atk(all.filter((b) => !isKan(b))),
    atkKan: atk(all.filter(isKan)),
    known: known.length,
    straps: OT_STRAPS.map((x) => ({ ...x, n: known.filter((b) => b.strap.chara === x.id).length })),
  };
}
const otWinText = (w) => `${w.cycle}周期目・${w.g != null ? w.g + 'G' : '—'} ${w.type === 'omen' ? OT_STAGES[w.stage] : '乙女アタック'}`;
const otStrapText = (x) => (x ? `${otStrap(x.chara).name} ${x.n}体` : '不明');
function otEntryText(e) {
  if (e.type === 'strap') return `ストラップ ${otStrapText(e)}`;
  const g = e.g != null ? e.g + 'G' : '';
  if (e.type === 'omen') return [`${e.cycle}周期目`, g, e.zone ? `(${e.zone}G選択)` : '', OT_STAGES[e.stage], RESULTS[e.result]].filter(Boolean).join(' ');
  return [`${e.cycle}周期目`, g, '乙女アタック', e.entered ? '突入' : '非突入', e.entered ? RESULTS[e.result] : ''].filter(Boolean).join(' ');
}
function otBrief(s) {
  const st = otStats(s);
  return `当たり ${st.wins.length} ／ AT初当り ${prob(st.total, st.wins.length)} ／ 総G ${st.total}`;
}

function otDockHTML(s) {
  const { now } = otBlocks(s);
  return `<button class="otstrap" data-act="otStrap">乙女ストラップ（見えた時だけ）</button>
    <div class="otbtns">
      <button class="hb hb-cz" data-act="otOmen">前兆<b>${otNextCycle(now.entries)}周期目</b></button>
      <button class="hb hb-direct" data-act="otAttack">乙女アタック<b>突入／非突入</b></button>
    </div>`;
}

function otEntryHTML(e) {
  if (e.type === 'strap') {
    return `<li><button class="hitem" data-act="otEdit" data-id="${e.id}"><span class="hno"></span><span class="hg"></span><span class="htype t-strap">ストラップ</span><span>${otStrapText(e)}</span></button></li>`;
  }
  const tag = e.type === 'omen' ? `<span class="htype t-${e.stage}">${OT_STAGES[e.stage]}</span>${e.zone ? `<span class="htype t-strap">${e.zone}G選択</span>` : ''}` : `<span class="htype t-direct">乙女アタック</span>`;
  const res = e.type === 'attack' && !e.entered
    ? `<span class="hres r-lose">非突入</span>`
    : `<span class="hres r-${e.result}">${RESULTS[e.result]}</span>`;
  return `<li><button class="hitem" data-act="otEdit" data-id="${e.id}"><span class="hno">${e.cycle}周期</span><span class="hg">${e.g != null ? e.g + 'G' : '—'}</span>${tag}${res}</button></li>`;
}

function otPlayHTML(s) {
  const st = otStats(s);
  const nw = st.wins.length;
  let h = `<section class="sec"><h2>当たりの集計<small>総G ${st.total}</small></h2><div class="stats3">
    <div><span>当たり</span><b>${nw}</b></div>
    <div><span>平均G数</span><b>${st.avg ?? '—'}</b></div>
    <div><span>AT初当り</span><b>${prob(st.total, nw)}</b></div>
  </div></section>`;

  h += `<section class="sec"><h2>当たるまでの履歴<small>タップで修正</small></h2>`;
  h += st.wins.map((b, i) => `<div class="otblock win"${i === nw - 1 && !st.now.entries.length ? ' id="otLast"' : ''}>
      <div class="othead"><div><small>${i + 1}回目の当たり</small><b>${otWinText(b.win)}</b></div>
      <button class="small" data-act="otStrap" data-id="${b.win.id}">${b.strap ? otStrapText(b.strap) : 'モード不明'}</button></div>
      <ul class="hlist">${b.entries.map(otEntryHTML).join('')}</ul></div>`).join('');
  if (st.now.entries.length) {
    h += `<div class="otblock" id="otLast"><div class="othead"><div><small>今のハマり中</small><b>次は${otNextCycle(st.now.entries)}周期目</b></div>
      ${st.now.strap ? `<span class="mut">${otStrapText(st.now.strap)}</span>` : ''}</div>
      <ul class="hlist">${st.now.entries.map(otEntryHTML).join('')}</ul></div>`;
  }
  if (!s.log.length) h += `<p class="mut">まだ記録がありません。下の「前兆」「乙女アタック」から入力します。</p>`;
  h += `</section>`;

  h += `<section class="sec"><h2>周期別</h2><table class="tbl">
    <thead><tr><th>周期</th><th>前兆</th><th>当たり</th><th>割合</th><th>アタック当たり</th></tr></thead><tbody>
    ${st.cycles.map((x) => `<tr><td>${x.c}周期目</td><td>${x.n}</td><td>${x.w}</td><td>${pct(x.w, x.n)}</td><td>${x.aw}</td></tr>`).join('')}
    </tbody></table></section>`;

  h += `<section class="sec"><h2>1周期目のゲーム数<small>未選択 ${st.zoneNone}回</small></h2><table class="tbl">
    <thead><tr><th>区切り</th><th>回数</th><th>割合</th><th>当たり</th></tr></thead><tbody>
    ${st.zones.map((x) => `<tr><td>${x.z}G</td><td>${x.n}</td><td>${pct(x.n, st.zoneN)}</td><td>${x.w}</td></tr>`).join('')}
    </tbody></table></section>`;

  h += `<section class="sec"><h2>焔舞と紫炎</h2><table class="tbl">
    <thead><tr><th>種類</th><th>回数</th><th>比率</th><th>当たり</th><th>成功率</th></tr></thead><tbody>
    ${st.stages.map((x) => `<tr><td>${x.name}</td><td>${x.n}</td><td>${pct(x.n, st.omenN)}</td><td>${x.w}</td><td>${pct(x.w, x.n)}</td></tr>`).join('')}
    </tbody></table></section>`;

  const row = (name, a) => `<tr><td>${name}</td><td>${a.n}</td><td>${a.inn}</td><td>${pct(a.inn, a.n)}</td><td>${pct(a.w, a.inn)}</td></tr>`;
  h += `<section class="sec"><h2>乙女アタック</h2><table class="tbl">
    <thead><tr><th></th><th>0pt到達</th><th>突入</th><th>突入率</th><th>成功率</th></tr></thead><tbody>
    ${row('通常', st.atk)}${st.atkKan.n ? row('カンスケ中', st.atkKan) : ''}
    </tbody></table></section>`;

  h += `<section class="sec"><h2>滞在モード<small>不明 ${nw - st.known}回</small></h2><table class="tbl">
    <thead><tr><th>モード</th><th>回数</th><th>割合</th></tr></thead><tbody>
    ${st.straps.map((x) => `<tr><td>${x.name}${x.diff ? ' <span class="diff">設定差あり</span>' : ''}</td><td>${x.n}</td><td>${pct(x.n, st.known)}</td></tr>`).join('')}
    </tbody></table></section>`;
  return h;
}

function otHintHTML(s) {
  const tot = OT_STAMPS.reduce((a, x) => a + s.stamps[x.id], 0);
  return `<section class="sec"><h2>ボーナス終了画面のスタンプ（${tot}回）</h2><div class="tlist">
    ${OT_STAMPS.map((x) => `<div class="trow" data-pop="stamp-${x.id}">
      <span class="tchip kanji" style="background:${x.css}">${x.mark}</span>
      <div class="tname"><b>${x.name}</b><span>${x.confirm ? confirmLabel(x.confirm) + '濃厚' : '示唆なし'}</span><span>${pct(s.stamps[x.id], tot)}</span></div>
      <span class="tcount">${s.stamps[x.id]}</span>
      <button class="minus" data-act="stamp" data-id="${x.id}" data-d="-1" aria-label="${x.name}を1減らす">−</button>
      <button class="plus" data-act="stamp" data-id="${x.id}" data-d="1" aria-label="${x.name}を1増やす">＋</button>
    </div>`).join('')}
  </div></section>` + confirmsHTML(s);
}

/* 入力シート。odraft.id があれば修正 */
function otOpen(type, id) {
  const s = cur();
  const src = id && s.log.find((e) => e.id === id);
  odraft = src ? { ...src } : { type, cycle: otNextCycle(otBlocks(s).now.entries), g: null };
  const d = odraft;
  const cls = (on) => (on ? 'sel' : '');
  const gField = `<label class="fld"><span>ゲーム数（前回の当たりから。ハズレの時は省略できます）</span>
    <input id="otG" type="number" inputmode="numeric" pattern="[0-9]*" value="${d.g ?? ''}" placeholder="例：245"></label>`;
  const results = `<p class="lbl">結果（押すと記録されます）</p><div class="results">
    <button class="win ${cls(d.result === 'win')}" data-act="otResult" data-v="win">当たり</button>
    <button class="lose ${cls(d.result === 'lose')}" data-act="otResult" data-v="lose">ハズレ</button></div>`;
  let h = `<div class="shead"><h3>${d.type === 'omen' ? '前兆' : '乙女アタック'}${id ? 'を修正' : ''}</h3><button class="small" data-act="sheetClose">閉じる</button></div>
    <p class="lbl">周期</p><div class="levels">${Array.from({ length: OT_MAX_CYCLE }, (_, i) => i + 1).map((n) =>
      `<button data-act="otPick" data-k="cycle" data-v="${n}" class="${cls(d.cycle === n)}">${n}</button>`).join('')}</div>`;
  if (d.type === 'omen') {
    h += `<p class="lbl">種類</p><div class="kinds">${Object.entries(OT_STAGES).map(([k, v]) =>
      `<button class="stage-${k} ${cls(d.stage === k)}" data-act="otPick" data-k="stage" data-v="${k}">${v}</button>`).join('')}</div>
      <div style="margin-top:12px">${gField}</div>
      <div id="otZone" class="${d.cycle === 1 ? '' : 'hidden'}"><p class="lbl">1周期目に選ばれたゲーム数（わからない時は選ばなくてOK）</p>
      <div class="levels zones">${OT_ZONES.map((z) => `<button data-act="otZone" data-v="${z}">${z}</button>`).join('')}</div></div>${results}`;
  } else {
    h += `<p class="lbl">巫女ポイント0pt時の結果</p><div class="kinds">
      <button class="${cls(d.entered === false)}" data-act="otMiss">非突入（記録）</button>
      <button class="${cls(d.entered)}" data-act="otEnter">突入</button></div>
      <div id="otMore" class="${d.entered ? '' : 'hidden'}" style="margin-top:12px">${gField}${results}</div>`;
  }
  h += `<p id="sheetErr" class="err"></p>`;
  if (id) h += `<button class="danger wide" data-act="otDel">この履歴を削除</button>`;
  openSheet(h);
  otMarkZone();
}
function otMarkZone() {
  document.querySelectorAll('[data-act="otZone"]').forEach((x) => x.classList.toggle('sel', Number(x.dataset.v) === odraft.zone));
}

// target は「どの当たりのストラップか」。'' は今のハマり中、それ以外は当たりの記録のID
function otOpenStrap(winId, editId) {
  const s = cur();
  const { wins, now } = otBlocks(s);
  const last = wins[wins.length - 1];
  const src = editId && s.log.find((e) => e.id === editId);
  odraft = src ? { ...src } : { type: 'strap', chara: null, target: winId || (last && !now.entries.length ? last.win.id : '') };
  const d = odraft;
  let where = '';
  if (!src && winId) {
    where = `<p class="mut">${wins.findIndex((b) => b.win.id === winId) + 1}回目の当たりに記録します。</p>`;
  } else if (!src && last) {
    where = `<p class="lbl">どの当たりの分か</p><div class="kinds">
      <button data-act="otPick" data-k="target" data-v="${last.win.id}" class="${d.target ? 'sel' : ''}">直前の当たり</button>
      <button data-act="otPick" data-k="target" data-v="" class="${d.target ? '' : 'sel'}">今のハマり中</button></div>`;
  }
  openSheet(`<div class="shead"><h3>乙女ストラップ${src ? 'を修正' : ''}</h3><button class="small" data-act="sheetClose">閉じる</button></div>
    ${where}
    <p class="lbl">キャラ</p><div class="charas">${OT_STRAPS.map((x) =>
      `<button data-act="otPick" data-k="chara" data-v="${x.id}" class="${d.chara === x.id ? 'sel' : ''}">${x.name}</button>`).join('')}</div>
    <p class="lbl">そろった数（押すと記録されます）</p><div class="kinds">
      <button class="big ${d.n === 2 ? 'sel' : ''}" data-act="otStrapSave" data-v="2">2体</button>
      <button class="big ${d.n === 3 ? 'sel' : ''}" data-act="otStrapSave" data-v="3">3体</button></div>
    <p id="sheetErr" class="err"></p>
    ${src ? '<button class="danger wide" data-act="otDel">この履歴を削除</button>' : ''}`);
}

function otCommit(rec, before) {
  const s = cur();
  const idx = s.log.findIndex((e) => e.id === rec.id);
  if (idx >= 0) s.log[idx] = rec;
  else {
    const at = before ? s.log.findIndex((e) => e.id === before) : -1;
    if (at >= 0) s.log.splice(at, 0, rec); else s.log.push(rec);
    if (otWin(rec)) s.curG = null; // 当たったら、今のG数は数え直し
  }
  closeSheet(); save(); render();
  if (idx < 0 && !before) { const el = $('#otLast'); if (el) el.scrollIntoView({ block: 'end' }); }
  toast(`${otEntryText(rec)} を記録しました`);
}

function otClick(a, b, s) {
  const id = b.dataset.id, v = b.dataset.v, d = odraft;
  const base = () => ({ id: d.id || uid(), type: d.type, at: d.at || Date.now() });
  switch (a) {
    case 'otOmen': otOpen('omen'); break;
    case 'otAttack': otOpen('attack'); break;
    case 'otStrap': otOpenStrap(id); break;
    case 'otEdit': {
      const e = s.log.find((x) => x.id === id);
      if (e.type === 'strap') otOpenStrap(null, id); else otOpen(e.type, id);
      break;
    }
    case 'otPick': {
      const k = b.dataset.k;
      d[k] = k === 'cycle' ? Number(v) : v;
      document.querySelectorAll(`[data-act="otPick"][data-k="${k}"]`).forEach((x) => x.classList.toggle('sel', x === b));
      if (k === 'cycle' && $('#otZone')) $('#otZone').classList.toggle('hidden', d.cycle !== 1);
      sheetErr(''); break;
    }
    case 'otZone': // もう一度押すと未選択に戻る。手で選んだ後は自動で変えない
      d.zone = d.zone === Number(v) ? null : Number(v);
      d.zoneManual = true;
      otMarkZone(); break;
    case 'otEnter':
      d.entered = true;
      document.querySelector('[data-act="otMiss"]').classList.remove('sel');
      b.classList.add('sel');
      $('#otMore').classList.remove('hidden'); break;
    case 'otMiss': otCommit({ ...base(), cycle: d.cycle, entered: false, g: null, result: null }); break;
    case 'otResult': {
      const g = num($('#otG').value);
      if (d.type === 'omen' && !d.stage) { sheetErr('先に焔舞か紫炎を選んでください'); break; }
      if (v === 'win' && g == null) { sheetErr('当たりの時はゲーム数を入力してください'); break; }
      const rec = { ...base(), cycle: d.cycle, g, result: v };
      if (d.type === 'omen') {
        rec.stage = d.stage;
        if (d.cycle === 1) { rec.zone = d.zone ?? null; rec.zoneManual = !!d.zoneManual; }
      } else rec.entered = true;
      otCommit(rec); break;
    }
    case 'otStrapSave':
      if (!d.chara) { sheetErr('先にキャラを選んでください'); break; }
      otCommit({ ...base(), chara: d.chara, n: Number(v) }, d.target); break;
    case 'otDel':
      if (confirm('この履歴を削除しますか？')) {
        s.log = s.log.filter((e) => e.id !== d.id);
        closeSheet(); save(); render(); toast('削除しました');
      }
      break;
  }
}

function otCsvRows(s, base) {
  const st = otStats(s);
  const nw = st.wins.length;
  const rows = [
    [...base, '基本情報', '総G数', '', '', '', st.total, '', ''],
    [...base, '集計', 'AT初当り', '', '', '', nw, '', prob(st.total, nw)],
    [...base, '集計', '乙女アタック突入', '', '', '', st.atk.inn, '', `${pct(st.atk.inn, st.atk.n)}（0pt到達${st.atk.n}回）`],
  ];
  if (st.atkKan.n) rows.push([...base, '集計', '乙女アタック突入（カンスケ中）', '', '', '', st.atkKan.inn, '', `${pct(st.atkKan.inn, st.atkKan.n)}（0pt到達${st.atkKan.n}回）`]);
  st.zones.forEach((x) => rows.push([...base, '集計', `1周期目 ${x.z}G選択`, 1, '', '', x.n, '', `${pct(x.n, st.zoneN)}（当たり${x.w}回）`]));
  rows.push([...base, '集計', '1周期目 未選択', 1, '', '', st.zoneNone, '', '']);
  [...st.wins, st.now].forEach((b, i) => b.entries.forEach((e) => {
    const no = b.win ? `${i + 1}回目の当たりまで` : '当たりなし（終了時）';
    if (e.type === 'strap') rows.push([...base, '履歴', '乙女ストラップ', '', otStrap(e.chara).name, `${e.n}体`, '', '', no]);
    else rows.push([...base, '履歴', e.type === 'omen' ? '前兆' : '乙女アタック', e.cycle, e.type === 'omen' ? OT_STAGES[e.stage] : (e.entered ? '突入' : '非突入'), e.result ? RESULTS[e.result] : '', '', e.g ?? '', e.zone ? `${no}・${e.zone}G選択` : no]);
  }));
  OT_STAMPS.forEach((x) => rows.push([...base, 'スタンプ', x.name, '', '', '', s.stamps[x.id], '', '']));
  return rows;
}

function otSummary(s) {
  const st = otStats(s);
  const nw = st.wins.length;
  const L = [];
  L.push(`総G数：${st.total}G`);
  L.push('■当たり');
  L.push(`${nw}回（${prob(st.total, nw)}）／平均 ${st.avg ?? '—'}G`);
  L.push('■周期別（当たり/前兆）');
  st.cycles.filter((x) => x.n || x.aw).forEach((x) => L.push(`${x.c}周期目：${x.w}/${x.n}（${pct(x.w, x.n)}）${x.aw ? `・アタック当たり${x.aw}回` : ''}`));
  L.push('■1周期目のゲーム数');
  if (st.zoneN) st.zones.filter((x) => x.n).forEach((x) => L.push(`${x.z}G：${x.n}回（${pct(x.n, st.zoneN)}）・当たり${x.w}回`));
  L.push(`未選択：${st.zoneNone}回`);
  L.push('■焔舞と紫炎');
  st.stages.forEach((x) => L.push(`${x.name}：${x.n}回（${pct(x.n, st.omenN)}）・成功 ${x.w}/${x.n}`));
  L.push('■乙女アタック');
  L.push(`突入 ${st.atk.inn}/${st.atk.n}（${pct(st.atk.inn, st.atk.n)}）・成功 ${st.atk.w}/${st.atk.inn}`);
  if (st.atkKan.n) L.push(`カンスケ中：突入 ${st.atkKan.inn}/${st.atkKan.n}（${pct(st.atkKan.inn, st.atkKan.n)}）・成功 ${st.atkKan.w}/${st.atkKan.inn}`);
  L.push('■当たるまでの履歴');
  st.wins.forEach((b, i) => {
    L.push(`${i + 1}回目の当たり：${otWinText(b.win)}［${otStrapText(b.strap)}］`);
    b.entries.forEach((e) => L.push(`  ${otEntryText(e)}`));
  });
  if (st.now.entries.length) { L.push('当たりなし（終了時）'); st.now.entries.forEach((e) => L.push(`  ${otEntryText(e)}`)); }
  if (!s.log.length) L.push('なし');
  const stamps = OT_STAMPS.filter((x) => s.stamps[x.id]);
  L.push('■スタンプ');
  L.push(stamps.length ? stamps.map((x) => `${x.name} ${s.stamps[x.id]}回`).join('／') : 'なし');
  return L;
}

/* ===== 出力 ===== */
function csvRows(s) {
  const base = [s.date, MODELS[s.model].name, s.store, s.machine, s.id];
  const conf = s.confirms.map((c) => [...base, '設定確定', confirmLabel(c), '', '', '', '', c.g ?? '', c.reason || '']);
  return [...(s.model === 'otome5' ? otCsvRows(s, base) : bzCsvRows(s, base)), ...conf];
}
function bzCsvRows(s, base) {
  const tot = ENDS.reduce((a, e) => a + s.ends[e.id], 0);
  const rows = [];
  rows.push([...base, '基本情報', '自分G数', '', '', '', s.games ?? '', '', '']);
  ROLES.forEach((r) => rows.push([...base, '小役', r.name, '', '', '', s.roles[r.id], '', prob(s.games, s.roles[r.id])]));
  s.hits.forEach((h, i) => rows.push([...base, '当選', HIT_TYPES[h.type], '', h.color ? czc(h.color).name : '', h.result ? RESULTS[h.result] : '', '', h.g ?? '', `#${i + 1}`]));
  ENDS.forEach((e) => rows.push([...base, 'AT終了画面', e.name, '', '', '', s.ends[e.id], '', pct(s.ends[e.id], tot)]));
  return rows;
}
const csvCell = (v) => { const t = String(v ?? ''); return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };

async function saveFile(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  if (isIOS && navigator.canShare) {
    const file = new File([blob], name, { type: mime });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function exportCSV(list, name) {
  if (!list.length) { toast('書き出す記録がありません'); return; }
  const head = ['日付', '機種', '店舗', '台番号', '記録ID', '区分', '項目', '周期', '色・種類', '結果', '回数', 'ゲーム数', '備考'];
  const lines = [head, ...list.flatMap(csvRows)].map((r) => r.map(csvCell).join(','));
  saveFile(name, '\uFEFF' + lines.join('\r\n'), 'text/csv');
}

function summary(s) {
  const L = [`【${MODELS[s.model].name}】${s.date} ${s.store || ''} ${s.machine ? s.machine + '番台' : ''}`.trim()];
  L.push(...(s.model === 'otome5' ? otSummary(s) : bzSummary(s)));
  L.push('■設定確定');
  if (s.confirms.length) s.confirms.forEach((c) => L.push(`${confirmLabel(c)}${c.reason ? '（' + c.reason + '）' : ''}`));
  else L.push('なし');
  return L.join('\n');
}

function bzSummary(s) {
  const st = hitStats(s);
  const L = [];
  L.push(`自分G数：${s.games ?? '—'}G`);
  L.push('■小役');
  ROLES.forEach((r) => L.push(`${r.name}：${s.roles[r.id]}回（${prob(s.games, s.roles[r.id])}）`));
  L.push('■当選');
  L.push(`CZ ${st.cz.length}回／上位CZ ${st.up.length}回／直撃 ${st.di.length}回`);
  const n = st.cz.length + st.up.length;
  if (n) L.push(`CZ:上位CZ ＝ ${pct(st.cz.length, n)} : ${pct(st.up.length, n)}`);
  st.byColor.filter((x) => x.n).forEach((x) => L.push(`CZ${x.c.name}：${x.w}/${x.n}（${pct(x.w, x.n)}）`));
  if (st.up.length) L.push(`上位CZ：${st.uw}/${st.up.length}（${pct(st.uw, st.up.length)}）`);
  L.push('■当選履歴');
  if (s.hits.length) {
    s.hits.forEach((h, i) => L.push([
      `#${i + 1}`,
      h.g != null ? h.g + 'G' : '—',
      HIT_TYPES[h.type],
      h.color ? czc(h.color).name : '',
      h.result ? RESULTS[h.result] : '',
    ].filter(Boolean).join(' ')));
  } else L.push('なし');
  const tot = ENDS.reduce((a, e) => a + s.ends[e.id], 0);
  L.push('■AT終了画面');
  if (tot) ENDS.filter((e) => s.ends[e.id]).forEach((e) => L.push(`${e.name}：${s.ends[e.id]}回（${pct(s.ends[e.id], tot)}）`));
  else L.push('なし');
  return L;
}

async function shareText(s) {
  const text = summary(s);
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); toast('結果をコピーしました'); }
  catch (_) { alert(text); }
}

function exportBackup() {
  const data = JSON.stringify({ app: 'banzuke-counter', ver: 1, exportedAt: new Date().toISOString(), data: S }, null, 1);
  saveFile(`slot_backup_${today().replace(/-/g, '')}.json`, data, 'application/json');
}

async function restore(file) {
  try {
    const j = JSON.parse(await file.text());
    if (!j || j.app !== 'banzuke-counter' || !j.data || !Array.isArray(j.data.sessions)) throw new Error('format');
    if (!confirm(`バックアップ（記録${j.data.sessions.length}件）から復元しますか？\n今のデータは置き換えられます。`)) return;
    S = Object.assign(emptyState(), j.data);
    S.sessions.forEach(normalize);
    editingId = null; newModel = null; loadFailed = false;
    save(); render();
    toast('復元しました');
  } catch (_) {
    toast('バックアップを読み込めませんでした');
  }
}

/* ===== 画像 ===== */
async function setImage(id, file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const max = 480;
  const sc = Math.min(1, max / Math.max(img.width, img.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(img.width * sc);
  cv.height = Math.round(img.height * sc);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  URL.revokeObjectURL(url);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.85));
  await DB.set('img:' + id, blob);
  if (imgURLs[id]) URL.revokeObjectURL(imgURLs[id]);
  imgURLs[id] = URL.createObjectURL(blob);
  render();
  toast('画像を登録しました');
}

/* ===== トースト・画面スリープ防止 ===== */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 1600);
}

let wakeLock = null;
async function keepAwake() {
  try {
    if ('wakeLock' in navigator && !wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch (_) { /* 未対応の環境では何もしない */ }
}

/* ===== イベント ===== */
async function onClick(e) {
  keepAwake();
  const tb = e.target.closest('[data-tab]');
  if (tb) { tab = tb.dataset.tab; render(); window.scrollTo(0, 0); return; }
  if (e.target.classList.contains('sheet-bg')) { closeSheet(); return; }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act, id = b.dataset.id, d = Number(b.dataset.d), s = cur();

  if (/^ot[A-Z]/.test(a)) { otClick(a, b, s); return; }

  switch (a) {
    case 'goRec': tab = 'rec'; render(); break;

    case 'model': // 入力途中の店舗名などを消さないよう、再描画せずに切り替える
      newModel = b.dataset.v;
      document.querySelectorAll('[data-act="model"]').forEach((x) => x.classList.toggle('sel', x === b));
      $('#newStartGRow').classList.toggle('hidden', newModel !== 'otome5');
      break;

    case 'stamp': {
      if (d < 0 && s.stamps[id] === 0) break;
      const sp = OT_STAMPS.find((x) => x.id === id);
      s.stamps[id] += d;
      if (sp.confirm) {
        if (d > 0) s.confirms.push({ id: uid(), level: sp.confirm.level, kind: sp.confirm.kind, reason: `スタンプ「${sp.name}」`, g: null, source: 'stamp:' + id, at: Date.now() });
        else removeLast(s, 'stamp:' + id);
      }
      pop = 'stamp-' + id; save(); render(); break;
    }

    case 'role':
      s.roles[id] = Math.max(0, s.roles[id] + d);
      pop = 'role-' + id; save(); renderMain(); break;

    case 'end': {
      if (d < 0 && s.ends[id] === 0) break;
      const en = ENDS.find((x) => x.id === id);
      s.ends[id] += d;
      if (en.confirm) {
        if (d > 0) s.confirms.push({ id: uid(), level: en.confirm.level, kind: en.confirm.kind, reason: '終了画面：' + en.name, g: null, source: 'end:' + id, at: Date.now() });
        else removeLast(s, 'end:' + id);
      }
      pop = 'end-' + id; save(); render(); break;
    }

    case 'tro': {
      const tr = TROPHIES.find((x) => x.id === id);
      if (d > 0) s.confirms.push({ id: uid(), level: tr.level, kind: tr.kind, reason: tr.name + 'トロフィー', g: null, source: 'trophy:' + id, at: Date.now() });
      else if (!removeLast(s, 'trophy:' + id)) break;
      pop = 'tro-' + id; save(); render(); break;
    }

    case 'hitOpen': openHit(b.dataset.type); break;
    case 'hitEdit': openHit(null, id); break;
    case 'dColor':
      draft.color = b.dataset.v;
      document.querySelectorAll('[data-act="dColor"]').forEach((x) => x.classList.toggle('sel', x.dataset.v === draft.color));
      sheetErr(''); break;
    case 'dResult':
      if (draft.type === 'cz' && !draft.color) { sheetErr('先に色を選んでください'); break; }
      draft.result = b.dataset.v; commitHit(); break;
    case 'dSave': commitHit(); break;
    case 'hitDel':
      if (confirm('この当選履歴を削除しますか？')) {
        s.hits = s.hits.filter((h) => h.id !== draft.id);
        closeSheet(); save(); render(); toast('削除しました');
      }
      break;
    case 'sheetClose': closeSheet(); break;

    case 'cOpen': openConfirm(); break;
    case 'cLevel':
      cdraft.level = Number(b.dataset.v);
      document.querySelectorAll('[data-act="cLevel"]').forEach((x) => x.classList.toggle('sel', x === b));
      sheetErr(''); break;
    case 'cKind':
      cdraft.kind = b.dataset.v;
      document.querySelectorAll('[data-act="cKind"]').forEach((x) => x.classList.toggle('sel', x === b)); break;
    case 'cSave': commitConfirm(); break;
    case 'cDel':
      if (confirm('この確定記録を削除しますか？')) { s.confirms = s.confirms.filter((c) => c.id !== id); save(); render(); }
      break;

    case 'imgDel':
      if (confirm('この画像を削除しますか？')) {
        await DB.del('img:' + id);
        URL.revokeObjectURL(imgURLs[id]);
        delete imgURLs[id];
        render();
      }
      break;

    case 'start': {
      const model = newModel || S.lastModel;
      const ns = newSession(model, $('#newDate').value || today(), $('#newStore').value.trim(), $('#newMachine').value.trim());
      if (model === 'otome5') ns.startG = num($('#newStartG').value);
      S.lastModel = model;
      newModel = null;
      S.sessions.push(ns);
      S.activeId = ns.id;
      addStore(ns.store);
      editingId = null; tab = 'play';
      save(); render(); window.scrollTo(0, 0);
      toast('遊技を始めました');
      break;
    }
    case 'finish': {
      if (!confirm('遊技を終了して保存しますか？\n保存した記録は「記録」タブから修正できます。')) break;
      const act = S.sessions.find((x) => x.id === S.activeId);
      act.status = 'done';
      act.endedAt = Date.now();
      S.activeId = null; tab = 'rec';
      save(); render(); window.scrollTo(0, 0);
      toast('保存しました');
      break;
    }
    case 'recEdit': editingId = id; tab = 'play'; render(); window.scrollTo(0, 0); toast('過去の記録を開きました'); break;
    case 'endEdit': editingId = null; tab = 'rec'; render(); window.scrollTo(0, 0); break;
    case 'recDel': {
      const r = S.sessions.find((x) => x.id === id);
      if (!confirm(`${MODELS[r.model].name} ${r.date} ${r.store || ''} の記録を削除しますか？\nこの操作は元に戻せません。`)) break;
      S.sessions = S.sessions.filter((x) => x.id !== id);
      if (editingId === id) editingId = null;
      save(); render(); toast('削除しました');
      break;
    }
    case 'recShare': shareText(S.sessions.find((x) => x.id === id)); break;
    case 'recCsv': {
      const r = S.sessions.find((x) => x.id === id);
      exportCSV([r], `${r.model}_${(r.date || today()).replace(/-/g, '')}_${r.machine || 'dai'}.csv`);
      break;
    }
    case 'csvAll': exportCSV(S.sessions, `slot_all_${today().replace(/-/g, '')}.csv`); break;
    case 'backup': exportBackup(); break;
  }
}

function onInput(e) {
  const el = e.target;
  const s = cur();
  if (!s) return;
  if (el.id === 'otG' && odraft && odraft.type === 'omen' && !odraft.zoneManual) { odraft.zone = otZoneOf(num(el.value)); otMarkZone(); return; }
  if (el.id === 'gInput') { s[MODELS[s.model].gField] = num(el.value); save(); renderMain(); return; }
  if (el.dataset.field) { s[el.dataset.field] = el.dataset.field === 'startG' ? num(el.value) : el.value; save(); renderHeader(); }
}

function onChange(e) {
  const el = e.target;
  if (el.dataset.field === 'store') { addStore(el.value.trim()); save(); }
  if (el.dataset.img && el.files[0]) setImage(el.dataset.img, el.files[0]).catch(() => toast('画像を読み込めませんでした'));
  if (el.id === 'restoreFile' && el.files[0]) { restore(el.files[0]); el.value = ''; }
}

/* ===== 起動 ===== */
async function init() {
  try {
    const saved = await DB.get('state');
    if (saved) { S = Object.assign(S, saved); S.sessions.forEach(normalize); }
  } catch (e) { console.error(e); loadFailed = true; }
  for (const e of ENDS) {
    try { const b = await DB.get('img:' + e.id); if (b) imgURLs[e.id] = URL.createObjectURL(b); } catch (_) { /* 画像なし */ }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if (!S.activeId) tab = 'rec';

  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
  window.addEventListener('resize', () => {
    const d = $('#dock');
    document.body.style.setProperty('--dockh', d.classList.contains('hidden') ? '0px' : d.offsetHeight + 'px');
  });

  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
init();
