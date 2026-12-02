// Shared state, constants, helpers, UI components and write operations.

export const STATUS = { in_stock: 'Trong kho', in_use: 'Đang sử dụng', on_loan: 'Đang cho mượn', broken: 'Hỏng', lost: 'Thất lạc', disposed: 'Đã thanh lý' };
export const STATUS_COLOR = { in_stock: '#2b6fd6', in_use: '#1f9d55', on_loan: '#6D54E0', broken: '#d93b3b', lost: '#c77700', disposed: '#b4b3c2' };
export const KIND = { issue: 'Cấp phát', return: 'Thu hồi', transfer: 'Luân chuyển' };
export const KIND_PREFIX = { issue: 'BBCP', return: 'BBTH', transfer: 'BBLC' };
export const ROLES = { admin: 'Quản trị', manager: 'Phụ trách tài sản', secretary: 'Thư ký (site / phòng ban)', auditor: 'Kiểm kê' };
// Type of FA (cột F trong FA master list)
export const GROUPS = ['FA', 'EQ', 'OT'];
export const GROUP_LABEL = { FA: 'FA – Tài sản cố định', EQ: 'EQ – Công cụ dụng cụ', OT: 'OT – Khác' };
export function normType(v) {
  const s = String(v ?? '').trim().toUpperCase();
  if (!s) return '';
  if (GROUPS.includes(s)) return s;
  if (/TSC/.test(s)) return 'FA';
  if (/CCDC/.test(s)) return 'EQ';
  return 'OT';
}
export const AUDIT_RES = { present: 'Có mặt', missing: 'Thiếu', broken: 'Hỏng', wrong: 'Sai vị trí' };

export const DEFAULT_LISTS = {
  // Nhóm tài sản = cột B (Group) của FA master list, đã gộp các cách viết khác nhau
  categories: [
    { name: 'Software', prefix: 'SW' }, { name: 'Laptop', prefix: 'PC' }, { name: 'Desktop', prefix: 'PC' },
    { name: 'Ipad', prefix: 'PC' }, { name: 'Server', prefix: 'EQ' }, { name: 'Other IT equipment', prefix: 'EQ' },
    { name: 'Printer', prefix: 'PR' }, { name: 'Printer Head', prefix: 'PR' }, { name: 'Copier', prefix: 'PR' },
    { name: 'Projector', prefix: 'PJ' }, { name: 'Electrical appliance', prefix: 'EQ' }, { name: 'Air conditioner', prefix: 'AC' },
    { name: 'Equipment', prefix: 'EQ' }, { name: 'Other equipment', prefix: 'EQ' },
  ],
  depts: ['S-AD', 'S-AZ', 'S-PD', 'S-PU', 'S-QC', 'S-ED', 'HCM-EC'],
  locations: ['HCM Office', 'Kho HCM'],
  suppliers: [],
  units: ['cái', 'bộ', 'chiếc', 'bản quyền'],
  disposalMethods: ['Bán lại', 'Cho tặng', 'Huỷ bỏ', 'Trả nhà cung cấp'],
};
export const DEFAULT_SETTINGS = {
  company: 'Taikisha Vietnam Engineering Inc. – Chi nhánh HCM',
  address: '',
  city: 'TP. Hồ Chí Minh',
  siteCode: 'HCM',
  warehouse: 'Kho HCM',
  baseUrl: '',
  signedRemindDays: 30,
  loginNote: '',
  label: { cols: 3, rows: 8, top: 12, left: 6, gapX: 2, gapY: 0, w: 64, h: 34 },
};

// Map a raw "Group" cell to one of the categories (trim, case, known aliases).
const CAT_ALIAS = { 'it equipment': 'Other IT equipment', 'it equipments': 'Other IT equipment', 'other it equipments': 'Other IT equipment', 'printerhead': 'Printer Head', 'air conditioners': 'Air conditioner', 'laptops': 'Laptop', 'desktops': 'Desktop', 'printers': 'Printer', 'projectors': 'Projector', 'ipads': 'Ipad' };
export function normCategory(raw, cats) {
  const k = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!k) return '';
  const low = k.toLowerCase();
  const found = (cats || DEFAULT_LISTS.categories).find(c => c.name.toLowerCase() === low);
  if (found) return found.name;
  if (CAT_ALIAS[low]) return CAT_ALIAS[low];
  return k;
}

