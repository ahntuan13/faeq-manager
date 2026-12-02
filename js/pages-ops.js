// Pages: dashboard, assets, asset detail, moves (cấp phát/thu hồi/luân chuyển), loans, disposals.
import {
  state, STATUS, STATUS_COLOR, KIND, GROUPS, AUDIT_RES, can, h, fmtDate, fmtDateTime, today, daysBetween, match, sortBy, initials,
  statusBadge, empById, assetByCode, activeAssets, heldBy, icon, toast, errMsg, confirmBox, openDrawer, val, field, inp, sel, combo,
  empSel, keeperId, assetPicker, exportXlsx, readXlsx, pickFile, saveAsset, importAssets, suggestCode, doMove, doLoan, doLoanReturn,
  setStatus, doDispose, deleteAsset, assetUrl, qrDataUrl, docId, logOp, histOp, nowIso,
  keepFocus, GROUP_LABEL, depr, deprBadge, DEPR, addMonths, normCategory, normType, norm, pad,
  requestTransfer, confirmTransfer, cancelTransfer, pendingChange, diffText, CHANGE_FIELDS,
} from './core.js';
import { printMove, printDisposal, printLabels, tpl } from './print.js';
import { recordAudit } from './pages-admin.js';

export const ui = {};
const U = (k, d) => (ui[k] = ui[k] || d);
const go = p => { location.hash = '#/' + p; };
const PAGE = 50;

function pageHead(crumb, title, sub, acts = '') {
  return `<div class="crumb">${h(crumb)}</div><div class="ph"><div><h1>${h(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="acts">${acts}</div></div>`;
}
const tabsHtml = (tabs, cur) => `<div class="tabs">${tabs.map(t => `<button class="tab ${t.k === cur ? 'on' : ''}" data-tab="${h(t.k)}">${h(t.l)}${t.n !== undefined ? `<span class="n">${t.n}</span>` : ''}</button>`).join('')}</div>`;
function bindTabs(el, st, key = 'tab', rerender) { el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st[key] = b.dataset.tab; st.page = 0; rerender(); }); }
function pager(total, st) {
  const pages = Math.ceil(total / PAGE);
  if (pages <= 1) return '';
  return `<div class="pager">Trang ${st.page + 1}/${pages} <button class="btn sm" data-pg="-1" ${st.page ? '' : 'disabled'}>‹</button><button class="btn sm" data-pg="1" ${st.page + 1 < pages ? '' : 'disabled'}>›</button></div>`;
}
function bindPager(el, st, rerender) { el.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => { st.page += +b.dataset.pg; rerender(); }); }
const filterSel = (key, label, opts, v) => `<select data-f="${key}" style="width:auto">${[`<option value="">${h(label)}</option>`].concat(opts.map(o => `<option ${o === v ? 'selected' : ''}>${h(o)}</option>`)).join('')}</select>`;
function bindFilters(el, st, rerender) {
  el.querySelectorAll('[data-f]').forEach(s => s.onchange = () => { st[s.dataset.f] = s.value; st.page = 0; rerender(); });
  const q = el.querySelector('[data-q]');
  if (q) q.oninput = () => { st.q = q.value; st.page = 0; rerender(); };
}
const uniq = arr => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
export const empLink = (id, name) => id ? `<a href="#/employees/all/${encodeURIComponent(id)}">${h(name)}</a>` : h(name || '');

