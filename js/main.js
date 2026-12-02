import { firebaseConfig } from './firebase-config.js';
import { createBackend } from './backend.js';
import {
  state, emit, onChange, can, h, icon, toast, errMsg, isDrawerOpen, initials, ROLES, DEFAULT_LISTS, DEFAULT_SETTINGS, match, nowIso, fmtDate, today, logOp,
} from './core.js';
import { pageDashboard, pageAssets, pageAsset, pageMoves, pageLoans, pageDisposals, assetForm, moveForm, loanForm, disposeForm } from './pages-ops.js';
import { pageAudits, pageAudit, pageEmployees, pageReports, pageLabels, pageLists, pageTemplates, pageUsers, pageLogs, pageSettings } from './pages-admin.js';

const root = document.getElementById('root');

// route: [render, permission or null, nav key]
const ROUTES = {
  dashboard: [pageDashboard, null, 'dashboard'],
  assets: [pageAssets, null, 'assets'],
  a: [pageAsset, null, 'assets'],
  moves: [pageMoves, 'moves', 'moves'],
  loans: [pageLoans, 'move', 'loans'],
  disposals: [pageDisposals, 'move', 'disposals'],
  audits: [pageAudits, null, 'audits'],
  audit: [pageAudit, null, 'audits'],
  employees: [pageEmployees, null, 'employees'],
  reports: [pageReports, 'reports', 'reports'],
  labels: [pageLabels, 'reports', 'labels'],
  lists: [pageLists, 'lists.edit', 'lists'],
  templates: [pageTemplates, 'lists.edit', 'templates'],
  users: [pageUsers, '*admin', 'users'],
  logs: [pageLogs, '*admin', 'logs'],
  settings: [pageSettings, '*admin', 'settings'],
};
const NAV = [
  ['Tổng quan', [['dashboard', 'home', 'Bảng điều khiển']]],
  ['Tài sản', [['assets', 'box', 'Danh sách tài sản'], ['moves', 'swap', 'Cấp phát & luân chuyển'], ['loans', 'clock', 'Mượn trả'], ['disposals', 'trash', 'Thanh lý'], ['audits', 'check', 'Kiểm kê']]],
  ['Nhân sự', [['employees', 'users', 'Nhân viên']]],
  ['Báo cáo', [['reports', 'chart', 'Báo cáo'], ['labels', 'qr', 'Tem QR']]],
  ['Hệ thống', [['lists', 'list', 'Danh mục'], ['templates', 'doc', 'Mẫu biên bản'], ['users', 'shield', 'Phân quyền'], ['logs', 'pulse', 'Nhật ký'], ['settings', 'gear', 'Cài đặt']]],
];

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { page: parts[0] || 'dashboard', arg: parts[1], sub: parts[2] };
}