/* Khấu hao theo thời gian (không có tiền): Months (allocation) + Date of using → Date of ending */
export function addMonths(iso, n) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m || !n) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1 + Number(n), +m[3]));
  return d.toISOString().slice(0, 10);
}
export const DEPR = { active: 'Còn khấu hao', done: 'Hết khấu hao', none: 'Không khấu hao', unknown: 'Chưa rõ' };
export function depr(a) {
  const months = Number(a.months) || 0;
  if (!months) return { k: 'none', l: DEPR.none };
  const end = a.dateEnd || addMonths(a.dateUse, months);
  if (!end) return { k: 'unknown', l: DEPR.unknown };
  const t = new Date().toISOString().slice(0, 10);
  if (end > t) {
    const left = Math.max(0, Math.round((Date.parse(end) - Date.parse(t)) / (864e5 * 30.44)));
    return { k: 'active', l: DEPR.active, left, end };
  }
  return { k: 'done', l: DEPR.done, end };
}
export const deprBadge = a => { const d = depr(a); const c = { active: 'b-in_use', done: 'b-closed', none: 'b-in_stock', unknown: 'b-lost' }[d.k]; return `<span class="badge ${c}" title="${d.end ? 'Hết khấu hao ' + d.end.split('-').reverse().join('/') : ''}">${d.l}${d.k === 'active' ? ` · ${d.left} th` : ''}</span>`; };

export const state = {
  backend: null, user: null, profile: null,
  assets: [], employees: [], transfers: [], loans: [], audits: [], disposals: [], users: [],
  lists: structuredClone(DEFAULT_LISTS), settings: structuredClone(DEFAULT_SETTINGS), templates: {},
  ready: {},
};
const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
let pending = null;
export function emit() {
  if (pending) return;
  pending = setTimeout(() => { pending = null; listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }, 30);
}

/* ---------------- permissions ---------------- */
const PERMS = {
  manager: ['asset.edit', 'move', 'move.request', 'moves', 'audit.manage', 'audit.record', 'employee.edit', 'lists.edit', 'reports'],
  // Thư ký: chỉ nhập đề nghị thay đổi (luân chuyển); Phụ trách tài sản / Quản trị chốt mới cập nhật sổ
  secretary: ['move.request', 'moves', 'audit.record'],
  auditor: ['audit.record'],
};
export function can(action) {
  const r = state.profile && state.profile.role;
  if (r === 'admin') return true;
  return (PERMS[r] || []).includes(action);
}