/* ================= DASHBOARD ================= */
export function pageDashboard(el) {
  const A = state.assets, act = activeAssets();
  const by = s => A.filter(a => a.status === s).length;
  const t = today();
  const overdue = state.loans.filter(l => l.status === 'open' && l.due < t);
  const leftHolding = state.employees.filter(e => e.active === false && heldBy(e.id).length);
  const openAudits = state.audits.filter(a => a.status === 'open');
  const remind = +state.settings.signedRemindDays || 30;
  const unsigned = state.transfers.filter(x => x.status !== 'cancelled' && x.status !== 'pending' && !x.signedUrl && daysBetween(x.date, t) > remind).length + state.disposals.filter(x => !x.signedUrl && daysBetween(x.date, t) > remind).length;
  const todo = [
    { n: overdue.length, t: 'Mượn quá hạn chưa trả', s: 'Nhắc người mượn trả lại', href: '#/loans/late', ic: 'clock', c: 'var(--bad)', bg: 'var(--bad-soft)' },
    { n: by('broken'), t: 'Hỏng, chờ thanh lý', s: 'Lập phiếu thanh lý', href: '#/assets/broken', ic: 'alert', c: 'var(--bad)', bg: 'var(--bad-soft)' },
    { n: by('lost'), t: 'Thất lạc', s: 'Tìm lại hoặc thanh lý', href: '#/assets/lost', ic: 'search', c: 'var(--warn)', bg: 'var(--warn-soft)' },
    { n: leftHolding.length, t: 'Nhân viên đã nghỉ còn giữ tài sản', s: 'Lập phiếu thu hồi', href: '#/employees/left', ic: 'user', c: 'var(--warn)', bg: 'var(--warn-soft)' },
    { n: state.transfers.filter(x => x.status === 'pending').length, t: 'Luân chuyển chờ chốt', s: 'Đối chiếu thông tin cũ – mới rồi chốt', href: '#/moves/pending', ic: 'swap', c: 'var(--warn)', bg: 'var(--warn-soft)' },
    { n: openAudits.length, t: 'Đợt kiểm kê chưa áp dụng', s: 'Kiểm xong thì áp dụng kết quả vào sổ', href: '#/audits', ic: 'check', c: 'var(--accent)', bg: 'var(--accent-soft)' },
    { n: unsigned, t: 'Biên bản chưa có bản ký', s: `Quá ${remind} ngày chưa gắn bản ký`, href: '#/moves/unsigned', ic: 'doc', c: 'var(--info)', bg: 'var(--info-soft)' },
  ];
  const total = act.length || 1;
  const recent = sortBy(state.transfers, x => x.at).reverse().slice(0, 6);
  el.innerHTML = pageHead('Tổng quan', 'Bảng điều khiển', `${h(state.settings.company)} · số liệu đến ${fmtDate(t)}`,
    (can('move') ? `<button class="btn" data-go="moves">${icon('swap')}Cấp phát & thu hồi</button>` : '') + (can('asset.edit') ? `<button class="btn pri" data-add>${icon('plus')}Thêm tài sản</button>` : '')) +
    `<div class="stats">
      <div class="stat link" data-go="assets/active"><div class="lb">Đang quản lý</div><div class="v">${act.length}</div><div class="s">Chưa thanh lý</div></div>
      <div class="stat link" data-go="assets/in_use"><div class="lb">Đang sử dụng</div><div class="v">${by('in_use')}</div><div class="s">Đã giao cho người dùng</div></div>
      <div class="stat link" data-go="assets/in_stock"><div class="lb">Trong kho</div><div class="v">${by('in_stock')}</div><div class="s">Sẵn sàng cấp phát</div></div>
      <div class="stat link" data-go="assets/on_loan"><div class="lb">Đang cho mượn</div><div class="v">${by('on_loan')}</div><div class="s">${overdue.length} quá hạn</div></div>
      <div class="stat link" data-go="assets/issue"><div class="lb">Cần xử lý</div><div class="v">${by('broken') + by('lost')}</div><div class="s">Hỏng, thất lạc</div></div>
    </div>
    <div class="grid g-main">
      <div class="card"><div class="hd"><div><h3>Việc cần xử lý</h3><div class="sub">Bấm vào từng dòng để xem chi tiết</div></div></div>
        <div class="bd todo">${todo.map(x => `<a href="${x.href}"><span class="ic" style="background:${x.bg};color:${x.c}">${icon(x.ic)}</span><span><div class="t">${h(x.t)}</div><div class="s">${h(x.s)}</div></span><span class="n" style="color:${x.n ? x.c : 'var(--ink-3)'}">${x.n}</span></a>`).join('')}</div></div>
      <div class="card"><div class="hd"><div><h3>Tình trạng tài sản</h3><div class="sub">Không tính tài sản đã thanh lý</div></div></div>
        <div class="bd bars">${['in_use', 'in_stock', 'on_loan', 'broken', 'lost'].map(s => { const n = by(s); return `<div class="r" style="grid-template-columns:110px 1fr 36px"><span>${STATUS[s]}</span><div class="b"><span style="width:${n / total * 100}%;background:${STATUS_COLOR[s]}"></span></div><b class="right">${n}</b></div>`; }).join('')}
        <div class="muted small" style="margin-top:8px">Đã thanh lý: ${by('disposed')}</div></div></div>
    </div>
    <div class="card" style="margin-top:14px"><div class="hd"><h3>Giao nhận gần đây</h3><span style="flex:1"></span><a href="#/moves">Xem tất cả</a></div>
      <div class="tbl-wrap">${recent.length ? `<table class="tbl"><tbody>${recent.map(r => `<tr class="click" data-move="${h(r.no)}"><td class="nowrap"><div class="t1">${fmtDate(r.date)}</div><div class="t2 mono">${h(r.no)}</div></td><td><span class="badge b-${r.kind}">${KIND[r.kind]}</span></td><td>${h(r.items[0] && r.items[0].name)}${r.items.length > 1 ? ` <span class="muted">+${r.items.length - 1}</span>` : ''}</td><td class="hide-m">${h(r.kind === 'return' ? r.fromName : r.toName || r.dept)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Chưa có phiếu giao nhận</div>'}</div></div>`;
  el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  const add = el.querySelector('[data-add]'); if (add) add.onclick = () => assetForm(null);
  el.querySelectorAll('[data-move]').forEach(r => r.onclick = () => showMove(state.transfers.find(x => x.no === r.dataset.move)));
}

/* ================= ASSETS ================= */
const ASSET_TABS = [
  ['active', 'Đang quản lý', a => a.status !== 'disposed'], ['in_use', 'Đang sử dụng', a => a.status === 'in_use'],
  ['in_stock', 'Spare / trong kho', a => a.status === 'in_stock'], ['on_loan', 'Cho mượn', a => a.status === 'on_loan'],
  ['issue', 'Cần xử lý', a => a.status === 'broken' || a.status === 'lost'], ['broken', 'Hỏng', a => a.status === 'broken'],
  ['lost', 'Thất lạc', a => a.status === 'lost'], ['disposed', 'Đã thanh lý', a => a.status === 'disposed'],
  ['changing', 'Chờ chốt thay đổi', a => !!(a.change && a.change.no)], ['all', 'Tất cả', () => true],
];
const GROUP_BY = { siteManager: 'Site Manager', location: 'Vị trí / dự án', dept: 'Phòng ban', category: 'Nhóm tài sản', holderName: 'Người sử dụng', '': 'Không nhóm' };
const EMPTY_GROUP = { siteManager: '(Chưa có Site Manager)', location: '(Chưa có vị trí)', dept: '(Chưa có phòng ban)', category: '(Chưa phân nhóm)', holderName: '(Chưa giao)' };
function changeCells(a) {
  const c = a.change && a.change.no ? a.change : null;
  if (!c) return '<td class="chg chg-first"></td><td class="chg"></td><td class="chg"></td><td class="chg"></td><td class="chg"></td>';
  const cell = (k, first) => { const same = (a[k] || '') === (c[k] || ''); return `<td class="chg on${first ? ' chg-first' : ''}">${same ? `<span class="muted">${h(c[k] || '')}</span>` : `<b>${h(c[k] || '—')}</b>`}</td>`; };
  return `<td class="chg on chg-first nowrap" title="Phiếu ${h(c.no)} · ${h(c.by || '')}">${fmtDate(c.fromDate)}<div class="t2 mono">${h(c.no)}</div></td>${cell('location')}${cell('holderName')}${cell('siteManager')}${cell('job')}`;
}
const noKey = a => String(a.no ?? '').padStart(6, '0') + '|' + a.code;
export function pageAssets(el, arg) {
  const st = U('assets', { tab: 'active', q: '', page: 0, sel: new Set(), by: 'siteManager' });
  if (arg && st._arg !== arg) { st.tab = arg; st._arg = arg; st.page = 0; }
  const rr = () => keepFocus(() => pageAssets(el));
  const tabDef = ASSET_TABS.find(t => t[0] === st.tab) || ASSET_TABS[0];
  const A = state.assets;
  let rows = A.filter(tabDef[2]).filter(a => (!st.cat || a.category === st.cat) && (!st.grp || a.group === st.grp) && (!st.dep || depr(a).k === st.dep)
    && (!st.sm || (a.siteManager || '') === st.sm) && (!st.loc || (a.location || '') === st.loc)
    && match(st.q, a.code, a.name, a.serial, a.holderName, a.location, a.siteManager, a.category, a.job, a.dept));
  const gk = a => (st.by ? (a[st.by] || '') : '');
  rows = [...rows].sort((x, y) => (st.by ? (gk(x) ? 0 : 1) - (gk(y) ? 0 : 1) || gk(x).localeCompare(gk(y), 'vi') : 0) || noKey(x).localeCompare(noKey(y), 'vi', { numeric: true }));
  const size = 100;
  const pages = Math.ceil(rows.length / size);
  if (st.page >= pages) st.page = Math.max(0, pages - 1);
  const shown = rows.slice(st.page * size, (st.page + 1) * size);
  for (const c of [...st.sel]) if (!assetByCode(c)) st.sel.delete(c);
  const allOn = shown.length && shown.every(a => st.sel.has(a.code));
  const groupCount = {};
  if (st.by) rows.forEach(a => { const k = gk(a); groupCount[k] = (groupCount[k] || 0) + 1; });
  const showSM = st.by !== 'siteManager';
  const COLN = (showSM ? 10 : 9) + 5;
  let last = null;
  const body = shown.map(a => {
    let head = '';
    if (st.by && gk(a) !== last) { last = gk(a); head = `<tr class="grp-row"><td colspan="${COLN}"><b>${h(last || EMPTY_GROUP[st.by])}</b> <span class="muted">· ${groupCount[last]} tài sản</span></td></tr>`; }
    const end = a.dateEnd || addMonths(a.dateUse, a.months);
    return head + `<tr class="click" data-code="${h(a.code)}"><td data-stop><input type="checkbox" data-sel="${h(a.code)}" ${st.sel.has(a.code) ? 'checked' : ''}></td>
      <td class="muted hide-m">${h(a.no ?? '')}</td>
      <td class="nowrap hide-m">${h(a.category)}${a.group ? `<div><span class="tag" title="${h(GROUP_LABEL[a.group] || '')}">${h(a.group)}</span></div>` : ''}</td>
      <td><div class="t1">${h(a.name)}${a.qty && String(a.qty) !== '1' ? ` <span class="muted">× ${h(a.qty)}</span>` : ''}</div><div class="t2 mono">${h(a.code)}${a.serial ? ' · S/N ' + h(a.serial) : ''}</div></td>
      <td>${statusBadge(a.status)}</td>
      <td class="nowrap">${deprBadge(a)}${a.dateUse || end ? `<div class="t2">${a.months ? h(a.months) + ' th · ' : ''}${fmtDate(a.dateUse)}${end ? ' → ' + fmtDate(end) : ''}</div>` : ''}</td>
      <td>${h(a.location)}${a.job ? `<div class="t2">Job ${h(a.job)}</div>` : ''}</td><td>${a.holderName ? h(a.holderName) : '<span class="muted">—</span>'}${a.dept ? `<div class="t2">${h(a.dept)}</div>` : ''}</td>${showSM ? `<td class="hide-m">${h(a.siteManager)}</td>` : ''}${changeCells(a)}</tr>`;
  }).join('');
  const opts = f => uniq(A.map(f));
  el.innerHTML = pageHead('Tài sản', 'Danh sách tài sản', `${activeAssets().length} tài sản đang quản lý · ${uniq(activeAssets().map(a => a.siteManager)).length} Site Manager · ${uniq(activeAssets().map(a => a.location)).length} vị trí`,
    `<button class="btn" data-x="export">${icon('down')}Xuất Excel</button>` +
    (can('asset.edit') ? `<button class="btn" data-x="import">${icon('up')}Nhập từ Excel</button><button class="btn pri" data-x="add">${icon('plus')}Thêm tài sản</button>` : '')) +
    tabsHtml(ASSET_TABS.map(t => ({ k: t[0], l: t[1], n: A.filter(t[2]).length })), st.tab) +
    `<div class="card"><div class="toolbar"><input type="search" data-q data-keep="assets-q" placeholder="Tìm mã, tên, serial, user, vị trí, site manager" value="${h(st.q)}">
      <label class="small muted nowrap">Nhóm theo <select data-by style="width:auto">${Object.entries(GROUP_BY).map(([k, l]) => `<option value="${k}" ${k === st.by ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <span class="count">${rows.length} kết quả</span></div>
      <div class="toolbar" style="padding-top:0;border-top:0">
      ${filterSel('cat', 'Tất cả nhóm tài sản', uniq(state.lists.categories.map(c => c.name).concat(A.map(a => a.category))), st.cat)}
      <select data-f="grp" style="width:auto"><option value="">Tất cả Type of FA</option>${GROUPS.map(g => `<option value="${g}" ${g === st.grp ? 'selected' : ''}>${h(GROUP_LABEL[g])}</option>`).join('')}</select>
      <select data-f="dep" style="width:auto"><option value="">Mọi tình trạng khấu hao</option>${Object.entries(DEPR).map(([k, l]) => `<option value="${k}" ${k === st.dep ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${filterSel('sm', 'Tất cả Site Manager', opts(a => a.siteManager), st.sm)}${filterSel('loc', 'Tất cả vị trí', opts(a => a.location), st.loc)}
      ${st.cat || st.grp || st.dep || st.sm || st.loc || st.q ? '<button class="btn sm ghost" data-x="reset">Xoá lọc</button>' : ''}</div>
      ${st.sel.size ? `<div class="toolbar" style="background:#faf9ff"><b>Đã chọn ${st.sel.size}</b><button class="btn sm" data-x="labels">${icon('qr')}In tem</button>${can('move') ? `<button class="btn sm" data-x="issue">Cấp phát</button>` : ''}${can('move.request') ? `<button class="btn sm" data-x="transfer">Luân chuyển</button>` : ''}${can('move') ? `<button class="btn sm" data-x="return">Thu hồi</button>` : ''}${can('move') && [...st.sel].some(c => pendingChange(assetByCode(c))) ? `<button class="btn sm pri" data-x="confirm">${icon('check')}Chốt thay đổi</button>` : ''}<button class="btn sm ghost" data-x="clear">Bỏ chọn</button></div>` : ''}
      <div class="tbl-wrap">${rows.length ? `<table class="tbl dense"><thead><tr class="th-top"><th colspan="${COLN - 5}"></th><th colspan="5" class="chg chg-first chg-head">Changing <span style="font-weight:400;text-transform:none">· thông tin mới chờ chốt</span></th></tr><tr><th style="width:30px"><input type="checkbox" data-all ${allOn ? 'checked' : ''}></th><th class="hide-m">No</th><th class="hide-m">Group / Type</th><th>FA Name / New code</th><th>Status</th><th>Khấu hao</th><th>Current location</th><th>User</th>${showSM ? '<th class="hide-m">Site Manager</th>' : ''}<th class="chg chg-first">From date</th><th class="chg">Current location</th><th class="chg">User</th><th class="chg">Site Manager</th><th class="chg">Job number</th></tr></thead><tbody>${body}</tbody></table>`
      : `<div class="empty">${A.length ? 'Không có tài sản phù hợp' : 'Chưa có tài sản nào. Bấm “Nhập từ Excel” để nhập file FA master list, hoặc “Thêm tài sản”.'}</div>`}</div>
      ${pages > 1 ? `<div class="pager">Trang ${st.page + 1}/${pages} <button class="btn sm" data-pg="-1" ${st.page ? '' : 'disabled'}>‹</button><button class="btn sm" data-pg="1" ${st.page + 1 < pages ? '' : 'disabled'}>›</button></div>` : ''}</div>`;
  bindTabs(el, st, 'tab', rr); bindFilters(el, st, rr); bindPager(el, st, rr);
  el.querySelector('[data-by]').onchange = e => { st.by = e.target.value; st.page = 0; rr(); };
  el.querySelectorAll('tr[data-code]').forEach(r => r.onclick = e => { if (e.target.closest('[data-stop]')) return; go('a/' + encodeURIComponent(r.dataset.code)); });
  el.querySelectorAll('[data-sel]').forEach(c => c.onchange = () => { c.checked ? st.sel.add(c.dataset.sel) : st.sel.delete(c.dataset.sel); rr(); });
  const all = el.querySelector('[data-all]');
  if (all) all.onchange = () => { shown.forEach(a => all.checked ? st.sel.add(a.code) : st.sel.delete(a.code)); rr(); };
  const X = {
    export: () => exportXlsx(`FA-master-list-${today()}.xlsx`, rows.map(assetRow), 'Data'),
    import: importAssetsFlow,
    add: () => assetForm(null),
    reset: () => { Object.assign(st, { cat: '', grp: '', dep: '', sm: '', loc: '', q: '', page: 0 }); rr(); },
    labels: () => labelDialog(state.assets.filter(a => st.sel.has(a.code))),
    issue: () => moveForm('issue', [...st.sel]), transfer: () => moveForm('transfer', [...st.sel]), return: () => moveForm('return', [...st.sel]),
    clear: () => { st.sel.clear(); rr(); },
    confirm: async () => {
      const nos = [...new Set([...st.sel].map(c => pendingChange(assetByCode(c))).filter(Boolean).map(c => c.no))];
      for (const no of nos) await confirmFlow(state.transfers.find(t => t.no === no));
    },
  };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}

/* Columns of the FA master list form (sheet "Data") — import & export use the same headers */
const FORM_COLS = [
  ['no', 'No'], ['category', 'Group'], ['name', 'FA Name'], ['code', 'New code'], ['serial', 'Serial Number'], ['group', 'Type of FA'],
  ['qty', 'Quantity'], ['statusText', 'Status'], ['months', 'Months (allocation)'], ['dateUse', 'Date of using'], ['dateEnd', 'Date of ending'],
  ['location', 'Curent Location'], ['holderName', 'User'], ['siteManager', 'Site Manager'],
];
const STATUS_OUT = { in_use: 'Use', in_stock: 'Spare', broken: 'Broken', lost: 'Lost', on_loan: 'Use', disposed: 'Disposed' };
function statusIn(v) {
  const s = norm(v).trim();
  if (!s) return '';
  if (/^(use|using|dang su dung|in use)/.test(s)) return 'in_use';
  if (/^(spare|du phong|trong kho|in stock|stock)/.test(s)) return 'in_stock';
  if (/^(broken|hong|damage)/.test(s)) return 'broken';
  if (/^(lost|that lac|mat)/.test(s)) return 'lost';
  if (/^(disposed|thanh ly|liquidat)/.test(s)) return 'disposed';
  return '';
}
function assetRow(a) {
  const o = {};
  for (const [k, l] of FORM_COLS) {
    if (k === 'statusText') o[l] = STATUS_OUT[a.status] || a.status;
    else if (k === 'dateUse' || k === 'dateEnd') o[l] = fmtDate(k === 'dateEnd' ? (a.dateEnd || addMonths(a.dateUse, a.months)) : a.dateUse);
    else o[l] = a[k] ?? '';
  }
  o['Job number'] = a.job || '';
  const c = a.change && a.change.no ? a.change : {};
  o['Changing - From date'] = fmtDate(c.fromDate); o['Changing - Current Location'] = c.location || ''; o['Changing - User'] = c.holderName || ''; o['Changing - Site Manager'] = c.siteManager || ''; o['Changing - Job number'] = c.job || ''; o['Changing - Số phiếu'] = c.no || '';
  o['Khấu hao'] = depr(a).l;
  o['Tình trạng (app)'] = STATUS[a.status] || a.status;
  o['Phòng ban'] = a.dept || '';
  return o;
}
// Find the header row (contains "New code"/"FA Name" or "Mã tài sản"), then read rows under it.
function parseFormRows(aoa) {
  const key = c => norm(String(c ?? '')).replace(/\s+/g, ' ').trim();
  const hi = aoa.findIndex(r => r && r.some(c => /^(new code|ma tai san)$/.test(key(c))) && r.some(c => /^(fa name|ten tai san)$/.test(key(c))));
  if (hi < 0) throw new Error('Không thấy dòng tiêu đề có cột “New code” và “FA Name”.');
  const hdr = aoa[hi].map(key);
  const find = (...names) => hdr.findIndex(x => names.some(n => x === n || x.startsWith(n)));
  const idx = {
    no: find('no', 'stt'), category: find('group', 'nhom tai san', 'loai'), name: find('fa name', 'ten tai san'), code: find('new code', 'ma tai san'),
    serial: find('serial', 'so serial'), group: find('type of fa', 'type'), qty: find('quantity', 'so luong'), statusText: find('status', 'tinh trang'),
    months: find('months', 'so thang'), dateUse: find('date of using', 'ngay su dung'), dateEnd: find('date of ending', 'ngay het'),
    location: find('curent location', 'current location', 'vi tri'), holderName: find('user', 'nguoi su dung'), siteManager: find('site manager'),
  };
  const cell = (r, k) => (idx[k] >= 0 ? r[idx[k]] : '');
  const toIso = v => {
    if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${pad(v.getMonth() + 1, 2)}-${pad(v.getDate(), 2)}`;
    const s = String(v ?? '').trim(); if (!s) return '';
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${pad(m[2], 2)}-${pad(m[3], 2)}`;
    m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/); if (m) return `${m[3]}-${pad(m[2], 2)}-${pad(m[1], 2)}`;
    if (/^\d{5}$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + +s * 864e5); return d.toISOString().slice(0, 10); }
    return '';
  };
  const out = [];
  for (let i = hi + 1; i < aoa.length; i++) {
    const r = aoa[i] || [];
    const name = String(cell(r, 'name') ?? '').replace(/\s+/g, ' ').trim();
    const code = String(cell(r, 'code') ?? '').trim();
    if (!name && !code) continue;
    const t = s => String(s ?? '').replace(/\s+/g, ' ').trim();
    const months = parseInt(cell(r, 'months'), 10);
    out.push({
      line: i + 1, no: cell(r, 'no') === '' || cell(r, 'no') == null ? '' : t(cell(r, 'no')), category: normCategory(cell(r, 'category'), state.lists.categories), name, code,
      serial: t(cell(r, 'serial')), group: normType(cell(r, 'group')), qty: t(cell(r, 'qty')) || '1', statusText: t(cell(r, 'statusText')),
      months: isNaN(months) ? '' : months, dateUse: toIso(cell(r, 'dateUse')), dateEnd: toIso(cell(r, 'dateEnd')),
      location: t(cell(r, 'location')), holderName: t(cell(r, 'holderName')), siteManager: t(cell(r, 'siteManager')),
    });
  }
  return out;
}
function readAoa(file) {
  return new Promise((res, rej) => {
    if (!window.XLSX) return rej(new Error('Chưa tải xong thư viện Excel, thử lại sau vài giây'));
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const wb = XLSX.read(fr.result, { type: 'array', cellDates: true });
        const name = wb.SheetNames.find(n => /^data$/i.test(n)) || wb.SheetNames[0];
        res(XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' }));
      } catch (e) { rej(e); }
    };
    fr.onerror = rej;
    fr.readAsArrayBuffer(file);
  });
}
async function importAssetsFlow() {
  openDrawer({
    title: 'Nhập tài sản từ Excel', sub: 'File FA master list (sheet “Data”) hoặc file mẫu của app',
    html: `<div class="notice">App tự tìm dòng tiêu đề (No, Group, FA Name, New code, Serial Number, Type of FA, Quantity, Status, Months, Date of using, Date of ending, Curent Location, User, Site Manager). Cột <b>Group</b> được gộp về ${state.lists.categories.length} nhóm tài sản. Mã đã có trong app sẽ bỏ qua.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" type="button" data-pick>${icon('up')}Chọn file Excel…</button><button class="btn" type="button" data-tpl>${icon('down')}Tải file mẫu</button></div><div data-out style="margin-top:14px"></div>`,
    onMount(root, close) {
      root.querySelector('[data-tpl]').onclick = () => exportXlsx('mau-FA-master-list.xlsx', [Object.fromEntries(FORM_COLS.map(([k, l]) => [l, { no: 1, category: 'Laptop', name: 'Lenovo ThinkPad T14', code: 'PCHCM00001', group: 'FA', qty: 1, statusText: 'Use', months: 36, dateUse: '14/08/2026', dateEnd: '14/08/2029', location: 'HCM Office', holderName: 'Nguyen Van A', siteManager: 'Tran Van B' }[k] ?? '']))], 'Data');
      root.querySelector('[data-pick]').onclick = async () => {
        const f = await pickFile(); if (!f) return;
        const out = root.querySelector('[data-out]');
        out.innerHTML = '<div class="muted">Đang đọc file…</div>';
        try {
          const parsed = parseFormRows(await readAoa(f));
          const have = new Set(state.assets.map(a => a.code));
          const seen = new Set();
          const ok = [], dup = [], noCode = [], unknownCat = new Set();
          for (const r of parsed) {
            if (!r.name) continue;
            if (!r.code) { noCode.push(r); continue; }
            if (have.has(r.code) || seen.has(r.code)) { dup.push(r); continue; }
            if (r.code.includes('/')) r.code = r.code.replace(/\//g, '-');
            seen.add(r.code); ok.push(r);
          }
          parsed.forEach(r => { if (r.category && !state.lists.categories.some(c => c.name === r.category)) unknownCat.add(r.category); });
          const byCat = {}; ok.concat(noCode).forEach(r => { byCat[r.category || '(trống)'] = (byCat[r.category || '(trống)'] || 0) + 1; });
          out.innerHTML = `<div class="sect"><div class="st">Kết quả đọc file “${h(f.name)}”</div>
            <p><b>${ok.length}</b> tài sản có mã, sẵn sàng nhập.${dup.length ? ` <b>${dup.length}</b> dòng trùng mã đã có, sẽ bỏ qua.` : ''}</p>
            ${noCode.length ? `<label class="check"><input type="checkbox" data-gen checked><span><b>${noCode.length}</b> dòng chưa có New code (vd ${h(noCode.slice(0, 3).map(r => r.name).join(', '))}). Tích để app tự cấp mã theo nhóm + mã site (${h(state.settings.siteCode)}); bỏ tích thì không nhập các dòng này.</span></label>` : ''}
            ${unknownCat.size ? `<div class="notice warn">Nhóm chưa có trong Danh mục: ${[...unknownCat].map(h).join(', ')}. Vẫn nhập; thêm vào Danh mục sau nếu cần.</div>` : ''}
            <table class="tbl" style="margin-bottom:12px"><thead><tr><th>Nhóm tài sản</th><th class="right">Số dòng</th></tr></thead><tbody>${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<tr><td>${h(k)}</td><td class="right">${n}</td></tr>`).join('')}</tbody></table>
            <button class="btn pri" type="button" data-go>Nhập vào app</button></div>`;
          out.querySelector('[data-go]').onclick = async e => {
            const b = e.currentTarget; b.disabled = true; b.textContent = 'Đang nhập…';
            try {
              const rows = [...ok];
              const gen = out.querySelector('[data-gen]');
              if (noCode.length && gen && gen.checked) {
                const taken = new Set([...have, ...seen]);
                const next = {};
                for (const r of noCode) {
                  const pre = (((state.lists.categories.find(c => c.name === r.category) || {}).prefix) || 'EQ').toUpperCase() + (state.settings.siteCode || '').toUpperCase();
                  if (next[pre] === undefined) { const re = new RegExp('^' + pre + '(\\d+)'); next[pre] = Math.max(0, ...[...taken].map(c => { const m = String(c).toUpperCase().match(re); return m ? +m[1] : 0; })); }
                  let c; do { c = pre + pad(++next[pre], 5); } while (taken.has(c));
                  taken.add(c); rows.push({ ...r, code: c, note: 'Mã do app cấp khi nhập Excel (file gốc chưa có New code)' });
                }
              }
              const assets = rows.map(r => {
                let status = statusIn(r.statusText) || (r.holderName ? 'in_use' : 'in_stock');
                if (status === 'disposed') status = 'disposed';
                const emp = r.holderName ? state.employees.find(x => norm(x.name) === norm(r.holderName)) : null;
                const { line, statusText, ...a } = r;
                return { ...a, status, holderId: emp ? emp.id : '', dept: emp ? emp.dept || '' : '', unit: '' };
              });
              await importAssets(assets);
              toast(`Đã nhập ${assets.length} tài sản`);
              close();
            } catch (er) { toast(errMsg(er), true); b.disabled = false; b.textContent = 'Nhập vào app'; }
          };
        } catch (e) { console.error(e); out.innerHTML = `<div class="notice warn">Không đọc được file: ${h(errMsg(e))}</div>`; }
      };
    },
  });
}

export function assetForm(a, { dup } = {}) {
  const isNew = !a || dup;
  const L = state.lists;
  const d = a ? { ...a } : { group: 'FA', qty: '1', months: 36, dateUse: today(), location: state.settings.warehouse };
  if (dup) { d.code = ''; d.serial = ''; d.no = ''; }
  const cats = L.categories.map(c => c.name);
  const holderEditable = isNew;
  openDrawer({
    title: dup ? 'Nhân bản tài sản' : isNew ? 'Thêm tài sản' : 'Sửa tài sản',
    sub: isNew ? 'Có User thì tài sản vào Đang sử dụng, không có thì vào Spare / trong kho' : h(a.code),
    submit: isNew ? 'Thêm tài sản' : 'Lưu',
    html: `<div class="sect"><div class="st">Thông tin chung</div>
      ${field('FA Name', inp('name', d.name, 'text', 'placeholder="Vd: Lenovo ThinkPad T14s G2"'), { req: true })}
      <div class="row2">${field('Group (nhóm tài sản)', sel('category', cats.includes(d.category) || !d.category ? cats : [d.category, ...cats], d.category, { empty: 'Chọn nhóm' }))}
      ${field('New code', inp('code', d.code, 'text', isNew ? '' : 'readonly'), { req: true, hint: isNew ? 'Tự gợi ý theo nhóm + mã site, sửa được' : 'Mã đã gắn tem, không đổi được' })}</div>
      <div class="row3">${field('Type of FA', sel('group', GROUPS.map(g => ({ value: g, label: g })), d.group, { empty: '—' }))}${field('Quantity', inp('qty', d.qty, 'text'))}${field('No (số thứ tự sổ)', inp('no', d.no, 'text'))}</div>
      ${field('Serial Number', inp('serial', d.serial))}</div>
      <div class="sect"><div class="st">Khấu hao (theo thời gian, không ghi tiền)</div>
      <div class="row3">${field('Months (allocation)', inp('months', d.months, 'number', 'min="0" max="240"'), { hint: '0 = không khấu hao' })}${field('Date of using', inp('dateUse', d.dateUse, 'date'))}${field('Date of ending', inp('dateEnd', d.dateEnd, 'date'), { hint: 'Tự tính, sửa được' })}</div>
      <div data-depr class="small"></div></div>
      <div class="sect"><div class="st">Vị trí & người dùng</div>
      <div class="row2">${field('Current Location', combo('location', uniq(L.locations.concat(state.assets.map(x => x.location))), d.location, 'Dự án / văn phòng / kho'))}${field('Site Manager', combo('siteManager', uniq(state.assets.map(x => x.siteManager).concat(state.employees.map(e => e.name))), d.siteManager))}</div>
      ${holderEditable ? `<div class="row2">${field('User', combo('holderName', uniq(state.employees.map(e => e.name).concat(state.assets.map(x => x.holderName))), d.holderName))}${field('Phòng ban', combo('dept', L.depts, d.dept))}</div>`
        : `<div class="kv" style="margin-bottom:12px"><div><div class="k">User</div><div class="v">${h(d.holderName || '—')}</div></div><div><div class="k">Phòng ban</div><div class="v">${h(d.dept || '—')}</div></div><div><div class="k">Status</div><div class="v">${h(STATUS[d.status] || '')}</div></div></div><div class="hint small muted" style="margin:-4px 0 12px">Đổi người dùng / phòng ban qua Cấp phát, Luân chuyển, Thu hồi để có biên bản và lịch sử.</div>`}</div>
      <div class="sect"><div class="st">Khác</div>
      <div class="row3">${field('Thương hiệu', inp('brand', d.brand))}${field('Model', inp('model', d.model))}${field('Đơn vị tính', combo('unit', L.units, d.unit))}</div>
      <div class="row2">${field('Nhà cung cấp', combo('supplier', L.suppliers, d.supplier))}${isNew ? field('Tạo nhiều mã liên tiếp', inp('copies', 1, 'number', 'min="1" max="200"'), { hint: 'Nhiều máy giống nhau: mỗi máy một mã, một tem' }) : '<div></div>'}</div>
      ${field('Link ảnh tài sản', inp('photoUrl', d.photoUrl, 'url', 'placeholder="https://… (ảnh trên Google Drive, OneDrive…)"'))}
      ${field('Ghi chú', `<textarea name="note">${h(d.note)}</textarea>`)}</div>`,
    onMount(root) {
      const m = root.querySelector('[name=months]'), du = root.querySelector('[name=dateUse]'), de = root.querySelector('[name=dateEnd]'), box = root.querySelector('[data-depr]');
      let endTouched = !!(d.dateEnd && d.dateEnd !== addMonths(d.dateUse, d.months));
      de.oninput = () => { endTouched = true; show(); };
      const show = () => { const x = { months: m.value, dateUse: du.value, dateEnd: de.value }; box.innerHTML = `Tình trạng: ${deprBadge(x)}`; };
      const calc = () => { if (!endTouched) de.value = addMonths(du.value, m.value); show(); };
      m.oninput = calc; du.oninput = calc; calc();
      if (!isNew) return;
      const code = root.querySelector('[name=code]');
      let touched = !!d.code;
      code.oninput = () => { touched = true; };
      const cat = root.querySelector('[name=category]');
      const sug = () => { if (!touched) code.value = suggestCode(cat.value); };
      cat.onchange = sug; sug();
    },
    async onSubmit(root) {
      const keys = ['name', 'category', 'code', 'group', 'qty', 'no', 'serial', 'dateUse', 'dateEnd', 'location', 'siteManager', 'brand', 'model', 'unit', 'supplier', 'photoUrl', 'note'];
      if (holderEditable) keys.push('holderName', 'dept');
      const o = Object.fromEntries(keys.map(k => [k, val(root, k)]));
      o.months = val(root, 'months') === '' ? '' : Math.max(0, parseInt(val(root, 'months'), 10) || 0);
      if (!o.dateEnd && o.months) o.dateEnd = addMonths(o.dateUse, o.months);
      if (!isNew) o.code = a.code;
      if (o.code.includes('/')) throw new Error('Mã tài sản không được chứa dấu /');
      if (holderEditable && o.holderName) { const emp = state.employees.find(x => norm(x.name) === norm(o.holderName)); o.holderId = emp ? emp.id : ''; if (emp && !o.dept) o.dept = emp.dept || ''; }
      const copies = isNew ? Math.max(1, Math.min(200, parseInt(val(root, 'copies'), 10) || 1)) : 1;
      const codes = await saveAsset(o, isNew, copies);
      toast(isNew ? `Đã thêm ${codes.length} tài sản` : 'Đã lưu');
      if (isNew && codes.length === 1) go('a/' + encodeURIComponent(codes[0]));
    },
  });
}

/* ================= ASSET DETAIL ================= */
const histCache = {};
export function pageAsset(el, code) {
  code = decodeURIComponent(code || '');
  const a = assetByCode(code);
  if (!a) {
    el.innerHTML = state.ready.assets ? `<div class="crumb"><a href="#/assets">Tài sản</a></div><div class="card" style="margin-top:10px"><div class="empty">Không tìm thấy tài sản <b>${h(code)}</b>. Tem có thể thuộc tài sản đã bị xoá.</div></div>` : '<div class="empty">Đang tải…</div>';
    return;
  }
  const holder = empById(a.holderId);
  const loan = state.loans.find(l => l.code === a.code && l.status === 'open');
  const audit = state.audits.find(x => x.status === 'open' && x.items && x.items[a.code]);
  const qr = qrDataUrl(assetUrl(a.code), 5);
  const M = can('move'), E = can('asset.edit');
  const acts = [];
  if (M) {
    if (a.status === 'in_stock') acts.push(['issue', 'arrowOut', 'Cấp phát'], ['loan', 'clock', 'Cho mượn']);
    if (a.status === 'in_use') acts.push(['return', 'arrowIn', 'Thu hồi về GA / EC']);
    if (a.status === 'on_loan' && loan) acts.push(['loanret', 'arrowIn', 'Nhận trả']);
    if (['in_stock', 'in_use'].includes(a.status)) acts.push(['broken', 'alert', 'Báo hỏng']);
    if (['in_stock', 'in_use', 'on_loan'].includes(a.status)) acts.push(['lost', 'search', 'Báo thất lạc']);
    if (a.status === 'lost') acts.push(['found', 'pin', 'Tìm thấy, nhập lại kho']);
    if (['in_stock', 'broken', 'lost'].includes(a.status)) acts.push(['dispose', 'trash', 'Thanh lý']);
  }
  if (can('move.request') && ['in_use', 'in_stock'].includes(a.status) && !pendingChange(a)) acts.splice(M && a.status === 'in_use' ? 1 : acts.length, 0, ['transfer', 'swap', 'Luân chuyển sang dự án / phòng ban / người khác']);
  if (E) acts.push(['dup', 'dup', 'Nhân bản: thêm máy giống máy này']);
  if (can('*admin')) acts.push(['del', 'trash', 'Xoá tài sản nhập nhầm']);
  const main = acts.find(x => ['issue', 'return', 'loanret', 'found', 'dispose'].includes(x[0]));
  const dp = depr(a);
  const kv = [['New code', a.code], ['Group', a.category], ['Type of FA', a.group ? GROUP_LABEL[a.group] || a.group : ''], ['Serial Number', a.serial], ['Quantity', a.qty], ['No (sổ)', a.no],
    ['Months (allocation)', a.months === '' || a.months == null ? '' : a.months + ' tháng'], ['Date of using', fmtDate(a.dateUse)], ['Date of ending', fmtDate(a.dateEnd || addMonths(a.dateUse, a.months))],
    ['Current Location', a.location], ['User', a.holderName], ['Site Manager', a.siteManager], ['Phòng ban', a.dept], ['Thương hiệu / Model', [a.brand, a.model].filter(Boolean).join(' ')], ['Nhà cung cấp', a.supplier], ['Tình trạng khi giao gần nhất', a.condition]];
  const auditBox = audit ? (() => { const it = audit.items[a.code]; return `<div class="notice"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>${icon('check')} Đợt kiểm kê ${h(audit.no)} đang mở</b><span class="muted">Kết quả: ${it.result ? AUDIT_RES[it.result] : 'chưa kiểm'}</span><span style="flex:1"></span>${can('audit.record') ? `<div class="res-btns" data-audit="${h(audit.id)}">${Object.entries(AUDIT_RES).map(([k, l]) => `<button type="button" data-res="${k}" class="${k === 'wrong' ? 'wrong' : k} ${it.result === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}<a href="#/audit/${encodeURIComponent(audit.id)}">Mở đợt</a></div></div>`; })() : '';
  el.innerHTML = `<div class="crumb"><a href="#/assets">Tài sản</a> / ${h(a.code)}</div>
    <div class="ph"><div><h1>${h(a.name)} ${statusBadge(a.status)}</h1><div class="sub">${[a.category, a.location, a.siteManager ? 'Site Manager ' + a.siteManager : ''].filter(Boolean).map(h).join(' · ')}</div></div>
    <div class="acts">${E && a.status !== 'disposed' ? `<button class="btn" data-a="edit">${icon('edit')}Sửa</button>` : ''}${main ? `<button class="btn pri" data-a="${main[0]}">${icon(main[1])}${h(main[2])}</button>` : ''}</div></div>
    ${auditBox}${(() => { const c = pendingChange(a); if (!c) return ''; return `<div class="notice warn"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>Thay đổi chờ chốt · ${h(c.no)}</b><span class="muted small">từ ${fmtDate(c.fromDate)} · ${h(c.by || '')}</span><span style="flex:1"></span>${can('move') ? `<button class="btn sm danger" data-a="chgcancel">Huỷ</button><button class="btn sm pri" data-a="chgok">${icon('check')}Chốt</button>` : ''}<button class="btn sm" data-a="chgview">Xem phiếu</button></div><div class="small" style="margin-top:6px">${h(diffText(a, c))}</div></div>`; })()}
    ${a.status === 'disposed' ? `<div class="notice warn">Đã thanh lý ngày ${fmtDate(a.disposedAt)}${a.disposalNo ? ` theo phiếu <b>${h(a.disposalNo)}</b>` : ''}.</div>` : ''}
    <div class="grid g-main">
      <div>
        <div class="card"><div class="hd"><h3>Thông tin tài sản</h3><span style="flex:1"></span>${deprBadge(a)}</div><div class="bd"><div class="kv">${kv.map(([k, v]) => `<div><div class="k">${h(k)}</div><div class="v">${h(v || '—')}</div></div>`).join('')}${a.note ? `<div class="wide"><div class="k">Ghi chú</div><div class="v" style="font-weight:400">${h(a.note)}</div></div>` : ''}</div></div></div>
        <div class="card" style="margin-top:14px"><div class="hd"><div><h3>Lịch sử</h3><div class="sub">Nhập, cấp phát, thu hồi, mượn trả, kiểm kê, thanh lý</div></div></div><div class="bd" data-hist>${histHtml(histCache[a.code])}</div></div>
      </div>
      <div class="grid">
        ${holder || a.holderName ? `<div class="card"><div class="hd"><h3>${a.status === 'on_loan' ? 'Người đang mượn' : 'Người đang giữ'}</h3></div><div class="bd"><div style="display:flex;gap:10px;align-items:center"><span class="avatar">${initials(a.holderName)}</span><div><div class="t1"><b>${empLink(a.holderId, a.holderName)}</b></div><div class="small muted">${h([holder && holder.title, holder && holder.dept].filter(Boolean).join(' · '))}</div></div></div>${holder ? `<div class="small" style="margin-top:8px">${h(holder.phone || '')}${holder.phone && holder.email ? '<br>' : ''}${h(holder.email || '')}</div>` : ''}${loan ? `<div class="notice" style="margin:10px 0 0;padding:8px 10px">Mượn từ ${fmtDate(loan.date)}, hạn trả <b>${fmtDate(loan.due)}</b>${loan.due < today() ? ' · <b style="color:var(--bad)">quá hạn</b>' : ''}</div>` : ''}</div></div>` : ''}
        <div class="card"><div class="hd"><h3>Mã QR</h3></div><div class="bd qr-box">${qr ? `<img src="${qr}" alt="QR ${h(a.code)}">` : '<div class="muted">Không tải được thư viện QR</div>'}<div class="small muted">Quét bằng điện thoại để mở đúng trang này</div><div style="display:flex;gap:6px"><button class="btn sm" data-a="copy">${icon('copy')}Sao chép link</button><button class="btn sm" data-a="label">${icon('print')}In tem</button></div></div></div>
        ${acts.length ? `<div class="card"><div class="hd"><h3>Thao tác</h3></div><div class="bd act-list">${acts.map(([k, ic, l]) => `<button type="button" data-a="${k}"><span class="ic">${icon(ic)}</span>${h(l)}</button>`).join('')}</div></div>` : ''}
        ${a.photoUrl ? `<div class="card"><div class="hd"><h3>Ảnh</h3></div><div class="bd"><a href="${h(a.photoUrl)}" target="_blank" rel="noopener"><img src="${h(a.photoUrl)}" alt="" style="max-width:100%;border-radius:8px" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'Mở ảnh'}))"></a></div></div>` : ''}
      </div></div>`;
  loadHist(el, a.code);
  const A = {
    edit: () => assetForm(a), dup: () => assetForm(a, { dup: true }),
    issue: () => moveForm('issue', [a.code]), return: () => moveForm('return', [a.code]), transfer: () => moveForm('transfer', [a.code]),
    loan: () => loanForm([a.code]), loanret: () => loanReturnForm(loan),
    broken: () => statusForm(a, 'broken'), lost: () => statusForm(a, 'lost'), found: () => statusForm(a, 'in_stock'),
    dispose: () => disposeForm([a.code]),
    chgok: () => confirmFlow(state.transfers.find(t => t.no === pendingChange(a).no)),
    chgcancel: () => cancelFlow(state.transfers.find(t => t.no === pendingChange(a).no)),
    chgview: () => showMove(state.transfers.find(t => t.no === pendingChange(a).no)),
    copy: async () => { try { await navigator.clipboard.writeText(assetUrl(a.code)); toast('Đã sao chép link'); } catch (e) { prompt('Link tài sản', assetUrl(a.code)); } },
    label: () => labelDialog([a]),
    del: async () => { if (await confirmBox('Xoá tài sản?', `Xoá hẳn <b>${h(a.code)}</b> khỏi sổ. Chỉ dùng khi nhập nhầm; tài sản đã dùng thì nên thanh lý. Lịch sử phiếu vẫn giữ.`, 'Xoá', true)) { try { await deleteAsset(a.code); toast('Đã xoá'); go('assets'); } catch (e) { toast(errMsg(e), true); } } },
  };
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => A[b.dataset.a]());
  el.querySelectorAll('[data-audit] [data-res]').forEach(b => b.onclick = async () => {
    try { await recordAudit(audit, a.code, { result: b.dataset.res }); toast('Đã ghi kết quả kiểm kê'); } catch (e) { toast(errMsg(e), true); }
  });
}
function histHtml(list) {
  if (!list) return '<div class="muted">Đang tải lịch sử…</div>';
  if (!list.length) return '<div class="muted">Chưa có lịch sử</div>';
  return `<div class="timeline">${list.map(x => `<div class="tl t-${h(x.type)}"><div class="d">${fmtDate(x.date)}${x.by ? ' · ' + h(x.by) : ''}</div><div class="t">${h(x.title)}</div>${x.detail ? `<div class="small">${h(x.detail)}</div>` : ''}${x.ref ? `<div class="small"><a href="#" data-ref="${h(x.ref)}">${icon('doc', '')} ${h(x.ref)}</a></div>` : ''}</div>`).join('')}</div>`;
}
async function loadHist(el, code) {
  try {
    const list = await state.backend.query('history', 'assetCode', code);
    list.sort((x, y) => (y.date || '').localeCompare(x.date || '') || (y.at || '').localeCompare(x.at || ''));
    histCache[code] = list;
    const box = el.querySelector('[data-hist]');
    if (!box) return;
    box.innerHTML = histHtml(list);
    box.querySelectorAll('[data-ref]').forEach(r => r.onclick = e => { e.preventDefault(); openRef(r.dataset.ref); });
  } catch (e) { const box = el.querySelector('[data-hist]'); if (box) box.innerHTML = `<div class="muted">Không tải được lịch sử: ${h(errMsg(e))}</div>`; }
}
function openRef(ref) {
  const t = state.transfers.find(x => x.no === ref); if (t) return showMove(t);
  const d = state.disposals.find(x => x.no === ref); if (d) return showDisposal(d);
  const l = state.loans.find(x => x.no === ref); if (l) return go('loans/all');
  const au = state.audits.find(x => x.id === ref || x.no === ref); if (au) return go('audit/' + encodeURIComponent(au.id));
}
function statusForm(a, status) {
  const t = { broken: 'Báo hỏng', lost: 'Báo thất lạc', in_stock: 'Tìm thấy, nhập lại kho' }[status];
  openDrawer({
    title: t, sub: `${h(a.code)} · ${h(a.name)}`, submit: t,
    html: (status === 'broken' ? `<div class="notice">Tài sản hỏng chuyển sang <b>Hỏng</b> và chờ thanh lý, không có bước sửa chữa.</div>` : status === 'in_stock' ? `<div class="notice">Tài sản về <b>Trong kho</b> tại ${h(state.settings.warehouse || 'kho')}, bỏ người giữ.</div>` : '') + field('Ghi chú', '<textarea name="note" placeholder="Mô tả, nơi phát hiện…"></textarea>'),
    async onSubmit(root) { await setStatus(a.code, status, val(root, 'note')); toast('Đã cập nhật'); },
  });
}

/* ================= MOVES ================= */
export function moveForm(kind, preset = []) {
  if (kind === 'transfer') return transferForm(preset);
  const pool = kind === 'issue' ? state.assets.filter(a => a.status === 'in_stock') : state.assets.filter(a => a.status === 'in_use');
  const selected = new Set(preset.filter(c => pool.some(a => a.code === c)));
  const L = state.lists;
  const T = tpl('issue');
  const title = { issue: 'Cấp phát tài sản', return: 'Thu hồi tài sản' }[kind];
  const sub = { issue: 'In theo IT Equipment Delivery Card (GA-IT-A10-1), mỗi thiết bị một thẻ', return: 'Thu tài sản về GA / EC, in theo Hand-over Memo (phần Return to GA/EC)' }[kind];
  const types = String(T.softwareTypes || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 8);
  const recv = kind === 'return'
    ? `<div class="sect"><div class="st">Nhận lại</div>${field('Người nhận lại (GA / EC)', empSel('toId', keeperId()))}${field('Cất về', combo('location', L.locations, state.settings.warehouse))}
       <label class="check"><input type="checkbox" name="broken"><span>Tài sản hỏng khi thu hồi <span class="muted small">(chuyển sang Hỏng, chờ thanh lý)</span></span></label></div>`
    : `<div class="sect"><div class="st">User &amp; Dept. information</div>${field('Full name (người nhận)', empSel('toId', ''), { hint: 'Staff code, Dept. code lấy theo danh sách Nhân viên' })}${field('Dept. code', sel('dept', L.depts, '', { empty: 'Chọn' }))}
       <div class="row2">${field('Current Location', combo('location', uniq(L.locations.concat(state.assets.map(a => a.location))), '', 'Văn phòng / dự án'))}${field('Site Manager', combo('siteManager', uniq(state.assets.map(a => a.siteManager)), ''))}</div>
       <div class="row3">${field('Job for Dept.', combo('job', uniq(state.assets.map(a => a.job)), ''))}${field('Job title code', inp('c_jobTitle', ''))}${field('Level (if any)', inp('c_level', ''))}</div></div>
      <div class="sect"><div class="st">PC specifications (in trên thẻ)</div>
       <div class="row2">${field('PC name', inp('c_pcName', ''))}${field('Warranty (m)', inp('c_warranty', '', 'text'))}</div>${field('Configuration', inp('c_config', '', 'text', 'placeholder="Vd: i7-1365U / 16GB / 512GB SSD"'))}
       <div class="row3">${field('Location', inp('c_location', T.location))}${field('Domain or Group', inp('c_domainGroup', T.domainGroup))}${field('Domain or Group name', inp('c_domainName', T.domainName))}</div></div>
      <div class="sect"><div class="st">Software information</div>${types.map((t, i) => field(t, inp('sw_' + i, ''))).join('')}</div>
      <div class="sect"><div class="st">Attached docs &amp; recommend from IT Dept.</div>${field('Documentations', inp('c_docs', ''))}${field('Other recommend', inp('c_recommend', ''))}${field('(Or) Secretary', combo('c_secretary', state.employees.map(e => e.name), ''))}</div>`;
  openDrawer({
    title, sub, submit: KIND[kind],
    html: `<div class="sect"><div class="st">${kind === 'issue' ? 'Tài sản trong kho (Spare)' : 'Tài sản đang sử dụng'}</div><div data-picker></div><div style="height:10px"></div></div>${recv}
      <div class="sect"><div class="st">Phiếu</div><div class="row2">${field('Date', inp('date', today(), 'date'), { req: true })}${field(kind === 'return' ? 'Tình trạng khi nhận' : 'Tình trạng khi giao', inp('condition', '', 'text', 'placeholder="Vd: Tốt, đủ sạc"'))}</div>
      ${field(kind === 'return' ? 'Lý do' : 'Delivery for', inp('reason', '', 'text', `placeholder="${kind === 'return' ? 'Vd: Nhân viên nghỉ việc' : 'Vd: New staff / Replacement'}"`))}
      ${kind !== 'return' ? field('Handover (IT Officer)', empSel('fromId', keeperId(), 'Chọn')) : ''}
      ${field('Người duyệt', empSel('approverId', ''))}${field('Ghi chú', '<textarea name="note"></textarea>')}</div>
      <label class="check"><input type="checkbox" name="print" checked><span>Mở ${kind === 'issue' ? 'Delivery Card' : 'Hand-over Memo'} để in sau khi lưu</span></label>`,
    onMount(root) {
      assetPicker(root.querySelector('[data-picker]'), sortBy(pool, a => a.code), selected);
      const to = root.querySelector('[name=toId]'), dept = root.querySelector('[name=dept]');
      if (to && dept) to.onchange = () => { const e = empById(to.value); if (e && e.dept) { if (![...dept.options].some(o => o.value === e.dept)) dept.add(new Option(e.dept, e.dept)); dept.value = e.dept; } const jt = root.querySelector('[name=c_jobTitle]'); if (e && jt && !jt.value) jt.value = e.title || ''; };
    },
    async onSubmit(root) {
      const f = { codes: selected, toId: val(root, 'toId'), dept: val(root, 'dept'), location: val(root, 'location'), siteManager: val(root, 'siteManager'), date: val(root, 'date'), condition: val(root, 'condition'), reason: val(root, 'reason'), fromId: val(root, 'fromId'), approverId: val(root, 'approverId'), note: val(root, 'note'), broken: val(root, 'broken') };
      if (kind === 'issue') {
        f.job = val(root, 'job');
        const software = {}; types.forEach((t, i) => { const v = val(root, 'sw_' + i); if (v) software[t] = v; });
        f.card = { deliveryFor: f.reason, jobTitle: val(root, 'c_jobTitle'), level: val(root, 'c_level'), pcName: val(root, 'c_pcName'), warranty: val(root, 'c_warranty'), config: val(root, 'c_config'), location: val(root, 'c_location'), domainGroup: val(root, 'c_domainGroup'), domainName: val(root, 'c_domainName'), docs: val(root, 'c_docs'), recommend: val(root, 'c_recommend'), secretary: val(root, 'c_secretary'), software };
      }
      const rec = await doMove(kind, f);
      toast(`Đã lập ${rec.no}`);
      if (val(root, 'print')) printMove(rec);
    },
  });
}

/* Luân chuyển: thư ký nhập thay đổi (Changing) → Phụ trách tài sản chốt mới cập nhật sổ */
export function transferForm(preset = []) {
  const pool = state.assets.filter(a => ['in_use', 'in_stock'].includes(a.status) && !pendingChange(a));
  const selected = new Set(preset.filter(c => pool.some(a => a.code === c)));
  const blocked = preset.filter(c => pendingChange(assetByCode(c)));
  const A = state.assets;
  openDrawer({
    title: 'Luân chuyển tài sản', sub: 'Nhập thông tin mới (Changing). Thông tin cũ được giữ để đối chiếu đến khi chốt.', submit: can('move') ? 'Lưu' : 'Gửi đề nghị',
    html: `${blocked.length ? `<div class="notice warn">${blocked.length} tài sản đang có thay đổi chờ chốt nên không chọn được: ${blocked.map(h).join(', ')}</div>` : ''}
      <div class="sect"><div class="st">Tài sản</div><div data-picker></div><div style="height:10px"></div></div>
      <div class="sect"><div class="st">Hand-over memo <span class="muted small" style="font-weight:400">· thông tin mới (Changing) — ô để trống = giữ nguyên thông tin cũ</span></div>
       <div class="row2">${field('Attn. (User mới)', combo('holderName', uniq(state.employees.map(e => e.name).concat(A.map(a => a.holderName))), '', 'Người nhận'))}${field('Date (From date)', inp('fromDate', today(), 'date'), { req: true })}</div>
       <div class="row2">${field('Project (Current Location)', combo('location', uniq(state.lists.locations.concat(A.map(a => a.location))), '', 'Dự án / phòng ban'))}${field('Job no (Job number)', combo('job', uniq(A.map(a => a.job)), ''))}</div>
       <div class="row2">${field('Site Manager', combo('siteManager', uniq(A.map(a => a.siteManager).concat(state.employees.map(e => e.name))), ''))}${field('Secretary site', combo('m_secretary', state.employees.map(e => e.name), state.profile && state.profile.role === 'secretary' ? state.profile.name : ''))}</div>
       ${field('Purpose of transfer', `<div class="seg" data-type>${['Repair', 'Borrow/Return', 'Rotation'].map(t => `<button type="button" data-t="${t}" class="${t === 'Rotation' ? 'on' : ''}">${t}</button>`).join('')}</div>`)}
       ${field('Ghi chú mục đích', inp('m_purpose', '', 'text', 'placeholder="Vd: Điều chuyển sang dự án mới (in vào ô Remarks)"'))}
       <div class="row3">${field('Occupied days', inp('m_occupiedDays', ''))}${field('Certificate no.', inp('m_certificateNo', ''))}${field('Phòng ban', combo('dept', state.lists.depts, ''))}</div>
       ${field('Accessories or spec', '<textarea name="m_accessories" rows="2"></textarea>')}
       ${field('Remarks', inp('m_remarks', '', 'text', 'placeholder="Mặc định: Transfer to …"'))}</div>
      ${can('move') ? '<label class="check"><input type="checkbox" name="confirmNow"><span>Chốt luôn <span class="muted small">(cập nhật danh sách ngay; bỏ tích để chờ đối chiếu rồi chốt sau)</span></span></label>' : '<div class="notice">Đề nghị sẽ chờ Phụ trách tài sản chốt. Danh sách tài sản hiện thông tin mới ở các cột <b>Changing</b> cho tới khi chốt.</div>'}
      <label class="check"><input type="checkbox" name="print" checked><span>Mở Hand-over Memo để in sau khi lưu</span></label>`,
    onMount(root) {
      assetPicker(root.querySelector('[data-picker]'), sortBy(pool, a => a.code), selected);
      root.querySelectorAll('[data-type] [data-t]').forEach(b => b.onclick = () => { root.querySelectorAll('[data-type] [data-t]').forEach(x => x.classList.toggle('on', x === b)); });
      const u = root.querySelector('[name=holderName]'), d = root.querySelector('[name=dept]');
      u.onchange = () => { const e = state.employees.find(x => norm(x.name) === norm(u.value)); if (e && e.dept && !d.value) d.value = e.dept; };
    },
    async onSubmit(root) {
      const memo = Object.fromEntries(['secretary', 'purpose', 'remarks', 'occupiedDays', 'certificateNo', 'accessories'].map(k => [k, val(root, 'm_' + k)]));
      memo.attn = val(root, 'holderName'); memo.project = val(root, 'location'); memo.jobNo = val(root, 'job');
      memo.type = (root.querySelector('[data-type] .on') || {}).dataset?.t || 'Rotation';
      const rec = await requestTransfer({ codes: selected, fromDate: val(root, 'fromDate'), location: val(root, 'location'), holderName: val(root, 'holderName'), siteManager: val(root, 'siteManager'), job: val(root, 'job'), dept: val(root, 'dept'), memo });
      if (can('move') && val(root, 'confirmNow')) { await confirmTransfer(rec); toast(`Đã lập và chốt ${rec.no}`); }
      else toast(`Đã lập ${rec.no}, chờ chốt`);
      if (val(root, 'print')) printMove(rec);
    },
  });
}
export async function confirmFlow(rec) {
  if (!rec) return;
  const ok = await confirmBox(`Chốt ${rec.no}?`, `<div style="max-height:260px;overflow:auto">${rec.items.map(it => `<div style="margin:6px 0"><b>${h(it.code)}</b> ${h(it.name)}<div class="small">${h(diffText(it.old || {}, it.new || {}))}</div></div>`).join('')}</div>Danh sách tài sản sẽ cập nhật thông tin mới; thông tin cũ lưu trong lịch sử.`, 'Chốt');
  if (!ok) return;
  try { await confirmTransfer(rec); toast(`Đã chốt ${rec.no}`); } catch (e) { toast(errMsg(e), true); }
}
export async function cancelFlow(rec) {
  if (!rec) return;
  const ok = await confirmBox(`Huỷ ${rec.no}?`, 'Bỏ đề nghị thay đổi; danh sách tài sản giữ nguyên thông tin cũ.', 'Huỷ đề nghị', true);
  if (!ok) return;
  try { await cancelTransfer(rec); toast(`Đã huỷ ${rec.no}`); } catch (e) { toast(errMsg(e), true); }
}
export function showMove(r) {
  if (!r) return;
  openDrawer({
    title: `${KIND[r.kind]} · ${r.no}`, sub: `${fmtDate(r.date)} · lập bởi ${h(r.by || '')}${r.status === 'pending' ? ' · <b style="color:var(--warn)">chờ chốt</b>' : r.status === 'cancelled' ? ' · đã huỷ' : r.confirmedBy ? ' · chốt bởi ' + h(r.confirmedBy) : ''}`,
    html: `${r.kind === 'transfer' && r.items[0] && r.items[0].new ? `<div class="card" style="margin-bottom:12px"><div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>Tài sản</th>${CHANGE_FIELDS.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${r.items.map(i => `<tr><td><a href="#/a/${encodeURIComponent(i.code)}">${h(i.name)}</a><div class="t2 mono">${h(i.code)}</div></td>${CHANGE_FIELDS.map(([k]) => { const o = (i.old || {})[k] || '', n = (i.new || {})[k] || ''; return `<td>${o === n ? h(n || '—') : `<div class="t2" style="text-decoration:line-through">${h(o || '—')}</div><b>${h(n || '—')}</b>`}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></div>` : ''}
    <div class="kv" style="margin-bottom:12px">${[['Người giao', r.fromName], ['Người nhận', r.toName || r.dept], ['Phòng ban', r.dept || r.toDept], ['Vị trí', r.location], ['Site Manager', r.siteManager], ['Tình trạng', r.condition], ['Lý do', r.reason], ['Người duyệt', r.approverName], ['Ghi chú', r.note]].map(([k, v]) => `<div><div class="k">${k}</div><div class="v">${h(v || '—')}</div></div>`).join('')}</div>
      <div class="card"><table class="tbl"><thead><tr><th>Tài sản</th><th>${r.kind === 'issue' ? 'Serial' : 'Người giữ trước'}</th></tr></thead><tbody>${r.items.map(i => `<tr><td><a href="#/a/${encodeURIComponent(i.code)}">${h(i.name)}</a><div class="t2 mono">${h(i.code)}</div></td><td>${h(r.kind === 'issue' ? i.serial : i.prevHolder)}</td></tr>`).join('')}</tbody></table></div>
      <div style="margin-top:12px">${signedBox(r)}</div>`,
    extraFoot: `<button class="btn" type="button" data-p>${icon('print')}In biên bản</button>${r.status === 'pending' && can('move') ? `<button class="btn danger" type="button" data-cancel>Huỷ đề nghị</button><button class="btn pri" type="button" data-confirm>${icon('check')}Chốt</button>` : ''}`,
    onMount(root, close) {
      root.querySelector('[data-p]').onclick = () => printMove(r); bindSigned(root, 'transfers', r, close);
      const c = root.querySelector('[data-confirm]'); if (c) c.onclick = async () => { close(); await confirmFlow(r); };
      const x = root.querySelector('[data-cancel]'); if (x) x.onclick = async () => { close(); await cancelFlow(r); };
    },
  });
}
function signedBox(r) {
  return `<div class="sect"><div class="st">Bản ký</div>${r.signedUrl ? `<p><a href="${h(r.signedUrl)}" target="_blank" rel="noopener">${icon('link')} Mở bản đã ký</a></p>` : '<p class="muted small">Chưa gắn. Ký tay xong, scan / chụp ảnh lên Google Drive hoặc OneDrive rồi dán link vào đây.</p>'}
  ${can('move') ? `<div style="display:flex;gap:8px;margin-bottom:12px"><input type="url" data-signed placeholder="https://…" value="${h(r.signedUrl)}"><button class="btn" type="button" data-savesigned>Lưu link</button></div>` : ''}</div>`;
}
function bindSigned(root, col, r, close) {
  const b = root.querySelector('[data-savesigned]');
  if (!b) return;
  b.onclick = async () => {
    const url = root.querySelector('[data-signed]').value.trim();
    if (url && !/^https?:\/\//i.test(url)) return toast('Link phải bắt đầu bằng http(s)://', true);
    try { await state.backend.commit([{ op: 'merge', path: `${col}/${r.no}`, data: { signedUrl: url } }, logOp('Gắn bản ký', r.no, url)]); toast('Đã lưu link bản ký'); close(); }
    catch (e) { toast(errMsg(e), true); }
  };
}
export function pageMoves(el, arg) {
  const st = U('moves', { tab: 'all', q: '', page: 0, month: '' });
  if (arg && st._arg !== arg) { st.tab = arg; st._arg = arg; }
  const rr = () => keepFocus(() => pageMoves(el));
  const T = state.transfers;
  const ym = today().slice(0, 7);
  const thisMonth = k => T.filter(x => x.kind === k && (x.date || '').startsWith(ym)).length;
  const remind = +state.settings.signedRemindDays || 30;
  const unsigned = x => !x.signedUrl && daysBetween(x.date, today()) > remind;
  let rows = T.filter(x => st.tab === 'all' || (st.tab === 'unsigned' ? unsigned(x) : st.tab === 'pending' ? x.status === 'pending' : x.kind === st.tab))
    .filter(x => (!st.month || (x.date || '').startsWith(st.month)) && match(st.q, x.no, x.fromName, x.toName, x.dept, x.reason, x.location, ...x.items.map(i => i.code + ' ' + i.name)));
  rows = sortBy(rows, x => (x.date || '') + x.at).reverse();
  const shown = rows.slice(st.page * PAGE, (st.page + 1) * PAGE);
  const months = uniq(T.map(x => (x.date || '').slice(0, 7))).reverse();
  el.innerHTML = pageHead('Tài sản', 'Cấp phát & luân chuyển', 'Cấp phát (Delivery Card), luân chuyển sang dự án / phòng ban (Hand-over Memo, chốt mới cập nhật), thu hồi về GA/EC',
    `<button class="btn" data-x="export">${icon('down')}Xuất Excel</button>` + (can('move') ? `<button class="btn" data-x="return">${icon('arrowIn')}Thu hồi</button>` : '') + (can('move.request') ? `<button class="btn" data-x="transfer">${icon('swap')}Luân chuyển</button>` : '') + (can('move') ? `<button class="btn pri" data-x="issue">${icon('arrowOut')}Cấp phát</button>` : '')) +
    `<div class="stats"><div class="stat"><div class="lb">Cấp phát tháng này</div><div class="v">${thisMonth('issue')}</div></div><div class="stat"><div class="lb">Thu hồi tháng này</div><div class="v">${thisMonth('return')}</div></div><div class="stat"><div class="lb">Luân chuyển tháng này</div><div class="v">${thisMonth('transfer')}</div></div><div class="stat"><div class="lb">Sẵn sàng cấp phát</div><div class="v">${state.assets.filter(a => a.status === 'in_stock').length}</div><div class="s">Tài sản trong kho</div></div></div>` +
    tabsHtml([{ k: 'all', l: 'Tất cả', n: T.length }, { k: 'pending', l: 'Chờ chốt', n: T.filter(x => x.status === 'pending').length }, { k: 'issue', l: 'Cấp phát' }, { k: 'return', l: 'Thu hồi' }, { k: 'transfer', l: 'Luân chuyển' }, { k: 'unsigned', l: 'Chưa có bản ký', n: T.filter(unsigned).length }], st.tab) +
    `<div class="card"><div class="toolbar"><input type="search" data-q data-keep="moves-q" placeholder="Tìm số phiếu, tài sản, người, lý do" value="${h(st.q)}"><select data-f="month" style="width:auto"><option value="">Mọi tháng</option>${months.map(m => `<option value="${m}" ${m === st.month ? 'selected' : ''}>${m.split('-').reverse().join('/')}</option>`).join('')}</select><span class="count">${rows.length} phiếu</span></div>
    <div class="tbl-wrap">${rows.length ? `<table class="tbl"><thead><tr><th>Ngày</th><th>Loại</th><th>Tài sản</th><th>Người giao</th><th>Người nhận</th><th class="hide-m">Vị trí</th><th class="hide-m">Lý do</th><th>Biên bản</th></tr></thead><tbody>${shown.map(r => `<tr class="click" data-no="${h(r.no)}"><td class="nowrap"><div class="t1">${fmtDate(r.date)}</div><div class="t2 mono">${h(r.no)}</div></td><td><span class="badge b-${r.kind}">${KIND[r.kind]}</span>${r.status === 'pending' ? '<div><span class="badge b-lost">Chờ chốt</span></div>' : r.status === 'cancelled' ? '<div><span class="badge b-closed">Đã huỷ</span></div>' : ''}</td><td><div class="t1">${h(r.items[0] && r.items[0].name)}${r.items.length > 1 ? ` <span class="muted">+${r.items.length - 1}</span>` : ''}</div><div class="t2 mono">${h(r.items[0] && r.items[0].code)}</div></td><td>${h(r.fromName)}</td><td>${h(r.toName || r.dept)}<div class="t2">${h(r.toName ? r.dept : '')}</div></td><td class="hide-m">${h(r.location)}</td><td class="hide-m">${h(r.reason)}<div class="t2">${h(r.condition)}</div></td><td class="nowrap" data-stop>${r.status === 'pending' && can('move') ? `<button class="btn sm pri" data-confirm="${h(r.no)}">Chốt</button> ` : ''}<button class="icon-btn" title="In biên bản" data-print="${h(r.no)}">${icon('print')}</button> ${r.signedUrl ? `<a class="icon-btn" title="Bản đã ký" href="${h(r.signedUrl)}" target="_blank" rel="noopener">${icon('link')}</a>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Chưa có phiếu</div>'}</div>${pager(rows.length, st)}</div>`;
  bindTabs(el, st, 'tab', rr); bindFilters(el, st, rr); bindPager(el, st, rr);
  el.querySelectorAll('tr[data-no]').forEach(r => r.onclick = e => { if (e.target.closest('[data-stop]')) return; showMove(T.find(x => x.no === r.dataset.no)); });
  el.querySelectorAll('[data-print]').forEach(b => b.onclick = () => printMove(T.find(x => x.no === b.dataset.print)));
  el.querySelectorAll('[data-confirm]').forEach(b => b.onclick = () => confirmFlow(T.find(x => x.no === b.dataset.confirm)));
  const X = {
    export: () => exportXlsx(`giao-nhan-${today()}.xlsx`, rows.flatMap(r => r.items.map(i => ({ 'Ngày': fmtDate(r.date), 'Số phiếu': r.no, 'Loại': KIND[r.kind], 'Mã tài sản': i.code, 'Tên tài sản': i.name, 'Người giao': r.fromName, 'Người nhận': r.toName, 'Phòng ban': r.dept, 'Vị trí': r.location, 'Site Manager': r.siteManager, 'Tình trạng': r.condition, 'Lý do': r.reason, 'Người duyệt': r.approverName, 'Trạng thái': r.status === 'pending' ? 'Chờ chốt' : r.status === 'cancelled' ? 'Đã huỷ' : 'Đã chốt', 'Bản ký': r.signedUrl })))),
    issue: () => moveForm('issue'), return: () => moveForm('return'), transfer: () => moveForm('transfer'),
  };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}

/* ================= LOANS ================= */
export function loanForm(preset = []) {
  const pool = state.assets.filter(a => a.status === 'in_stock');
  const selected = new Set(preset.filter(c => pool.some(a => a.code === c)));
  const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  openDrawer({
    title: 'Cho mượn', sub: 'Mượn ngắn ngày, có hạn trả; khác cấp phát dài hạn', submit: 'Cho mượn',
    html: `<div class="sect"><div class="st">Tài sản trong kho</div><div data-picker></div><div style="height:10px"></div></div>
      <div class="sect"><div class="st">Phiếu mượn</div>${field('Người mượn', empSel('borrowerId', ''), { req: true })}
      <div class="row2">${field('Ngày mượn', inp('date', today(), 'date'), { req: true })}${field('Hạn trả', inp('due', plus(7), 'date'), { req: true, hint: '<a href="#" data-d="1">+1 ngày</a> · <a href="#" data-d="3">+3</a> · <a href="#" data-d="7">+7</a> · <a href="#" data-d="14">+14</a>' })}</div>
      ${field('Ghi chú', '<textarea name="note" placeholder="Vd: Laptop dự phòng cho buổi đào tạo"></textarea>')}</div>`,
    onMount(root) {
      assetPicker(root.querySelector('[data-picker]'), sortBy(pool, a => a.code), selected);
      root.querySelectorAll('[data-d]').forEach(a => a.onclick = e => { e.preventDefault(); const d = new Date(val(root, 'date') || today()); d.setDate(d.getDate() + +a.dataset.d); root.querySelector('[name=due]').value = d.toISOString().slice(0, 10); });
    },
    async onSubmit(root) { await doLoan({ codes: selected, borrowerId: val(root, 'borrowerId'), date: val(root, 'date'), due: val(root, 'due'), note: val(root, 'note') }); toast('Đã ghi phiếu mượn'); },
  });
}
export function loanReturnForm(loan) {
  if (!loan) return;
  openDrawer({
    title: 'Nhận trả', sub: `${h(loan.code)} · ${h(loan.name)} · ${h(loan.borrowerName)}`, submit: 'Nhận trả',
    html: `<div class="row2">${field('Ngày trả', inp('date', today(), 'date'), { req: true })}${field('Tình trạng khi trả', inp('condition', 'Tốt'))}</div>${field('Cất về', combo('location', state.lists.locations, state.settings.warehouse))}
      <label class="check"><input type="checkbox" name="broken"><span>Tài sản bị hỏng <span class="muted small">(chuyển sang Hỏng, chờ thanh lý)</span></span></label>`,
    async onSubmit(root) { await doLoanReturn(loan, { date: val(root, 'date'), condition: val(root, 'condition'), location: val(root, 'location'), broken: val(root, 'broken') }); toast('Đã nhận trả'); },
  });
}
export function pageLoans(el, arg) {
  const st = U('loans', { tab: 'open', q: '', page: 0 });
  if (arg && st._arg !== arg) { st.tab = arg; st._arg = arg; }
  const rr = () => keepFocus(() => pageLoans(el));
  const t = today(), Lo = state.loans;
  const open = Lo.filter(l => l.status === 'open');
  const late = open.filter(l => l.due < t);
  const soon = open.filter(l => l.due >= t && daysBetween(t, l.due) <= 3);
  let rows = Lo.filter(l => st.tab === 'all' || (st.tab === 'late' ? l.status === 'open' && l.due < t : l.status === st.tab)).filter(l => match(st.q, l.code, l.name, l.borrowerName, l.note, l.no));
  rows = sortBy(rows, l => l.status === 'open' ? l.due : 'z' + l.returnDate);
  if (st.tab !== 'open' && st.tab !== 'late') rows.reverse();
  el.innerHTML = pageHead('Tài sản', 'Mượn trả', 'Cho mượn ngắn ngày có hạn trả, khác với cấp phát dài hạn',
    `<button class="btn" data-x="export">${icon('down')}Xuất Excel</button>` + (can('move') ? `<button class="btn pri" data-x="loan">${icon('plus')}Cho mượn</button>` : '')) +
    `<div class="stats"><div class="stat"><div class="lb">Đang cho mượn</div><div class="v">${open.length}</div></div><div class="stat"><div class="lb">Quá hạn</div><div class="v" style="color:${late.length ? 'var(--bad)' : ''}">${late.length}</div></div><div class="stat"><div class="lb">Trả trong 3 ngày</div><div class="v">${soon.length}</div></div><div class="stat"><div class="lb">Đã trả</div><div class="v">${Lo.length - open.length}</div></div></div>` +
    tabsHtml([{ k: 'open', l: 'Đang mượn', n: open.length }, { k: 'late', l: 'Quá hạn', n: late.length }, { k: 'closed', l: 'Đã trả', n: Lo.length - open.length }, { k: 'all', l: 'Tất cả', n: Lo.length }], st.tab) +
    `<div class="card"><div class="toolbar"><input type="search" data-q data-keep="loans-q" placeholder="Tìm tài sản, người mượn" value="${h(st.q)}"><span class="count">${rows.length} phiếu</span></div>
    <div class="tbl-wrap">${rows.length ? `<table class="tbl"><thead><tr><th>Tài sản</th><th>Người mượn</th><th>Ngày mượn</th><th>Hạn trả</th><th>Trả lại</th><th class="hide-m">Ghi chú</th></tr></thead><tbody>${rows.map(l => {
      const d = daysBetween(t, l.due);
      return `<tr><td><a href="#/a/${encodeURIComponent(l.code)}" class="t1">${h(l.name)}</a><div class="t2 mono">${h(l.code)} · ${h(l.no)}</div></td><td>${empLink(l.borrowerId, l.borrowerName)}<div class="t2">${h(l.dept)}</div></td><td>${fmtDate(l.date)}</td><td>${fmtDate(l.due)}${l.status === 'open' ? `<div>${d < 0 ? `<span class="badge b-late">Quá ${-d} ngày</span>` : `<span class="t2">còn ${d} ngày</span>`}</div>` : ''}</td><td>${l.status === 'open' ? (can('move') ? `<button class="btn sm" data-ret="${h(l.no)}">Nhận trả</button>` : '') : `${fmtDate(l.returnDate)}<div class="t2">${h(l.returnCondition)}</div>`}</td><td class="hide-m">${h(l.note)}</td></tr>`;
    }).join('')}</tbody></table>` : '<div class="empty">Không có phiếu mượn</div>'}</div></div>`;
  bindTabs(el, st, 'tab', rr); bindFilters(el, st, rr);
  el.querySelectorAll('[data-ret]').forEach(b => b.onclick = () => loanReturnForm(Lo.find(l => l.no === b.dataset.ret)));
  const X = {
    export: () => exportXlsx(`muon-tra-${today()}.xlsx`, rows.map(l => ({ 'Số phiếu': l.no, 'Mã tài sản': l.code, 'Tên tài sản': l.name, 'Người mượn': l.borrowerName, 'Phòng ban': l.dept, 'Ngày mượn': fmtDate(l.date), 'Hạn trả': fmtDate(l.due), 'Ngày trả': fmtDate(l.returnDate), 'Tình trạng khi trả': l.returnCondition, 'Ghi chú': l.note }))),
    loan: () => loanForm(),
  };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}

/* ================= DISPOSALS ================= */
export function disposeForm(preset = []) {
  const pool = state.assets.filter(a => ['in_stock', 'broken', 'lost'].includes(a.status));
  const selected = new Set(preset.filter(c => pool.some(a => a.code === c)));
  openDrawer({
    title: 'Thanh lý tài sản', sub: 'In theo List of no use & broken FA/EQ (BR-03-F15); không ghi tiền', submit: 'Thanh lý',
    html: `<div class="sect"><div class="st">Tài sản (trong kho, hỏng, thất lạc)</div><div data-picker></div><div style="height:10px"></div></div>
      <div class="sect"><div class="st">Phiếu thanh lý</div><div class="row2">${field('Ngày', inp('date', today(), 'date'), { req: true })}${field('Hình thức', sel('method', state.lists.disposalMethods, '', { empty: 'Chọn' }), { req: true })}</div>
      ${field('Department', combo('dept', state.lists.depts, 'S-AD'))}${field('Lý do / Remark', inp('reason', '', 'text', 'placeholder="Vd: Hỏng bo mạch, hết linh kiện thay thế"'))}<div class="row2">${field('Số quyết định', inp('decisionNo', '', 'text', 'placeholder="QĐ-2026-001"'))}${field('Người duyệt', empSel('approverId', ''))}</div>
      ${field('Ghi chú', '<textarea name="note"></textarea>')}</div><label class="check"><input type="checkbox" name="print" checked><span>Mở biên bản thanh lý để in sau khi lưu</span></label>`,
    onMount(root) { assetPicker(root.querySelector('[data-picker]'), sortBy(pool, a => a.code), selected); },
    async onSubmit(root) {
      const ok = await confirmBox('Thanh lý tài sản?', `${selected.size} tài sản sẽ chuyển sang <b>Đã thanh lý</b> và rời khỏi danh sách đang quản lý.`, 'Thanh lý', true);
      if (!ok) return false;
      const rec = await doDispose({ codes: selected, dept: val(root, 'dept'), date: val(root, 'date'), method: val(root, 'method'), reason: val(root, 'reason'), decisionNo: val(root, 'decisionNo'), approverId: val(root, 'approverId'), note: val(root, 'note') });
      toast(`Đã lập ${rec.no}`);
      if (val(root, 'print')) printDisposal(rec);
    },
  });
}
function showDisposal(r) {
  openDrawer({
    title: `Thanh lý · ${r.no}`, sub: `${fmtDate(r.date)} · lập bởi ${h(r.by || '')}`,
    html: `<div class="kv" style="margin-bottom:12px">${[['Hình thức', r.method], ['Số quyết định', r.decisionNo], ['Người duyệt', r.approverName], ['Lý do', r.reason], ['Ghi chú', r.note]].map(([k, v]) => `<div><div class="k">${k}</div><div class="v">${h(v || '—')}</div></div>`).join('')}</div>
      <div class="card"><table class="tbl"><thead><tr><th>Tài sản</th><th>Trước thanh lý</th></tr></thead><tbody>${r.items.map(i => `<tr><td><a href="#/a/${encodeURIComponent(i.code)}">${h(i.name)}</a><div class="t2 mono">${h(i.code)}</div></td><td>${h(STATUS[i.prevStatus] || '')}</td></tr>`).join('')}</tbody></table></div><div style="margin-top:12px">${signedBox(r)}</div>`,
    extraFoot: `<button class="btn" type="button" data-p>${icon('print')}In biên bản</button>`,
    onMount(root, close) { root.querySelector('[data-p]').onclick = () => printDisposal(r); bindSigned(root, 'disposals', r, close); },
  });
}
export function pageDisposals(el) {
  const st = U('disp', { q: '', method: '' });
  const rr = () => keepFocus(() => pageDisposals(el));
  const D = state.disposals, y = String(new Date().getFullYear());
  let rows = D.filter(r => (!st.method || r.method === st.method) && match(st.q, r.no, r.reason, r.decisionNo, r.method, ...r.items.map(i => i.code + ' ' + i.name)));
  rows = sortBy(rows, r => (r.date || '') + r.at).reverse();
  const waiting = state.assets.filter(a => a.status === 'broken' || a.status === 'lost').length;
  el.innerHTML = pageHead('Tài sản', 'Thanh lý', 'Ghi nhận bán, cho tặng, huỷ bỏ, trả nhà cung cấp; không ghi giá trị',
    `<button class="btn" data-x="export">${icon('down')}Xuất Excel</button>` + (can('move') ? `<button class="btn pri" data-x="add">${icon('trash')}Thanh lý tài sản</button>` : '')) +
    `<div class="stats"><div class="stat link" data-go="assets/issue"><div class="lb">Chờ thanh lý</div><div class="v">${waiting}</div><div class="s">Hỏng + thất lạc</div></div><div class="stat"><div class="lb">Phiếu năm ${y}</div><div class="v">${D.filter(r => (r.date || '').startsWith(y)).length}</div></div><div class="stat"><div class="lb">Tài sản đã thanh lý</div><div class="v">${state.assets.filter(a => a.status === 'disposed').length}</div></div></div>
    <div class="card"><div class="toolbar"><input type="search" data-q data-keep="disp-q" placeholder="Tìm tài sản, lý do, số quyết định" value="${h(st.q)}">${filterSel('method', 'Mọi hình thức', state.lists.disposalMethods, st.method)}<span class="count">${rows.length} phiếu</span></div>
    <div class="tbl-wrap">${rows.length ? `<table class="tbl"><thead><tr><th>Ngày</th><th>Tài sản</th><th>Hình thức</th><th class="hide-m">Quyết định</th><th>Biên bản</th></tr></thead><tbody>${rows.map(r => `<tr class="click" data-no="${h(r.no)}"><td class="nowrap"><div class="t1">${fmtDate(r.date)}</div><div class="t2 mono">${h(r.no)}</div></td><td><div class="t1">${h(r.items[0] && r.items[0].name)}${r.items.length > 1 ? ` <span class="muted">+${r.items.length - 1}</span>` : ''}</div><div class="t2 mono">${h(r.items[0] && r.items[0].code)}</div></td><td>${h(r.method)}<div class="t2">${h(r.reason)}</div></td><td class="hide-m">${h(r.decisionNo)}<div class="t2">${h(r.approverName)}</div></td><td data-stop class="nowrap"><button class="icon-btn" data-print="${h(r.no)}" title="In biên bản">${icon('print')}</button> ${r.signedUrl ? `<a class="icon-btn" href="${h(r.signedUrl)}" target="_blank" rel="noopener">${icon('link')}</a>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Chưa có phiếu thanh lý</div>'}</div></div>`;
  bindFilters(el, st, rr);
  el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  el.querySelectorAll('tr[data-no]').forEach(r => r.onclick = e => { if (e.target.closest('[data-stop]')) return; showDisposal(D.find(x => x.no === r.dataset.no)); });
  el.querySelectorAll('[data-print]').forEach(b => b.onclick = () => printDisposal(D.find(x => x.no === b.dataset.print)));
  const X = {
    export: () => exportXlsx(`thanh-ly-${today()}.xlsx`, rows.flatMap(r => r.items.map(i => ({ 'Ngày': fmtDate(r.date), 'Số phiếu': r.no, 'Mã tài sản': i.code, 'Tên tài sản': i.name, 'Hình thức': r.method, 'Lý do': r.reason, 'Số quyết định': r.decisionNo, 'Người duyệt': r.approverName })))),
    add: () => disposeForm(),
  };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}

/* ================= LABEL DIALOG ================= */
export function labelDialog(assets) {
  if (!assets.length) return toast('Chọn ít nhất một tài sản', true);
  const L = state.settings.label;
  openDrawer({
    title: 'In tem QR', sub: `${assets.length} tem · khổ A4 ${L.cols} × ${L.rows} = ${L.cols * L.rows} tem/trang`, submit: 'Mở trang in',
    html: `${field('Bắt đầu từ ô số', inp('start', 1, 'number', `min="1" max="${L.cols * L.rows}"`), { hint: 'Dùng tiếp tờ decal đã in dở: nhập số thứ tự ô trống đầu tiên (đếm từ trái sang phải, trên xuống dưới)' })}
      <div class="notice">Kích thước tem, số cột, số hàng và lề giấy chỉnh trong <a href="#/settings">Cài đặt</a> (Quản trị). Khi in, chọn khổ A4, tỉ lệ 100% (không “Fit to page”).</div>`,
    async onSubmit(root) { printLabels(sortBy(assets, a => a.code), Math.max(1, parseInt(val(root, 'start'), 10) || 1)); },
  });
}