/* ------------------------------------------------------------ boot */
(async function boot() {
  try {
    state.backend = await createBackend(firebaseConfig);
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="setup"><div class="card"><div class="bd"><h2>Không kết nối được Firebase</h2><p>${h(errMsg(e))}</p><p class="muted">Kiểm tra mạng và nội dung <span class="mono">js/firebase-config.js</span>.</p></div></div></div>`;
    return;
  }
  let started = false;
  state.backend.onAuth(async user => {
    state.user = user;
    if (!user) { started = false; stopWatch(); return showLogin(); }
    try {
      let prof = await state.backend.get('users/' + user.uid);
      if (!prof || prof.active === false) {
        root.innerHTML = `<div class="login-wrap"><div class="login"><div class="card"><h1>Chưa được cấp quyền</h1><p class="muted">Tài khoản <b>${h(user.email)}</b> ${prof ? 'đã bị khoá' : 'chưa được gán vai trò'}. Liên hệ Quản trị.</p><button class="btn" data-out>Đăng xuất</button></div></div></div>`;
        root.querySelector('[data-out]').onclick = () => state.backend.signOut();
        return;
      }
      state.profile = prof;
      if (!started) { started = true; startApp(); }
      state.backend.commit([{ op: 'merge', path: 'users/' + user.uid, data: { lastLogin: nowIso() } }]).catch(() => {});
    } catch (e) {
      console.error(e);
      root.innerHTML = `<div class="login-wrap"><div class="login"><div class="card"><h1>Lỗi tải tài khoản</h1><p>${h(errMsg(e))}</p><button class="btn" onclick="location.reload()">Thử lại</button></div></div></div>`;
    }
  });
})();

/* ------------------------------------------------------------ login */
async function showLogin() {
  let meta = null;
  try { meta = await state.backend.get('meta/app'); } catch (e) { console.warn(e); }
  const first = !meta;
  root.innerHTML = `<div class="login-wrap"><div class="login">
    <div class="card"><div style="display:flex;gap:10px;align-items:center"><span class="brand"><span class="logo" style="margin:0">${icon('box')}</span></span><div><b>Quản lý tài sản</b><div class="small muted">${h((meta && meta.company) || 'Taikisha Vietnam Engineering · HCM')}</div></div></div>
    ${first ? `<h1 style="margin-top:16px">Thiết lập lần đầu</h1><p class="muted small">Chưa có tài khoản nào. Tạo tài khoản <b>Quản trị</b> đầu tiên; sau đó Quản trị tạo tài khoản cho người khác trong mục Phân quyền.</p>
      <form data-first><div class="err" data-err></div>
      <div class="field"><label>Họ tên</label><input type="text" name="name" required></div>
      <div class="field"><label>Email</label><input type="email" name="email" autocomplete="username" required></div>
      <div class="field"><label>Mật khẩu (ít nhất 6 ký tự)</label><input type="password" name="pw" autocomplete="new-password" required></div>
      <button class="btn pri" style="width:100%;justify-content:center">Tạo tài khoản Quản trị</button></form>`
    : `<h1 style="margin-top:16px">Đăng nhập</h1><p class="muted small">Dùng tài khoản do Quản trị cấp.${location.hash.startsWith('#/a/') ? ' Đăng nhập xong sẽ mở đúng tài sản vừa quét.' : ''}</p>
      <form data-login><div class="err" data-err></div>
      <div class="field"><label>Email</label><input type="email" name="email" autocomplete="username" required></div>
      <div class="field"><label>Mật khẩu</label><input type="password" name="pw" autocomplete="current-password" required></div>
      <label class="small" style="display:flex;gap:6px;align-items:center;margin-bottom:12px"><input type="checkbox" name="remember" checked>Ghi nhớ đăng nhập trên máy này</label>
      <button class="btn pri" style="width:100%;justify-content:center">Đăng nhập</button></form>
      <p class="small"><a href="#" data-forgot>Quên mật khẩu?</a></p>${meta.loginNote ? `<p class="small muted">${h(meta.loginNote)}</p>` : ''}`}
    </div></div></div>`;
  const err = root.querySelector('[data-err]');
  const lf = root.querySelector('[data-login]');
  if (lf) {
    lf.onsubmit = async e => {
      e.preventDefault(); err.textContent = '';
      const b = lf.querySelector('button'); b.disabled = true;
      try { await state.backend.signIn(lf.email.value.trim(), lf.pw.value, lf.remember.checked); }
      catch (x) { err.textContent = errMsg(x); b.disabled = false; }
    };
    root.querySelector('[data-forgot]').onclick = async e => {
      e.preventDefault();
      const email = lf.email.value.trim();
      if (!email) { err.textContent = 'Nhập email trước, rồi bấm “Quên mật khẩu?”.'; return; }
      try { await state.backend.resetPassword(email); err.style.color = 'var(--good)'; err.textContent = 'Nếu email có tài khoản, link đặt lại mật khẩu đã được gửi tới ' + email + '.'; }
      catch (x) { err.textContent = errMsg(x); }
    };
  }
  const ff = root.querySelector('[data-first]');
  if (ff) ff.onsubmit = async e => {
    e.preventDefault(); err.textContent = '';
    const name = ff.name.value.trim(), email = ff.email.value.trim(), pw = ff.pw.value;
    if (!name || !email || pw.length < 6) { err.textContent = 'Nhập đủ họ tên, email và mật khẩu ít nhất 6 ký tự.'; return; }
    const b = ff.querySelector('button'); b.disabled = true;
    try {
      const uid = await state.backend.createAuthUser(email, pw);
      await state.backend.signIn(email, pw, true);
      await state.backend.commit([
        { op: 'set', path: 'users/' + uid, data: { name, email, role: 'admin', active: true, employeeId: '', createdAt: nowIso() } },
        { op: 'set', path: 'meta/app', data: { createdAt: nowIso(), company: DEFAULT_SETTINGS.company, loginNote: '' } },
      ]);
      location.reload();
    } catch (x) { console.error(x); err.textContent = errMsg(x); b.disabled = false; }
  };
}

/* ------------------------------------------------------------ data */
let unsubs = [];
function stopWatch() { unsubs.forEach(u => u()); unsubs = []; }
function startApp() {
  const cols = ['assets', 'employees', 'transfers', 'loans', 'audits', 'disposals', 'config'];
  if (can('*admin')) cols.push('users');
  for (const c of cols) {
    unsubs.push(state.backend.watch(c, list => {
      if (c === 'config') {
        const by = Object.fromEntries(list.map(d => [d.id, d]));
        const strip = o => { if (!o) return o; const { id, ...r } = o; return r; };
        state.lists = { ...structuredClone(DEFAULT_LISTS), ...(strip(by.lists) || {}) };
        state.settings = { ...structuredClone(DEFAULT_SETTINGS), ...(strip(by.settings) || {}) };
        state.settings.label = { ...DEFAULT_SETTINGS.label, ...(state.settings.label || {}) };
        state.templates = strip(by.templates) || {};
      } else state[c] = list;
      state.ready[c] = true;
      emit();
    }, e => toast('Không đọc được dữ liệu ' + c + ': ' + errMsg(e), true)));
  }
  renderShell();
  onChange(() => { if (isDrawerOpen()) { pendingRender = true; return; } renderPage(true); updateNav(); });
  window.addEventListener('hashchange', () => { renderPage(); updateNav(); closeSide(); });
  // re-render once a drawer closes if data changed while it was open
  new MutationObserver(() => { if (pendingRender && !isDrawerOpen()) { pendingRender = false; renderPage(true); updateNav(); } }).observe(document.getElementById('overlay-root'), { childList: true });
}
let pendingRender = false;

/* ------------------------------------------------------------ shell */
function renderShell() {
  const p = state.profile;
  const demo = state.backend.mode === 'demo';
  root.innerHTML = `${demo ? `<div class="demo-bar"><b>Chế độ dùng thử:</b> dữ liệu chỉ lưu trong trình duyệt này. Chưa nối Firebase (xem README). <a href="#/settings">Tạo dữ liệu mẫu</a></div>` : ''}
  <div class="app"><aside class="side"><div class="brand"><span class="logo">${icon('box')}</span><div><b>Quản lý tài sản</b><span data-company>${h(state.settings.company)}</span></div></div><nav class="nav" data-nav></nav></aside>
  <div class="main"><header class="top"><button class="icon-btn menu-btn" data-menu aria-label="Menu">${icon('menu')}</button>
    <div class="search">${icon('search')}<input type="search" placeholder="Tìm tài sản, nhân viên, trang" data-gs><div class="results hidden" data-gr></div></div>
    <span class="sp"></span><span class="small muted hide-m" style="white-space:nowrap">${new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
    ${can('asset.edit') || can('move') || can('move.request') ? `<div style="position:relative"><button class="btn pri" data-new>${icon('plus')}Tạo mới</button><div class="menu hidden" data-newmenu>
      ${can('asset.edit') ? '<button data-n="asset">Thêm tài sản</button>' : ''}${can('move') ? '<button data-n="issue">Cấp phát</button>' : ''}${can('move.request') ? '<button data-n="transfer">Luân chuyển</button>' : ''}${can('move') ? '<button data-n="return">Thu hồi</button><button data-n="loan">Cho mượn</button><button data-n="dispose">Thanh lý</button>' : ''}</div></div>` : ''}
    <div class="user-chip" data-user><span class="avatar">${initials(p.name)}</span><div><b>${h(p.name)}</b><span>${h(ROLES[p.role] || p.role)}</span></div>
      <div class="menu hidden" data-usermenu><div class="small muted" style="padding:6px 10px">${h(p.email || state.user.email)}</div>${demo ? '' : '<button data-u="pw">Đổi mật khẩu (gửi email)</button>'}<button data-u="out">Đăng xuất</button></div></div>
  </header><main class="content" id="page"></main></div></div>`;
  updateNav();
  renderPage();
  const side = root.querySelector('.side');
  root.querySelector('[data-menu]').onclick = () => side.classList.toggle('open');
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-user]')) root.querySelector('[data-usermenu]').classList.add('hidden');
    if (!e.target.closest('[data-new]') && root.querySelector('[data-newmenu]')) root.querySelector('[data-newmenu]').classList.add('hidden');
    if (!e.target.closest('.search')) root.querySelector('[data-gr]').classList.add('hidden');
    if (side.classList.contains('open') && !e.target.closest('.side') && !e.target.closest('[data-menu]')) side.classList.remove('open');
  });
  root.querySelector('[data-user]').onclick = e => { if (e.target.closest('[data-u]')) return; root.querySelector('[data-usermenu]').classList.toggle('hidden'); };
  root.querySelectorAll('[data-u]').forEach(b => b.onclick = async () => {
    if (b.dataset.u === 'out') return state.backend.signOut();
    try { await state.backend.resetPassword(p.email || state.user.email); toast('Đã gửi link đổi mật khẩu tới email của bạn'); } catch (e) { toast(errMsg(e), true); }
  });
  const nb = root.querySelector('[data-new]');
  if (nb) {
    nb.onclick = () => root.querySelector('[data-newmenu]').classList.toggle('hidden');
    root.querySelectorAll('[data-n]').forEach(b => b.onclick = e => {
      e.stopPropagation(); root.querySelector('[data-newmenu]').classList.add('hidden');
      ({ asset: () => assetForm(null), issue: () => moveForm('issue'), return: () => moveForm('return'), transfer: () => moveForm('transfer'), loan: () => loanForm(), dispose: () => disposeForm() })[b.dataset.n]();
    });
  }
  // global search
  const gs = root.querySelector('[data-gs]'), gr = root.querySelector('[data-gr]');
  gs.oninput = () => {
    const q = gs.value.trim();
    if (!q) { gr.classList.add('hidden'); return; }
    const pages = NAV.flatMap(g => g[1]).filter(([k, , l]) => allowed(k) && match(q, l)).slice(0, 3).map(([k, , l]) => `<a href="#/${k}">${icon('list')} ${h(l)}</a>`);
    const as = state.assets.filter(a => match(q, a.code, a.name, a.serial, a.holderName)).slice(0, 8).map(a => `<a href="#/a/${encodeURIComponent(a.code)}"><b>${h(a.name)}</b> <span class="muted mono small">${h(a.code)}</span></a>`);
    const es = state.employees.filter(e => match(q, e.name, e.code, e.phone)).slice(0, 5).map(e => `<a href="#/employees/all/${encodeURIComponent(e.id)}">${icon('user')} ${h(e.name)} <span class="muted small">${h(e.dept || '')}</span></a>`);
    const all = [...pages, ...as, ...es];
    gr.innerHTML = all.length ? all.join('') : '<div class="empty" style="padding:14px">Không thấy kết quả</div>';
    gr.classList.remove('hidden');
  };
  gs.onkeydown = e => { if (e.key === 'Enter') { const a = gr.querySelector('a'); if (a) { location.hash = a.getAttribute('href'); gs.value = ''; gr.classList.add('hidden'); } } if (e.key === 'Escape') { gs.value = ''; gr.classList.add('hidden'); } };
  gr.onclick = () => { gs.value = ''; gr.classList.add('hidden'); };
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); gs.focus(); } });
}
function allowed(key) { const r = ROUTES[key]; return !r || !r[1] || can(r[1]); }
function closeSide() { const s = root.querySelector('.side'); if (s) s.classList.remove('open'); }
function updateNav() {
  const nav = root.querySelector('[data-nav]');
  if (!nav) return;
  const cur = (ROUTES[parseHash().page] || [])[2];
  const t = today();
  const counts = {
    assets: state.assets.filter(a => a.status !== 'disposed').length,
    moves: [state.transfers.filter(x => x.status === 'pending').length, true],
    loans: [state.loans.filter(l => l.status === 'open' && l.due < t).length, true],
    disposals: [state.assets.filter(a => a.status === 'broken').length, true],
    audits: state.audits.filter(a => a.status === 'open').length,
    employees: state.employees.filter(e => e.active !== false).length,
  };
  nav.innerHTML = NAV.map(([g, items]) => {
    const vis = items.filter(([k]) => allowed(k));
    if (!vis.length) return '';
    return `<div class="grp">${g}</div>${vis.map(([k, ic, l]) => { let c = counts[k], red = false; if (Array.isArray(c)) { red = c[1]; c = c[0]; } return `<a href="#/${k}" class="${k === cur ? 'on' : ''}">${icon(ic)}${h(l)}${c ? `<span class="cnt ${red ? 'red' : ''}">${c}</span>` : ''}</a>`; }).join('')}`;
  }).join('');
  const co = root.querySelector('[data-company]'); if (co) co.textContent = state.settings.company;
}
function renderPage(isRefresh) {
  const el = document.getElementById('page');
  if (!el) return;
  const { page, arg, sub } = parseHash();
  const r = ROUTES[page];
  // keep focus/caret in a search box across data refreshes
  const ae = document.activeElement;
  const keep = ae && ae.dataset && ae.dataset.keep ? { k: ae.dataset.keep, s: ae.selectionStart } : null;
  const y = window.scrollY;
  if (!r) { el.innerHTML = '<div class="card"><div class="empty">Không có trang này. <a href="#/dashboard">Về bảng điều khiển</a></div></div>'; return; }
  if (r[1] && !can(r[1])) { el.innerHTML = '<div class="card"><div class="empty">Tài khoản của bạn không có quyền xem trang này.</div></div>'; return; }
  try { r[0](el, arg, sub); } catch (e) { console.error(e); el.innerHTML = `<div class="card"><div class="empty">Lỗi hiển thị: ${h(e.message)}</div></div>`; }
  if (isRefresh) window.scrollTo(0, y); else window.scrollTo(0, 0);
  if (keep) { const i = el.querySelector(`[data-keep="${keep.k}"]`); if (i) { i.focus(); try { i.setSelectionRange(keep.s, keep.s); } catch (e) { /* search inputs */ } } }
}