/* ---------------- helpers ---------------- */
export const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pad = (n, w) => String(n).padStart(w, '0');
export function today() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`; }
export const nowIso = () => new Date().toISOString();
export function fmtDate(s) {
  if (!s) return '';
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(s);
}
export function fmtDateTime(s) {
  if (!s) return '';
  const d = new Date(s);
  if (isNaN(d)) return String(s);
  return `${pad(d.getDate(), 2)}/${pad(d.getMonth() + 1, 2)}/${d.getFullYear()} ${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}`;
}
export function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
export const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const match = (q, ...fields) => { const n = norm(q).trim(); if (!n) return true; const hay = norm(fields.join(' ')); return n.split(/\s+/).every(t => hay.includes(t)); };
export const initials = name => (String(name || '?').replace(/\(.*?\)/g, '').replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).filter(Boolean).slice(-2).map(w => w[0]).join('') || '?').toUpperCase();
export const sortBy = (arr, f) => [...arr].sort((a, b) => String(f(a) ?? '').localeCompare(String(f(b) ?? ''), 'vi', { numeric: true }));
export const docId = code => String(code).trim().replace(/\//g, '∕');
export const statusBadge = s => `<span class="badge b-${h(s)}">${h(STATUS[s] || s)}</span>`;
export const empById = id => state.employees.find(e => e.id === id);
export const assetByCode = code => state.assets.find(a => a.code === code);
export const activeAssets = () => state.assets.filter(a => a.status !== 'disposed');
export function heldBy(empId) { return state.assets.filter(a => a.holderId === empId && ['in_use', 'on_loan'].includes(a.status)); }
export function baseUrl() { return (state.settings.baseUrl || (location.origin + location.pathname)).replace(/#.*$/, ''); }
export const assetUrl = code => baseUrl() + '#/a/' + encodeURIComponent(code);
export function qrDataUrl(text, cell = 4) {
  if (!window.qrcode) return '';
  const q = window.qrcode(0, 'M');
  q.addData(unescape(encodeURIComponent(text)));
  q.make();
  return q.createDataURL(cell, 2);
}
export function qrSvg(text) {
  if (!window.qrcode) return '';
  const q = window.qrcode(0, 'M');
  q.addData(unescape(encodeURIComponent(text)));
  q.make();
  return q.createSvgTag({ cellSize: 2, margin: 0, scalable: true });
}

/* ---------------- icons ---------------- */
const P = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>',
  swap: '<path d="M7 7h13l-4-4M17 17H4l4 4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  check: '<path d="M9 4h6v3H9zM6 6h12v15H6zM9 13l2 2 4-4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2 .7 3.2 2.5 3.5 5.4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 14v6h-6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  doc: '<path d="M6 3h9l5 5v13H6zM14 3v6h6M9 13h7M9 17h7"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  pulse: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  down: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
  up: '<path d="M12 20V8M6 14l6-6 6 6M4 4h16"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',
  copy: '<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>',
  arrowIn: '<path d="M20 4L9 15M9 7v8h8"/>',
  arrowOut: '<path d="M4 20L15 9M15 17V9H7"/>',
  alert: '<path d="M12 3l10 18H2zM12 10v5M12 18h.01"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  dup: '<path d="M8 8h12v12H8zM4 16V4h12"/>',
};
export const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

/* ---------------- toasts, modal, drawer ---------------- */
export function toast(msg, err) {
  let w = document.querySelector('.toasts');
  if (!w) { w = document.createElement('div'); w.className = 'toasts'; document.body.appendChild(w); }
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  w.appendChild(t);
  setTimeout(() => t.remove(), err ? 5200 : 3200);
}
export function errMsg(e) {
  const c = e && e.code || '';
  if (c.includes('permission-denied')) return 'Tài khoản không có quyền làm việc này.';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Sai email hoặc mật khẩu.';
  if (c.includes('too-many-requests')) return 'Đăng nhập sai nhiều lần, thử lại sau ít phút.';
  if (c.includes('email-already-in-use')) return 'Email này đã có tài khoản.';
  if (c.includes('weak-password')) return 'Mật khẩu cần ít nhất 6 ký tự.';
  if (c.includes('invalid-email')) return 'Email không hợp lệ.';
  if (c.includes('unavailable') || c.includes('network')) return 'Mất kết nối mạng, thử lại.';
  return (e && e.message) || String(e);
}
export function confirmBox(title, msg, okLabel = 'Đồng ý', danger) {
  return new Promise(res => {
    const w = document.createElement('div');
    w.className = 'modal-wrap';
    w.innerHTML = `<div class="modal"><h3>${h(title)}</h3><div class="muted">${msg}</div><div class="acts"><button class="btn" data-n>Huỷ</button><button class="btn ${danger ? 'danger' : 'pri'}" data-y>${h(okLabel)}</button></div></div>`;
    document.body.appendChild(w);
    const done = v => { w.remove(); res(v); };
    w.querySelector('[data-n]').onclick = () => done(false);
    w.querySelector('[data-y]').onclick = () => done(true);
    w.onclick = e => { if (e.target === w) done(false); };
  });
}
let drawerOpen = 0;
export const isDrawerOpen = () => drawerOpen > 0;
export function openDrawer({ title, sub = '', html, submit = 'Lưu', onSubmit, onMount, extraFoot = '' }) {
  const s = document.createElement('div');
  s.className = 'scrim';
  s.innerHTML = `<div class="drawer" role="dialog" aria-label="${h(title)}">
    <div class="dh"><div><h2>${h(title)}</h2><div class="sub">${sub}</div></div><button class="icon-btn x" data-close aria-label="Đóng">${icon('x')}</button></div>
    <form class="db" novalidate>${html}</form>
    <div class="df">${extraFoot}<span style="flex:1"></span><button class="btn" type="button" data-close>${onSubmit ? 'Huỷ' : 'Đóng'}</button>${onSubmit ? `<button class="btn pri" type="button" data-submit>${h(submit)}</button>` : ''}</div>
  </div>`;
  document.getElementById('overlay-root').appendChild(s);
  drawerOpen++;
  const root = s.querySelector('.drawer');
  const close = () => { if (!s.isConnected) return; s.remove(); drawerOpen--; };
  s.querySelectorAll('[data-close]').forEach(b => b.onclick = close);
  s.addEventListener('mousedown', e => { if (e.target === s) close(); });
  const form = root.querySelector('form');
  const go = async () => {
    const btn = root.querySelector('[data-submit]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    try { const r = await onSubmit(root, close); if (r !== false) close(); }
    catch (e) { console.error(e); toast(errMsg(e), true); }
    finally { btn.disabled = false; }
  };
  if (onSubmit) {
    root.querySelector('[data-submit]').onclick = go;
    form.onsubmit = e => { e.preventDefault(); go(); };
  } else form.onsubmit = e => e.preventDefault();
  onMount && onMount(root, close);
  setTimeout(() => { const f = root.querySelector('.db input:not([type=checkbox]):not([readonly]),.db select'); f && f.focus(); }, 50);
  return { root, close };
}

/* ---------------- form helpers ---------------- */
export const val = (root, name) => { const el = root.querySelector(`[name="${name}"]`); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
export function field(label, input, { req, hint, cls = '' } = {}) {
  return `<div class="field ${cls}"><label>${h(label)}${req ? ' <span class="req">*</span>' : ''}</label>${input}${hint ? `<div class="hint">${hint}</div>` : ''}</div>`;
}
export const inp = (name, v = '', type = 'text', attrs = '') => `<input type="${type}" name="${name}" value="${h(v)}" ${attrs}>`;
export function sel(name, options, v = '', { empty, attrs = '' } = {}) {
  const opts = options.map(o => typeof o === 'object' ? o : { value: o, label: o });
  return `<select name="${name}" ${attrs}>${empty !== undefined ? `<option value="">${h(empty)}</option>` : ''}${opts.map(o => `<option value="${h(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${h(o.label)}</option>`).join('')}</select>`;
}
// text input + suggestions from a list (free entry allowed)
let dlN = 0;
export function combo(name, list, v = '', placeholder = '') {
  const id = 'dl' + (++dlN);
  return `<input type="text" name="${name}" value="${h(v)}" list="${id}" placeholder="${h(placeholder)}" autocomplete="off"><datalist id="${id}">${(list || []).map(x => `<option value="${h(x)}">`).join('')}</datalist>`;
}
export function empOptions(includeInactive) {
  return sortBy(state.employees.filter(e => includeInactive || e.active !== false), e => e.name).map(e => ({ value: e.id, label: `${e.name} (${e.code || e.id})${e.dept ? ' · ' + e.dept : ''}` }));
}
export const empSel = (name, v = '', empty = 'Chọn nhân viên') => sel(name, empOptions(), v, { empty });
export const keeperId = () => { const k = state.employees.find(e => e.isKeeper && e.active !== false); const me = state.profile && state.profile.employeeId; return me && empById(me) ? me : (k ? k.id : ''); };

/* multi-select asset picker */
export function assetPicker(el, items, selected = new Set(), onChange = () => {}) {
  el.innerHTML = `<div class="picker"><div class="ps"><input type="search" placeholder="Tìm mã, tên, người dùng, vị trí"></div><div class="pl"></div><div class="pf"><span class="cnt"></span><span style="flex:1"></span><a data-all>Chọn hết</a><a data-none>Bỏ chọn</a></div></div>`;
  const q = el.querySelector('input'), list = el.querySelector('.pl'), cnt = el.querySelector('.cnt');
  const shown = () => items.filter(a => match(q.value, a.code, a.name, a.serial, a.holderName, a.location, a.dept));
  const draw = () => {
    const s = shown();
    list.innerHTML = s.length ? s.slice(0, 300).map(a => `<label class="pi"><input type="checkbox" value="${h(a.code)}" ${selected.has(a.code) ? 'checked' : ''}><div style="flex:1;min-width:0"><div class="t1">${h(a.name)}</div><div class="t2">${h(a.code)}${a.serial ? ' · ' + h(a.serial) : ''}${a.holderName ? ' · ' + h(a.holderName) : ''}${a.location ? ' · ' + h(a.location) : ''}</div></div>${statusBadge(a.status)}</label>`).join('') : '<div class="empty">Không có tài sản phù hợp</div>';
    cnt.textContent = `Đã chọn ${selected.size} / ${items.length}`;
  };
  q.oninput = draw;
  list.onchange = e => { const c = e.target; if (c.type !== 'checkbox') return; c.checked ? selected.add(c.value) : selected.delete(c.value); cnt.textContent = `Đã chọn ${selected.size} / ${items.length}`; onChange(selected); };
  el.querySelector('[data-all]').onclick = () => { shown().forEach(a => selected.add(a.code)); draw(); onChange(selected); };
  el.querySelector('[data-none]').onclick = () => { selected.clear(); draw(); onChange(selected); };
  draw();
  return selected;
}

/* ---------------- excel ---------------- */
export function exportXlsx(filename, rows, sheet = 'Data') {
  if (!window.XLSX) return toast('Chưa tải xong thư viện Excel, thử lại sau vài giây.', true);
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{}]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheet);
  XLSX.writeFile(wb, filename);
}
export function readXlsx(file) {
  return new Promise((res, rej) => {
    if (!window.XLSX) return rej(new Error('Chưa tải xong thư viện Excel'));
    const r = new FileReader();
    r.onload = () => {
      try {
        const wb = XLSX.read(r.result, { type: 'array', cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        res(XLSX.utils.sheet_to_json(ws, { defval: '', raw: false, dateNF: 'yyyy-mm-dd' }));
      } catch (e) { rej(e); }
    };
    r.onerror = rej;
    r.readAsArrayBuffer(file);
  });
}
export function pickFile(accept = '.xlsx,.xls,.csv') {
  return new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept;
    i.onchange = () => res(i.files[0] || null);
    i.click();
  });
}

/* ---------------- write operations ---------------- */
const B = () => state.backend;
const who = () => ({ uid: state.user ? state.user.uid : '', name: (state.profile && state.profile.name) || (state.user && state.user.email) || '' });
export function logOp(action, target, detail = '') {
  const w = who();
  return { op: 'set', path: 'logs/' + genId(), data: { at: nowIso(), uid: w.uid, by: w.name, action, target, detail } };
}
export function histOp(code, type, title, detail = '', ref = '', date = today()) {
  return { op: 'set', path: 'history/' + genId(), data: { assetCode: code, type, title, detail, ref, date, at: nowIso(), by: who().name } };
}
export async function nextNo(prefix, width = 3) {
  const y = new Date().getFullYear();
  const n = await B().nextSeq(`${prefix}-${y}`);
  return `${prefix}-${y}-${pad(n, width)}`;
}
const assetMerge = (code, data) => ({ op: 'merge', path: 'assets/' + docId(code), data: { ...data, updatedAt: nowIso() } });

export function suggestCode(category) {
  const cat = state.lists.categories.find(c => c.name === category);
  const prefix = ((cat && cat.prefix) || 'EQ').toUpperCase();
  const site = (state.settings.siteCode || '').toUpperCase();
  const head = prefix + site;
  const re = new RegExp('^' + head.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\d+)');
  let max = 0;
  for (const a of state.assets) { const m = String(a.code).toUpperCase().match(re); if (m) max = Math.max(max, parseInt(m[1], 10)); }
  return head + pad(max + 1, 5);
}

export async function saveAsset(a, isNew, qty = 1) {
  if (!a.name) throw new Error('Nhập tên tài sản.');
  if (!a.code) throw new Error('Nhập mã tài sản.');
  const ops = [];
  const codes = [];
  if (isNew) {
    // qty > 1: same data, consecutive codes
    let code = a.code;
    for (let i = 0; i < qty; i++) {
      if (i > 0) {
        const m = code.match(/^(.*?)(\d+)$/);
        if (!m) throw new Error('Mã phải kết thúc bằng số để tạo nhiều tài sản.');
        code = m[1] + pad(parseInt(m[2], 10) + 1, m[2].length);
      }
      if (assetByCode(code)) throw new Error(`Mã ${code} đã tồn tại.`);
      codes.push(code);
    }
    for (const code of codes) {
      ops.push({ op: 'set', path: 'assets/' + docId(code), data: { holderId: '', holderName: '', ...a, code, status: a.holderName ? 'in_use' : 'in_stock', createdAt: nowIso(), updatedAt: nowIso(), createdBy: who().name } });
      ops.push(histOp(code, 'create', 'Nhập tài sản', `Vào ${a.location || 'kho'}`));
    }
    ops.push(logOp('Thêm tài sản', codes.join(', ')));
  } else {
    ops.push(assetMerge(a.code, a));
    ops.push(logOp('Sửa tài sản', a.code));
  }
  await B().commit(ops);
  return codes;
}

export async function importAssets(rows) {
  const ops = [];
  let n = 0;
  for (const a of rows) {
    ops.push({ op: 'set', path: 'assets/' + docId(a.code), data: { ...a, createdAt: nowIso(), updatedAt: nowIso(), createdBy: who().name } });
    ops.push(histOp(a.code, 'create', 'Nhập từ Excel', a.holderName ? `Đang giao cho ${a.holderName}` : ''));
    n++;
  }
  ops.push(logOp('Nhập Excel tài sản', `${n} tài sản`));
  await B().commit(ops);
}

// kind: issue | return | transfer
export async function doMove(kind, f) {
  const codes = [...f.codes];
  if (!codes.length) throw new Error('Chọn ít nhất một tài sản.');
  if (!f.date) throw new Error('Chọn ngày.');
  const to = f.toId ? empById(f.toId) : null;
  if (kind !== 'return' && !to && !f.dept) throw new Error('Chọn người nhận hoặc phòng ban nhận.');
  const no = await nextNo(KIND_PREFIX[kind]);
  const giver = f.fromId ? empById(f.fromId) : null;
  const approver = f.approverId ? empById(f.approverId) : null;
  const items = codes.map(c => { const a = assetByCode(c); return { code: c, name: a.name, serial: a.serial || '', unit: a.unit || '', category: a.category || '', brand: a.brand || '', model: a.model || '', qty: a.qty || '1', dateUse: a.dateUse || '', prevHolder: a.holderName || '', prevLocation: a.location || '', prevSiteManager: a.siteManager || '', prevJob: a.job || '' }; });
  const dept = kind === 'return' ? '' : (f.dept || (to && to.dept) || '');
  const location = f.location || (kind === 'return' ? state.settings.warehouse : '') || '';
  const rec = {
    no, kind, date: f.date, items,
    fromId: giver ? giver.id : '', fromName: giver ? giver.name : (kind === 'issue' ? '' : [...new Set(items.map(i => i.prevHolder).filter(Boolean))].join(', ')),
    toId: to ? to.id : '', toName: to ? to.name : '', toTitle: to ? to.title || '' : '', toDept: to ? to.dept || '' : '',
    fromTitle: giver ? giver.title || '' : '', fromDept: giver ? giver.dept || '' : '',
    dept, location, siteManager: f.siteManager || '', condition: f.condition || '', reason: f.reason || '', note: f.note || '',
    approverId: approver ? approver.id : '', approverName: approver ? approver.name : '',
    signedUrl: '', status: 'done', card: f.card || null, memo: f.memo || null, at: nowIso(), by: who().name,
  };
  const ops = [{ op: 'set', path: 'transfers/' + no, data: rec }];
  for (const it of items) {
    const a = assetByCode(it.code);
    let upd;
    if (kind === 'return') upd = { status: f.broken ? 'broken' : 'in_stock', holderId: '', holderName: '', dept: '', location: location || a.location || '', ...(f.broken ? { brokenAt: f.date } : {}) };
    else upd = { status: 'in_use', holderId: to ? to.id : '', holderName: to ? to.name : '', dept, location: location || (kind === 'transfer' ? a.location || '' : ''), siteManager: f.siteManager || a.siteManager || '', ...(f.job ? { job: f.job } : {}) };
    if (f.condition) upd.condition = f.condition;
    ops.push(assetMerge(it.code, upd));
    const title = kind === 'issue' ? 'Cấp phát' : kind === 'return' ? 'Thu hồi' : 'Luân chuyển';
    const detail = kind === 'return'
      ? `Từ ${it.prevHolder || '—'} về ${upd.location || 'kho'}${f.condition ? ' · ' + f.condition : ''}${f.broken ? ' · Hỏng' : ''}${f.reason ? ' · ' + f.reason : ''}`
      : `${kind === 'transfer' ? `Từ ${it.prevHolder || '—'} sang ` : 'Giao cho '}${rec.toName || dept}${upd.location ? ' · ' + upd.location : ''}${f.reason ? ' · ' + f.reason : ''}`;
    ops.push(histOp(it.code, kind, title, detail, no, f.date));
  }
  ops.push(logOp(KIND[kind], no, codes.join(', ')));
  await B().commit(ops);
  return rec;
}

export async function doLoan(f) {
  const codes = [...f.codes];
  if (!codes.length) throw new Error('Chọn ít nhất một tài sản.');
  const emp = empById(f.borrowerId);
  if (!emp) throw new Error('Chọn người mượn.');
  if (!f.date || !f.due) throw new Error('Nhập ngày mượn và hạn trả.');
  if (f.due < f.date) throw new Error('Hạn trả phải sau ngày mượn.');
  const ops = [];
  const nos = [];
  for (const c of codes) {
    const a = assetByCode(c);
    const no = await nextNo('MT', 4);
    nos.push(no);
    ops.push({ op: 'set', path: 'loans/' + no, data: { no, code: c, name: a.name, borrowerId: emp.id, borrowerName: emp.name, dept: emp.dept || '', date: f.date, due: f.due, note: f.note || '', status: 'open', returnDate: '', returnCondition: '', at: nowIso(), by: who().name } });
    ops.push(assetMerge(c, { status: 'on_loan', holderId: emp.id, holderName: emp.name, dept: emp.dept || '' }));
    ops.push(histOp(c, 'loan', 'Cho mượn', `${emp.name} · hạn trả ${fmtDate(f.due)}${f.note ? ' · ' + f.note : ''}`, no, f.date));
  }
  ops.push(logOp('Cho mượn', nos.join(', '), codes.join(', ')));
  await B().commit(ops);
}
export async function doLoanReturn(loan, f) {
  const ops = [
    { op: 'merge', path: 'loans/' + loan.no, data: { status: 'closed', returnDate: f.date, returnCondition: f.condition || '' } },
    assetMerge(loan.code, { status: f.broken ? 'broken' : 'in_stock', holderId: '', holderName: '', dept: '', location: f.location || state.settings.warehouse || '' }),
    histOp(loan.code, 'return', 'Trả lại', `${loan.borrowerName}${f.condition ? ' · ' + f.condition : ''}${f.broken ? ' · Hỏng' : ''}`, loan.no, f.date),
    logOp('Nhận trả', loan.no, loan.code),
  ];
  await B().commit(ops);
}
export async function setStatus(code, status, note) {
  const a = assetByCode(code);
  const upd = { status };
  if (status === 'broken') upd.brokenAt = today();
  const titles = { broken: 'Báo hỏng', lost: 'Báo thất lạc', in_stock: 'Tìm thấy, nhập lại kho' };
  if (status === 'in_stock') Object.assign(upd, { holderId: '', holderName: '', dept: '', location: state.settings.warehouse || a.location || '' });
  await B().commit([assetMerge(code, upd), histOp(code, status === 'in_stock' ? 'create' : status, titles[status] || STATUS[status], note || ''), logOp(titles[status] || 'Đổi tình trạng', code, note || '')]);
}
export async function doDispose(f) {
  const codes = [...f.codes];
  if (!codes.length) throw new Error('Chọn ít nhất một tài sản.');
  if (!f.date || !f.method) throw new Error('Nhập ngày và hình thức thanh lý.');
  const no = await nextNo('TL', 4);
  const approver = f.approverId ? empById(f.approverId) : null;
  const items = codes.map(c => { const a = assetByCode(c); return { code: c, name: a.name, serial: a.serial || '', unit: a.unit || '', category: a.category || '', prevStatus: a.status, qty: a.qty || '1', brand: a.brand || '', supplier: a.supplier || '', dateUse: a.dateUse || '', dateEnd: a.dateEnd || addMonths(a.dateUse, a.months) || '', brokenAt: a.brokenAt || '', holderName: a.holderName || '', location: a.location || '', group: a.group || '' }; });
  const rec = { no, dept: f.dept || '', date: f.date, method: f.method, reason: f.reason || '', decisionNo: f.decisionNo || '', approverId: approver ? approver.id : '', approverName: approver ? approver.name : '', note: f.note || '', items, signedUrl: '', at: nowIso(), by: who().name };
  const ops = [{ op: 'set', path: 'disposals/' + no, data: rec }];
  for (const it of items) {
    ops.push(assetMerge(it.code, { status: 'disposed', holderId: '', holderName: '', disposalNo: no, disposedAt: f.date }));
    ops.push(histOp(it.code, 'dispose', 'Thanh lý', `${f.method}${f.reason ? ' · ' + f.reason : ''}${f.decisionNo ? ' · QĐ ' + f.decisionNo : ''}`, no, f.date));
  }
  ops.push(logOp('Thanh lý', no, codes.join(', ')));
  await B().commit(ops);
  return rec;
}
export async function deleteAsset(code) {
  await B().commit([{ op: 'delete', path: 'assets/' + docId(code) }, logOp('Xoá tài sản', code)]);
}

// Re-render while keeping focus + caret in the element that had it (search boxes).
export function keepFocus(fn) {
  const ae = document.activeElement;
  const k = ae && ae.dataset && ae.dataset.keep;
  const s = k ? ae.selectionStart : 0;
  fn();
  if (k) { const i = document.querySelector(`[data-keep="${k}"]`); if (i) { i.focus(); try { i.setSelectionRange(s, s); } catch (e) { /* ignore */ } } }
}


/* ---------------- Luân chuyển: đề nghị thay đổi (Changing) → chốt mới cập nhật sổ ---------------- */
export const CHANGE_FIELDS = [['location', 'Current Location'], ['holderName', 'User'], ['siteManager', 'Site Manager'], ['job', 'Job for Dept.']];
export const pendingChange = a => (a && a.change && a.change.no ? a.change : null);
export async function requestTransfer(f) {
  const codes = [...f.codes];
  if (!codes.length) throw new Error('Chọn ít nhất một tài sản.');
  if (!f.fromDate) throw new Error('Nhập From date.');
  if (!CHANGE_FIELDS.some(([k]) => f[k])) throw new Error('Nhập ít nhất một thông tin thay đổi (Location, User, Site Manager hoặc Job).');
  const busy = codes.filter(c => pendingChange(assetByCode(c)));
  if (busy.length) throw new Error(`Tài sản đang có thay đổi chờ chốt: ${busy.join(', ')}. Chốt hoặc huỷ phiếu đó trước.`);
  const emp = f.holderName ? state.employees.find(e => norm(e.name) === norm(f.holderName)) : null;
  const no = await nextNo('BBLC');
  const items = codes.map(c => {
    const a = assetByCode(c);
    const old = { location: a.location || '', holderName: a.holderName || '', holderId: a.holderId || '', siteManager: a.siteManager || '', job: a.job || '', dept: a.dept || '' };
    const nw = { ...old };
    for (const [k] of CHANGE_FIELDS) if (f[k]) nw[k] = f[k];
    if (f.holderName) { nw.holderId = emp ? emp.id : ''; nw.dept = f.dept || (emp && emp.dept) || old.dept; }
    else if (f.dept) nw.dept = f.dept;
    return { code: c, name: a.name, serial: a.serial || '', brand: a.brand || '', model: a.model || '', category: a.category || '', qty: a.qty || '1', unit: a.unit || '', old, new: nw, prevHolder: old.holderName, prevLocation: old.location };
  });
  const rec = {
    no, kind: 'transfer', status: 'pending', date: f.fromDate, items,
    fromName: [...new Set(items.map(i => i.old.holderName).filter(Boolean))].join(', '),
    toName: f.holderName || '', toId: emp ? emp.id : '', location: f.location || '', siteManager: f.siteManager || '', job: f.job || '', dept: f.dept || '',
    memo: f.memo || {}, reason: (f.memo && f.memo.purpose) || '', note: f.note || '', signedUrl: '', at: nowIso(), by: who().name,
  };
  const ops = [{ op: 'set', path: 'transfers/' + no, data: rec }];
  for (const it of items) {
    ops.push({ op: 'merge', path: 'assets/' + docId(it.code), data: { change: { no, fromDate: f.fromDate, ...Object.fromEntries(CHANGE_FIELDS.map(([k]) => [k, it.new[k]])), holderId: it.new.holderId, dept: it.new.dept, by: who().name, at: nowIso() }, updatedAt: nowIso() } });
    ops.push(histOp(it.code, 'transfer', 'Đề nghị luân chuyển (chờ chốt)', diffText(it.old, it.new), no, f.fromDate));
  }
  ops.push(logOp('Đề nghị luân chuyển', no, codes.join(', ')));
  await B().commit(ops);
  return rec;
}
export function diffText(o, n) {
  return CHANGE_FIELDS.filter(([k]) => (o[k] || '') !== (n[k] || '')).map(([k, l]) => `${l}: ${o[k] || '—'} → ${n[k] || '—'}`).join(' · ') || 'Không đổi';
}
export async function confirmTransfer(rec) {
  if (rec.status !== 'pending') throw new Error('Phiếu không ở trạng thái chờ chốt.');
  const ops = [];
  const done = [];
  for (const it of rec.items) {
    const a = assetByCode(it.code);
    if (!a) continue;
    const ch = pendingChange(a);
    const nw = ch && ch.no === rec.no ? { ...it.new, ...Object.fromEntries(CHANGE_FIELDS.map(([k]) => [k, ch[k] ?? it.new[k]])), holderId: ch.holderId ?? it.new.holderId, dept: ch.dept ?? it.new.dept } : it.new;
    const old = { location: a.location || '', holderName: a.holderName || '', siteManager: a.siteManager || '', job: a.job || '' };
    let status = a.status;
    if (['in_use', 'in_stock'].includes(a.status)) status = nw.holderName ? 'in_use' : 'in_stock';
    ops.push({ op: 'merge', path: 'assets/' + docId(it.code), data: { location: nw.location, holderName: nw.holderName, holderId: nw.holderId || '', siteManager: nw.siteManager, job: nw.job, dept: nw.dept || '', status, change: null, lastChangeAt: rec.date, updatedAt: nowIso() } });
    ops.push(histOp(it.code, 'transfer', 'Luân chuyển (đã chốt)', diffText(old, nw), rec.no, rec.date));
    done.push({ ...it, old: { ...it.old, ...old }, new: nw });
  }
  ops.push({ op: 'merge', path: 'transfers/' + rec.no, data: { status: 'done', items: done.length ? done : rec.items, confirmedAt: nowIso(), confirmedBy: who().name } });
  ops.push(logOp('Chốt luân chuyển', rec.no, rec.items.map(i => i.code).join(', ')));
  await B().commit(ops);
}
export async function cancelTransfer(rec, reason = '') {
  const ops = [];
  for (const it of rec.items) {
    const a = assetByCode(it.code);
    if (a && pendingChange(a) && a.change.no === rec.no) ops.push({ op: 'merge', path: 'assets/' + docId(it.code), data: { change: null, updatedAt: nowIso() } });
    ops.push(histOp(it.code, 'transfer', 'Huỷ đề nghị luân chuyển', reason, rec.no));
  }
  ops.push({ op: 'merge', path: 'transfers/' + rec.no, data: { status: 'cancelled', cancelledAt: nowIso(), cancelledBy: who().name, cancelReason: reason } });
  ops.push(logOp('Huỷ luân chuyển', rec.no, reason));
  await B().commit(ops);
}
