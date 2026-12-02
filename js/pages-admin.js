// Pages: audits, employees, reports, labels, lists, templates, users, logs, settings.
import {
  state, STATUS, STATUS_COLOR, ROLES, GROUPS, AUDIT_RES, DEFAULT_LISTS, DEFAULT_SETTINGS, can, h, fmtDate, fmtDateTime, today, match, sortBy,
  initials, statusBadge, empById, assetByCode, activeAssets, heldBy, icon, toast, errMsg, confirmBox, openDrawer, val, field, inp, sel, combo,
  empSel, exportXlsx, readXlsx, pickFile, logOp, histOp, nowIso, docId, genId, qrDataUrl, assetUrl, pad,
  keepFocus, GROUP_LABEL, depr, addMonths, norm,
} from './core.js';
import { printAudit, printHolding, TEMPLATE_KINDS, DEFAULT_TEMPLATES, TEMPLATE_LABELS, TEMPLATE_MULTI, EXCEL_FORMS, tpl, printMove } from './print.js';
import { ui, labelDialog, moveForm, empLink } from './pages-ops.js';

const U = (k, d) => (ui[k] = ui[k] || d);
const go = p => { location.hash = '#/' + p; };
const B = () => state.backend;
function pageHead(crumb, title, sub, acts = '') {
  return `<div class="crumb">${h(crumb)}</div><div class="ph"><div><h1>${h(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="acts">${acts}</div></div>`;
}
const tabsHtml = (tabs, cur) => `<div class="tabs">${tabs.map(t => `<button class="tab ${t.k === cur ? 'on' : ''}" data-tab="${h(t.k)}">${h(t.l)}${t.n !== undefined ? `<span class="n">${t.n}</span>` : ''}</button>`).join('')}</div>`;
const uniq = arr => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
const who = () => (state.profile && state.profile.name) || (state.user && state.user.email) || '';

/* ================= AUDITS ================= */
export async function recordAudit(audit, code, patch) {
  await B().commit([{ op: 'merge', path: 'audits/' + audit.id, data: { items: { [code]: { ...patch, at: nowIso(), by: who() } }, updatedAt: nowIso() } }]);
}
function auditStats(a) {
  const items = Object.values(a.items || {});
  const c = k => items.filter(i => i.result === k).length;
  return { total: items.length, done: items.filter(i => i.result).length, present: c('present'), missing: c('missing'), broken: c('broken'), wrong: c('wrong') };
}
const chip = (n, l, color) => n ? `<span class="badge" style="background:${color}1f;color:${color}">${l} ${n}</span>` : '';
export function pageAudits(el) {
  const list = sortBy(state.audits, a => a.date + a.no).reverse();
  el.innerHTML = pageHead('Tài sản', 'Kiểm kê', 'Mỗi đợt chụp lại sổ lúc tạo. Kiểm xong bấm Áp dụng để cập nhật tình trạng, vị trí vào sổ.',
    can('audit.manage') ? `<button class="btn pri" data-newaudit>${icon('plus')}Tạo đợt kiểm kê</button>` : '') +
    (list.length ? `<div class="audit-cards">${list.map(a => { const s = auditStats(a); const pct = s.total ? Math.round(s.done / s.total * 100) : 0; return `<div class="card audit-card" data-id="${h(a.id)}"><div class="bd"><div style="display:flex;gap:8px;align-items:center"><b style="font-size:15px">${h(a.no)}</b>${a.period ? `<span class="tag">${h(a.period)}</span>` : ''}<span style="flex:1"></span><span class="badge b-${a.status}">${a.status === 'open' ? 'Đang kiểm' : 'Đã áp dụng ' + fmtDate(a.appliedAt)}</span></div>
      <div class="small muted" style="margin:2px 0 10px">${fmtDate(a.date)} · ${h(a.auditorName || '')} · ${h(a.scopeLabel || 'Tất cả')}</div>
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px"><span>Đã kiểm ${s.done} / ${s.total}</span><b>${pct}%</b></div><div class="progress"><span style="width:${pct}%"></span></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${chip(s.present, 'Có mặt', '#1f9d55')}${chip(s.missing, 'Thiếu', '#c77700')}${chip(s.broken, 'Hỏng', '#d93b3b')}${chip(s.wrong, 'Sai vị trí', '#2b6fd6')}</div></div></div>`; }).join('')}</div>`
      : '<div class="card"><div class="empty">Chưa có đợt kiểm kê nào.</div></div>');
  el.querySelectorAll('[data-id]').forEach(c => c.onclick = () => go('audit/' + encodeURIComponent(c.dataset.id)));
  const n = el.querySelector('[data-newaudit]'); if (n) n.onclick = auditForm;
}
function auditForm() {
  const L = state.lists;
  const y = new Date().getFullYear();
  const scopeOpts = { all: [], dept: uniq(activeAssets().map(a => a.dept)), location: uniq(activeAssets().map(a => a.location)), category: uniq(activeAssets().map(a => a.category)) };
  openDrawer({
    title: 'Tạo đợt kiểm kê', sub: 'Lấy danh sách tài sản chưa thanh lý theo phạm vi, ghi lại vị trí và người dùng theo sổ', submit: 'Tạo đợt',
    html: `<div class="sect"><div class="st">Đợt kiểm kê</div><div class="row2">${field('Ngày kiểm', inp('date', today(), 'date'), { req: true })}${field('Người kiểm', empSel('auditorId', state.profile.employeeId || ''))}</div>
      ${field('Kỳ báo cáo', sel('periodKind', [{ value: 'year', label: 'Cả năm' }, { value: 'half', label: '6 tháng đầu năm' }, { value: 'none', label: 'Không theo kỳ' }], 'year'))}
      ${field('Tên kỳ', inp('period', `Cả năm ${y}`))}</div>
      <div class="sect"><div class="st">Phạm vi</div>${field('Kiểm theo', sel('scope', [{ value: 'all', label: 'Tất cả tài sản' }, { value: 'dept', label: 'Phòng ban' }, { value: 'location', label: 'Vị trí' }, { value: 'category', label: 'Loại tài sản' }], 'all'))}
      <div data-scopeval></div><div class="notice" data-count></div></div>`,
    onMount(root) {
      const sc = root.querySelector('[name=scope]'), box = root.querySelector('[data-scopeval]'), cnt = root.querySelector('[data-count]');
      const pk = root.querySelector('[name=periodKind]'), pn = root.querySelector('[name=period]');
      pk.onchange = () => { pn.value = pk.value === 'year' ? `Cả năm ${y}` : pk.value === 'half' ? `6 tháng đầu năm ${y}` : ''; };
      const upd = () => { const n = scoped(sc.value, val(root, 'scopeValue')).length; cnt.innerHTML = `Đợt này gồm <b>${n}</b> tài sản.`; };
      const draw = () => { box.innerHTML = sc.value === 'all' ? '' : field('Chọn', sel('scopeValue', scopeOpts[sc.value], '', { empty: 'Chọn' })); const s = box.querySelector('select'); if (s) s.onchange = upd; upd(); };
      sc.onchange = draw; draw();
    },
    async onSubmit(root) {
      const scope = val(root, 'scope'), sv = val(root, 'scopeValue');
      if (scope !== 'all' && !sv) throw new Error('Chọn giá trị phạm vi.');
      const assets = scoped(scope, sv);
      if (!assets.length) throw new Error('Phạm vi không có tài sản nào.');
      const date = val(root, 'date');
      let no = 'KK-' + date.replace(/-/g, '');
      let i = 2; while (state.audits.some(a => a.no === no)) no = 'KK-' + date.replace(/-/g, '') + '-' + i++;
      const aud = empById(val(root, 'auditorId'));
      const items = {};
      for (const a of assets) items[a.code] = { name: a.name, location: a.location || '', holderName: a.holderName || '', dept: a.dept || '', status: a.status, result: '', note: '', actualLocation: '' };
      const scopeLabel = scope === 'all' ? 'Tất cả' : `${{ dept: 'Phòng ban', location: 'Vị trí', category: 'Loại' }[scope]}: ${sv}`;
      await B().commit([{ op: 'set', path: 'audits/' + no, data: { no, date, auditorId: aud ? aud.id : '', auditorName: aud ? aud.name : who(), period: val(root, 'period'), scope, scopeValue: sv, scopeLabel, status: 'open', items, at: nowIso(), by: who() } }, logOp('Tạo đợt kiểm kê', no, `${assets.length} tài sản`)]);
      toast(`Đã tạo đợt ${no}`);
      go('audit/' + no);
    },
  });
}
function scoped(scope, v) {
  return activeAssets().filter(a => scope === 'all' || (a[scope] || '') === v);
}
export function pageAudit(el, id) {
  id = decodeURIComponent(id || '');
  const a = state.audits.find(x => x.id === id);
  if (!a) { el.innerHTML = state.ready.audits ? '<div class="card"><div class="empty">Không tìm thấy đợt kiểm kê</div></div>' : '<div class="empty">Đang tải…</div>'; return; }
  const st = U('audit-' + id, { tab: 'todo', q: '' });
  const rr = () => keepFocus(() => pageAudit(el, id));
  const s = auditStats(a);
  const open = a.status === 'open';
  const rec = open && can('audit.record');
  const all = Object.entries(a.items || {}).map(([code, it]) => ({ code, ...it }));
  const rows = sortBy(all.filter(i => (st.tab === 'all' || (st.tab === 'todo' ? !i.result : st.tab === 'issue' ? ['missing', 'broken', 'wrong'].includes(i.result) : i.result === 'present')) && match(st.q, i.code, i.name, i.location, i.holderName, i.dept)), i => i.code);
  el.innerHTML = `<div class="crumb"><a href="#/audits">Kiểm kê</a> / ${h(a.no)}</div>
    <div class="ph"><div><h1>Đợt ${h(a.no)}</h1><div class="sub">${fmtDate(a.date)} · người kiểm ${h(a.auditorName)} · ${h(a.scopeLabel || 'Tất cả')}${a.period ? ' · ' + h(a.period) : ''} · ${open ? 'đang kiểm' : 'đã áp dụng ' + fmtDate(a.appliedAt)}</div></div>
    <div class="acts"><button class="btn" data-x="print">${icon('print')}Biên bản</button><button class="btn" data-x="export">${icon('down')}Xuất Excel</button>${open && can('audit.manage') ? `<button class="btn danger" data-x="del">${icon('trash')}Xoá đợt</button><button class="btn pri" data-x="apply">${icon('check')}Áp dụng vào sổ</button>` : ''}</div></div>
    <div class="stats"><div class="stat"><div class="lb">Tổng</div><div class="v">${s.total}</div></div><div class="stat"><div class="lb">Chưa kiểm</div><div class="v">${s.total - s.done}</div></div><div class="stat"><div class="lb">Có mặt</div><div class="v" style="color:var(--good)">${s.present}</div></div><div class="stat"><div class="lb">Thiếu / hỏng</div><div class="v" style="color:var(--bad)">${s.missing + s.broken}</div></div><div class="stat"><div class="lb">Sai vị trí</div><div class="v" style="color:var(--info)">${s.wrong}</div></div></div>
    ${open && rec ? '<div class="notice">Quét tem QR trên từng thiết bị bằng điện thoại: trang tài sản mở ra sẽ có nút ghi kết quả cho đợt này. Hoặc ghi trực tiếp trong bảng dưới.</div>' : ''}
    ${tabsHtml([{ k: 'todo', l: 'Chưa kiểm', n: s.total - s.done }, { k: 'issue', l: 'Có vấn đề', n: s.missing + s.broken + s.wrong }, { k: 'ok', l: 'Có mặt', n: s.present }, { k: 'all', l: 'Tất cả', n: s.total }], st.tab)}
    <div class="card"><div class="toolbar"><input type="search" data-q data-keep="audit-q" placeholder="Tìm mã, tên, vị trí, người dùng" value="${h(st.q)}">${rec && st.tab === 'todo' && rows.length ? `<button class="btn sm" data-x="allok">Đánh dấu ${rows.length} dòng đang hiện là Có mặt</button>` : ''}<span class="count">${rows.length} tài sản</span></div>
    <div class="tbl-wrap">${rows.length ? `<table class="tbl"><thead><tr><th>Tài sản</th><th class="hide-m">Theo sổ</th><th>Kết quả</th><th>Ghi chú</th></tr></thead><tbody>${rows.slice(0, 300).map(i => `<tr data-code="${h(i.code)}"><td><a class="t1" href="#/a/${encodeURIComponent(i.code)}">${h(i.name)}</a><div class="t2 mono">${h(i.code)}</div></td><td class="hide-m">${h(i.location)}<div class="t2">${h(i.holderName)}</div></td>
      <td>${rec ? `<div class="res-btns">${Object.entries(AUDIT_RES).map(([k, l]) => `<button type="button" data-res="${k}" class="${k} ${i.result === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : h(AUDIT_RES[i.result] || 'Chưa kiểm')}${i.result === 'wrong' ? (rec ? `<input type="text" data-loc placeholder="Vị trí thực tế" value="${h(i.actualLocation)}" style="margin-top:4px" list="audit-locs">` : `<div class="t2">Thực tế: ${h(i.actualLocation)}</div>`) : ''}</td>
      <td>${rec ? `<input type="text" data-note placeholder="Ghi chú" value="${h(i.note)}">` : h(i.note)}${i.by ? `<div class="t2">${h(i.by)} · ${fmtDateTime(i.at)}</div>` : ''}</td></tr>`).join('')}</tbody></table>${rows.length > 300 ? '<div class="pager">Hiện 300 dòng đầu, dùng ô tìm để lọc</div>' : ''}` : '<div class="empty">Không có tài sản nào ở mục này</div>'}</div></div>
    <datalist id="audit-locs">${state.lists.locations.map(l => `<option value="${h(l)}">`).join('')}</datalist>`;
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; rr(); });
  const q = el.querySelector('[data-q]'); q.oninput = () => { st.q = q.value; rr(); };
  el.querySelectorAll('tr[data-code]').forEach(tr => {
    const code = tr.dataset.code;
    tr.querySelectorAll('[data-res]').forEach(b => b.onclick = async () => { try { await recordAudit(a, code, { result: b.dataset.res }); } catch (e) { toast(errMsg(e), true); } });
    const n = tr.querySelector('[data-note]'); if (n) n.onchange = async () => { try { await recordAudit(a, code, { note: n.value.trim() }); } catch (e) { toast(errMsg(e), true); } };
    const l = tr.querySelector('[data-loc]'); if (l) l.onchange = async () => { try { await recordAudit(a, code, { actualLocation: l.value.trim() }); } catch (e) { toast(errMsg(e), true); } };
  });
  const X = {
    print: () => printAudit(a),
    export: () => exportXlsx(`${a.no}.xlsx`, sortBy(all, i => i.code).map(i => ({ 'Mã tài sản': i.code, 'Tên tài sản': i.name, 'Vị trí theo sổ': i.location, 'Người dùng theo sổ': i.holderName, 'Phòng ban': i.dept, 'Kết quả': AUDIT_RES[i.result] || 'Chưa kiểm', 'Vị trí thực tế': i.actualLocation, 'Ghi chú': i.note, 'Người ghi': i.by, 'Thời điểm': fmtDateTime(i.at) }))),
    allok: async () => {
      if (!await confirmBox('Đánh dấu Có mặt?', `${rows.length} tài sản chưa kiểm đang hiện sẽ được ghi là <b>Có mặt</b>.`)) return;
      const items = {}; for (const i of rows) items[i.code] = { result: 'present', at: nowIso(), by: who() };
      try { await B().commit([{ op: 'merge', path: 'audits/' + a.id, data: { items, updatedAt: nowIso() } }]); toast('Đã ghi'); } catch (e) { toast(errMsg(e), true); }
    },
    del: async () => {
      if (!await confirmBox('Xoá đợt kiểm kê?', `Xoá đợt <b>${h(a.no)}</b> cùng kết quả đã ghi. Sổ tài sản không đổi.`, 'Xoá', true)) return;
      try { await B().commit([{ op: 'delete', path: 'audits/' + a.id }, logOp('Xoá đợt kiểm kê', a.no)]); toast('Đã xoá'); go('audits'); } catch (e) { toast(errMsg(e), true); }
    },
    apply: async () => {
      const todo = s.total - s.done;
      const ok = await confirmBox('Áp dụng kết quả vào sổ?', `Thiếu → <b>Thất lạc</b> (${s.missing}), Hỏng → <b>Hỏng</b> (${s.broken}), Sai vị trí → cập nhật vị trí thực tế (${s.wrong}). ${todo ? `<br><b>${todo}</b> tài sản chưa kiểm sẽ giữ nguyên.` : ''}<br>Sau khi áp dụng, đợt không sửa được nữa.`, 'Áp dụng');
      if (!ok) return;
      const ops = [];
      for (const i of all) {
        if (!i.result) continue;
        const cur = assetByCode(i.code);
        if (!cur || cur.status === 'disposed') continue;
        let detail = '';
        if (i.result === 'missing' && cur.status !== 'lost') { ops.push({ op: 'merge', path: 'assets/' + docId(i.code), data: { status: 'lost', updatedAt: nowIso() } }); detail = 'Chuyển sang Thất lạc'; }
        if (i.result === 'broken' && cur.status !== 'broken') { ops.push({ op: 'merge', path: 'assets/' + docId(i.code), data: { status: 'broken', updatedAt: nowIso() } }); detail = 'Chuyển sang Hỏng'; }
        if (i.result === 'wrong' && i.actualLocation) { ops.push({ op: 'merge', path: 'assets/' + docId(i.code), data: { location: i.actualLocation, updatedAt: nowIso() } }); detail = `Vị trí ${i.location || '—'} → ${i.actualLocation}`; }
        ops.push(histOp(i.code, 'audit', 'Kiểm kê: ' + AUDIT_RES[i.result], [detail, i.note].filter(Boolean).join(' · '), a.no, a.date));
      }
      ops.push({ op: 'merge', path: 'audits/' + a.id, data: { status: 'applied', appliedAt: today(), appliedBy: who() } });
      ops.push(logOp('Áp dụng kiểm kê', a.no, `${s.done}/${s.total} đã kiểm`));
      try { await B().commit(ops); toast('Đã áp dụng vào sổ'); } catch (e) { toast(errMsg(e), true); }
    },
  };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}

/* ================= EMPLOYEES ================= */
export function pageEmployees(el, arg, sub) {
  const st = U('emp', { tab: 'active', q: '', dept: '' });
  if (arg && st._arg !== arg) { st.tab = arg; st._arg = arg; }
  const rr = () => keepFocus(() => pageEmployees(el));
  const E = state.employees;
  const leftHold = e => e.active === false && heldBy(e.id).length;
  let rows = E.filter(e => st.tab === 'all' || (st.tab === 'left' ? leftHold(e) : e.active !== false)).filter(e => (!st.dept || e.dept === st.dept) && match(st.q, e.name, e.code, e.phone, e.email, e.dept, e.title));
  rows = sortBy(rows, e => e.name);
  const holding = E.filter(e => heldBy(e.id).length).length;
  el.innerHTML = pageHead('Nhân sự', 'Nhân viên', `${E.filter(e => e.active !== false).length} người đang làm · ${holding} người đang giữ tài sản`,
    `<button class="btn" data-x="export">${icon('down')}Xuất Excel</button>` + (can('employee.edit') ? `<button class="btn" data-x="import">${icon('up')}Nhập từ Excel</button><button class="btn pri" data-x="add">${icon('plus')}Thêm nhân viên</button>` : '')) +
    tabsHtml([{ k: 'active', l: 'Đang làm', n: E.filter(e => e.active !== false).length }, { k: 'left', l: 'Đã nghỉ còn giữ tài sản', n: E.filter(leftHold).length }, { k: 'all', l: 'Tất cả', n: E.length }], st.tab) +
    `<div class="card"><div class="toolbar"><input type="search" data-q data-keep="emp-q" placeholder="Tìm tên, mã, số điện thoại, email" value="${h(st.q)}"><select data-f="dept" style="width:auto"><option value="">Tất cả phòng ban</option>${uniq(E.map(e => e.dept)).map(d => `<option ${d === st.dept ? 'selected' : ''}>${h(d)}</option>`).join('')}</select><span class="count">${rows.length} người</span></div>
    <div class="tbl-wrap">${rows.length ? `<table class="tbl"><thead><tr><th>Nhân viên</th><th>Phòng ban</th><th class="hide-m">Liên hệ</th><th>Đang giữ</th><th>Trạng thái</th></tr></thead><tbody>${rows.map(e => { const n = heldBy(e.id).length; return `<tr class="click" data-id="${h(e.id)}"><td><div style="display:flex;gap:9px;align-items:center"><span class="avatar">${initials(e.name)}</span><div><div class="t1">${h(e.name)} ${e.isKeeper ? '<span class="tag">Quản lý kho</span>' : ''}</div><div class="t2 mono">${h(e.code || e.id)}</div></div></div></td><td>${h(e.dept)}<div class="t2">${h(e.title)}</div></td><td class="hide-m">${h(e.phone)}<div class="t2">${h(e.email)}</div></td><td>${n ? `<b>${n}</b> tài sản` : '<span class="muted">Không</span>'}</td><td>${e.active === false ? '<span class="badge b-closed">Đã nghỉ</span>' : '<span class="badge b-in_use">Đang làm</span>'}</td></tr>`; }).join('')}</tbody></table>` : `<div class="empty">${E.length ? 'Không có nhân viên phù hợp' : 'Chưa có nhân viên. Thêm tay hoặc nhập từ Excel.'}</div>`}</div></div>`;
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; rr(); });
  el.querySelector('[data-q]').oninput = e => { st.q = e.target.value; rr(); };
  el.querySelector('[data-f]').onchange = e => { st.dept = e.target.value; rr(); };
  el.querySelectorAll('tr[data-id]').forEach(r => r.onclick = () => empDrawer(empById(r.dataset.id)));
  const X = {
    export: () => exportXlsx(`nhan-vien-${today()}.xlsx`, rows.map(empRow)),
    import: importEmployees,
    add: () => empDrawer(null),
  };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
  if (sub && st._open !== sub) { st._open = sub; const e = empById(decodeURIComponent(sub)); if (e) empDrawer(e); }
}
const EMP_COLS = [['code', 'Mã NV'], ['name', 'Họ tên'], ['dept', 'Phòng ban'], ['title', 'Chức vụ'], ['phone', 'Điện thoại'], ['email', 'Email'], ['isKeeper', 'Quản lý kho (x)'], ['active', 'Đang làm (x)']];
const empRow = e => Object.fromEntries(EMP_COLS.map(([k, l]) => [l, k === 'isKeeper' ? (e.isKeeper ? 'x' : '') : k === 'active' ? (e.active !== false ? 'x' : '') : e[k] || '']).concat([['Số tài sản đang giữ', heldBy(e.id).length]]));
function empDrawer(e) {
  const isNew = !e;
  const d = e || { active: true };
  const held = e ? heldBy(e.id) : [];
  const edit = can('employee.edit');
  openDrawer({
    title: isNew ? 'Thêm nhân viên' : d.name, sub: isNew ? '' : `${h(d.code || d.id)} · ${h(d.dept || '')}`,
    submit: 'Lưu', onSubmit: edit ? async root => {
      const o = { code: val(root, 'code'), name: val(root, 'name'), dept: val(root, 'dept'), title: val(root, 'title'), phone: val(root, 'phone'), email: val(root, 'email'), isKeeper: val(root, 'isKeeper'), active: val(root, 'active') };
      if (!o.code || !o.name) throw new Error('Nhập mã nhân viên và họ tên.');
      if (o.code.includes('/')) throw new Error('Mã nhân viên không được chứa dấu /');
      if (isNew && empById(docId(o.code))) throw new Error('Mã nhân viên đã tồn tại.');
      const id = isNew ? docId(o.code) : e.id;
      const ops = [{ op: isNew ? 'set' : 'merge', path: 'employees/' + id, data: { ...o, updatedAt: nowIso() } }, logOp(isNew ? 'Thêm nhân viên' : 'Sửa nhân viên', o.name)];
      // keep holder names on assets in sync
      if (!isNew && o.name !== e.name) state.assets.filter(a => a.holderId === id).forEach(a => ops.push({ op: 'merge', path: 'assets/' + docId(a.code), data: { holderName: o.name } }));
      await B().commit(ops);
      toast('Đã lưu');
    } : null,
    html: `${field('Họ tên', inp('name', d.name, 'text', edit ? '' : 'readonly'), { req: true })}
      <div class="row2">${field('Mã nhân viên', inp('code', d.code || d.id, 'text', isNew ? '' : 'readonly'), { req: true })}${field('Phòng ban', combo('dept', state.lists.depts, d.dept))}</div>
      <div class="row2">${field('Chức vụ', inp('title', d.title))}${field('Điện thoại', inp('phone', d.phone))}</div>
      ${field('Email', inp('email', d.email, 'email'))}
      <label class="check"><input type="checkbox" name="isKeeper" ${d.isKeeper ? 'checked' : ''}><span>Quản lý kho <span class="muted small">(mặc định là người giao / nhận lại trên phiếu)</span></span></label>
      <label class="check"><input type="checkbox" name="active" ${d.active !== false ? 'checked' : ''}><span>Đang làm việc <span class="muted small">(bỏ tích khi nghỉ việc)</span></span></label>
      ${isNew ? '' : `<div class="sect"><div class="st">Đang giữ ${held.length} tài sản</div>${held.length ? `<div style="margin-bottom:10px">${held.map(a => `<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><a href="#/a/${encodeURIComponent(a.code)}" style="flex:1"><b>${h(a.name)}</b> <span class="muted mono small">${h(a.code)}</span></a>${statusBadge(a.status)}</div>`).join('')}</div>` : '<p class="muted small">Không giữ tài sản nào.</p>'}</div>`}`,
    extraFoot: isNew ? '' : `${held.length ? `<button class="btn" type="button" data-hold>${icon('print')}In danh sách</button>` : ''}${held.length && can('move') && held.some(a => a.status === 'in_use') ? `<button class="btn" type="button" data-ret>${icon('arrowIn')}Thu hồi tất cả</button>` : ''}${can('*admin') && !held.length ? `<button class="btn danger" type="button" data-del>Xoá</button>` : ''}`,
    onMount(root, close) {
      const p = root.querySelector('[data-hold]'); if (p) p.onclick = () => printHolding(e, held);
      const r = root.querySelector('[data-ret]'); if (r) r.onclick = () => { close(); moveForm('return', held.filter(a => a.status === 'in_use').map(a => a.code)); };
      const dl = root.querySelector('[data-del]'); if (dl) dl.onclick = async () => { if (await confirmBox('Xoá nhân viên?', `Xoá <b>${h(e.name)}</b>. Phiếu cũ vẫn giữ tên người này.`, 'Xoá', true)) { try { await B().commit([{ op: 'delete', path: 'employees/' + e.id }, logOp('Xoá nhân viên', e.name)]); toast('Đã xoá'); close(); } catch (er) { toast(errMsg(er), true); } } };
    },
  });
}
function importEmployees() {
  openDrawer({
    title: 'Nhập nhân viên từ Excel', sub: 'Vd file danh sách email: cột “Mã nhân viên”, “Họ và tên”',
    html: `<div class="notice">App tự tìm dòng tiêu đề. Lấy <b>Mã nhân viên</b> và <b>Họ và tên</b>; mã đã có thì cập nhật họ tên. Có thể lấy thêm Mã phòng ban, Email nếu file có.</div>
      <label class="check"><input type="checkbox" data-more><span>Lấy thêm <b>Mã phòng ban</b> và <b>Email</b></span></label>
      <div style="display:flex;gap:8px"><button class="btn pri" type="button" data-pick>${icon('up')}Chọn file Excel…</button><button class="btn" type="button" data-tpl>${icon('down')}Tải file mẫu</button></div><div data-out style="margin-top:12px"></div>`,
    onMount(root, close) {
      root.querySelector('[data-tpl]').onclick = () => exportXlsx('mau-nhap-nhan-vien.xlsx', [{ 'Mã nhân viên': 'H20101', 'Họ và tên': 'Nguyễn Văn A', 'Mã Phòng ban': 'H_GA', 'Email công ty': '' }]);
      root.querySelector('[data-pick]').onclick = async () => {
        const f = await pickFile(); if (!f) return;
        const out = root.querySelector('[data-out]');
        try {
          const aoa = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => { try { const wb = XLSX.read(fr.result, { type: 'array' }); const sh = wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' })); res(sh); } catch (e) { rej(e); } }; fr.onerror = rej; fr.readAsArrayBuffer(f); });
          const k = c => norm(String(c ?? '')).replace(/\s+/g, ' ').trim();
          let rows = [];
          for (const sheet of aoa) {
            const hi = sheet.findIndex(r => r && r.some(c => /^(ma nhan vien|ma nv|staff code|employee code)$/.test(k(c))) && r.some(c => /^(ho va ten|ho ten|full name|name)$/.test(k(c))));
            if (hi < 0) continue;
            const hd = sheet[hi].map(k);
            const ix = (...n) => hd.findIndex(x => n.includes(x));
            const iC = ix('ma nhan vien', 'ma nv', 'staff code', 'employee code'), iN = ix('ho va ten', 'ho ten', 'full name', 'name'), iD = ix('ma phong ban', 'phong ban', 'dept', 'dept. code'), iE = ix('email cong ty', 'email');
            const more = root.querySelector('[data-more]').checked;
            for (const r of sheet.slice(hi + 1)) {
              const code = String(r[iC] ?? '').trim(), name = String(r[iN] ?? '').replace(/\s+/g, ' ').trim();
              if (!code || !name || code.includes('/')) continue;
              const o = { code, name };
              if (more && iD >= 0 && r[iD]) o.dept = String(r[iD]).trim();
              if (more && iE >= 0 && r[iE]) o.email = String(r[iE]).trim();
              rows.push(o);
            }
            break;
          }
          const seen = new Set(); rows = rows.filter(r => !seen.has(r.code) && seen.add(r.code));
          if (!rows.length) { out.innerHTML = '<div class="notice warn">Không thấy cột “Mã nhân viên” và “Họ và tên”.</div>'; return; }
          const upd = rows.filter(r => empById(docId(r.code))).length;
          out.innerHTML = `<div class="notice"><b>${rows.length}</b> nhân viên (${rows.length - upd} mới, ${upd} đã có sẽ cập nhật). Vd: ${rows.slice(0, 3).map(r => h(r.code + ' – ' + r.name)).join(', ')}</div><button class="btn pri" type="button" data-go>Nhập ${rows.length} nhân viên</button>`;
          out.querySelector('[data-go]').onclick = async e => {
            const b = e.currentTarget; b.disabled = true;
            try {
              await B().commit(rows.map(r => ({ op: 'merge', path: 'employees/' + docId(r.code), data: { ...r, ...(empById(docId(r.code)) ? {} : { active: true, isKeeper: false }), updatedAt: nowIso() } })).concat([logOp('Nhập Excel nhân viên', rows.length + ' người')]));
              // link assets whose User (text) matches exactly one employee name (accents ignored)
              const byName = {};
              rows.forEach(r => { const k = norm(r.name).replace(/\s+/g, ' ').trim(); (byName[k] = byName[k] || []).push(r); });
              const link = state.assets.filter(a => a.holderName && !a.holderId).map(a => [a, byName[norm(a.holderName).replace(/\s+/g, ' ').trim()]]).filter(([, m]) => m && m.length === 1);
              if (link.length) await B().commit(link.map(([a, m]) => ({ op: 'merge', path: 'assets/' + docId(a.code), data: { holderId: docId(m[0].code), ...(m[0].dept && !a.dept ? { dept: m[0].dept } : {}) } })));
              toast(`Đã nhập ${rows.length} nhân viên${link.length ? `, nối ${link.length} tài sản với người dùng` : ''}`); close();
            } catch (er) { toast(errMsg(er), true); b.disabled = false; }
          };
        } catch (e) { out.innerHTML = `<div class="notice warn">Không đọc được file: ${h(errMsg(e))}</div>`; }
      };
    },
  });
}

/* ================= REPORTS ================= */
export function pageReports(el) {
  const st = U('rep', { by: 'siteManager' });
  const rr = () => keepFocus(() => pageReports(el));
  const A = activeAssets();
  const dims = { siteManager: 'Theo Site Manager', location: 'Theo vị trí / dự án', dept: 'Theo phòng ban', category: 'Theo nhóm tài sản', group: 'Theo Type of FA', depr: 'Theo khấu hao', holderName: 'Theo người giữ' };
  if (!dims[st.by]) st.by = 'siteManager';
  const keyOf = a => st.by === 'depr' ? depr(a).l : st.by === 'group' ? (GROUP_LABEL[a.group] || a.group) : a[st.by];
  const SS = ['in_use', 'in_stock', 'on_loan', 'broken', 'lost'];
  const groups = {};
  for (const a of A) { const k = keyOf(a) || ({ dept: 'Chưa có phòng ban', holderName: 'Chưa giao người dùng', siteManager: 'Chưa có Site Manager', location: 'Chưa có vị trí' }[st.by] || '(trống)'); (groups[k] = groups[k] || []).push(a); }
  const rows = Object.entries(groups).sort((x, y) => y[1].length - x[1].length);
  const max = Math.max(1, ...rows.map(r => r[1].length));
  const cnt = (list, s) => list.filter(a => a.status === s).length;
  el.innerHTML = pageHead('Báo cáo', 'Báo cáo', `Số lượng tài sản đến ngày ${fmtDate(today())}, không tính tài sản đã thanh lý`, `<button class="btn" data-x="export">${icon('down')}Xuất Excel</button>`) +
    tabsHtml(Object.entries(dims).map(([k, l]) => ({ k, l })), st.by) +
    `<div class="stats"><div class="stat"><div class="lb">Số tài sản</div><div class="v">${A.length}</div></div>${GROUPS.map(g => `<div class="stat"><div class="lb">${h(GROUP_LABEL[g])}</div><div class="v">${A.filter(a => a.group === g).length}</div></div>`).join('')}<div class="stat"><div class="lb">Cần xử lý</div><div class="v">${cnt(A, 'broken') + cnt(A, 'lost')}</div></div></div>
    <div class="card"><div class="hd"><div><h3>${dims[st.by]}</h3><div class="sub">Độ dài thanh theo số tài sản, màu theo tình trạng</div></div></div><div class="bd bars">
    ${rows.length ? rows.slice(0, 40).map(([k, list]) => `<div class="r"><span title="${h(k)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(k)}</span><div class="b" style="width:${list.length / max * 100}%">${SS.map(s => { const n = cnt(list, s); return n ? `<span style="width:${n / list.length * 100}%;background:${STATUS_COLOR[s]}" title="${STATUS[s]}: ${n}"></span>` : ''; }).join('')}</div><b class="right">${list.length}</b></div>`).join('') : '<div class="empty">Chưa có dữ liệu</div>'}
    <div class="legend">${SS.map(s => `<span><i style="background:${STATUS_COLOR[s]}"></i>${STATUS[s]}</span>`).join('')}</div></div></div>
    <div class="card" style="margin-top:14px"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${dims[st.by].replace('Theo ', '')}</th><th class="right">Tổng</th>${SS.map(s => `<th class="right">${STATUS[s]}</th>`).join('')}</tr></thead><tbody>${rows.map(([k, list]) => `<tr><td class="t1">${h(k)}</td><td class="right"><b>${list.length}</b></td>${SS.map(s => `<td class="right">${cnt(list, s) || ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st.by = b.dataset.tab; rr(); });
  el.querySelector('[data-x]').onclick = () => exportXlsx(`bao-cao-${st.by}-${today()}.xlsx`, rows.map(([k, list]) => Object.assign({ [dims[st.by].replace('Theo ', '')]: k, 'Tổng': list.length }, Object.fromEntries(SS.map(s => [STATUS[s], cnt(list, s)])))));
}

/* ================= LABELS ================= */
export function pageLabels(el) {
  const st = U('labels', { q: '', sel: new Set() });
  const rr = () => keepFocus(() => pageLabels(el));
  const A = activeAssets();
  const rows = sortBy(A.filter(a => (!st.cat || a.category === st.cat) && (!st.dept || a.dept === st.dept) && (!st.loc || a.location === st.loc) && match(st.q, a.code, a.name)), a => a.code);
  const L = state.settings.label;
  el.innerHTML = pageHead('Báo cáo', 'Tem QR', `Dán tem lên tài sản; quét bằng camera điện thoại để mở đúng trang tài sản. Khổ A4: ${L.cols} cột × ${L.rows} hàng, tem ${L.w}×${L.h} mm.`,
    `<button class="btn" data-x="all">Chọn tất cả đang lọc</button>${st.sel.size ? `<button class="btn" data-x="none">Bỏ chọn</button>` : ''}<button class="btn pri" data-x="print" ${st.sel.size ? '' : 'disabled'}>${icon('print')}In ${st.sel.size || ''} tem đã chọn</button>`) +
    `<div class="card" style="margin-bottom:14px"><div class="toolbar" style="border:0"><input type="search" data-q data-keep="labels-q" placeholder="Tìm mã, tên" value="${h(st.q)}">
      ${['cat:Tất cả loại:category', 'dept:Tất cả phòng ban:dept', 'loc:Tất cả vị trí:location'].map(x => { const [k, l, f] = x.split(':'); return `<select data-f="${k}" style="width:auto"><option value="">${l}</option>${uniq(A.map(a => a[f])).map(o => `<option ${o === st[k] ? 'selected' : ''}>${h(o)}</option>`).join('')}</select>`; }).join('')}<span class="count">${rows.length} tài sản</span></div></div>
    <div class="label-grid">${rows.slice(0, 240).map(a => `<label class="label-card ${st.sel.has(a.code) ? 'sel' : ''}"><input type="checkbox" data-sel="${h(a.code)}" ${st.sel.has(a.code) ? 'checked' : ''}><img src="${qrDataUrl(assetUrl(a.code), 2)}" alt=""><div style="min-width:0"><div class="c mono">${h(a.code)}</div><div class="n">${h(a.name)}</div><div class="small muted">${h(state.settings.company)}</div></div></label>`).join('')}</div>
    ${rows.length > 240 ? `<div class="muted small" style="margin-top:10px">Hiện 240 tem đầu; “Chọn tất cả đang lọc” vẫn chọn đủ ${rows.length}.</div>` : ''}${!A.length ? '<div class="card"><div class="empty">Chưa có tài sản</div></div>' : ''}`;
  el.querySelector('[data-q]').oninput = e => { st.q = e.target.value; rr(); };
  el.querySelectorAll('[data-f]').forEach(s => s.onchange = () => { st[s.dataset.f] = s.value; rr(); });
  el.querySelectorAll('[data-sel]').forEach(c => c.onchange = () => { c.checked ? st.sel.add(c.dataset.sel) : st.sel.delete(c.dataset.sel); rr(); });
  const X = { all: () => { rows.forEach(a => st.sel.add(a.code)); rr(); }, none: () => { st.sel.clear(); rr(); }, print: () => labelDialog(state.assets.filter(a => st.sel.has(a.code))) };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}

/* ================= LISTS ================= */
export function pageLists(el) {
  const st = U('lists', { draft: null });
  if (!st.draft) st.draft = structuredClone(state.lists);
  const D = st.draft;
  const rr = () => keepFocus(() => pageLists(el));
  const card = (k, title, sub) => `<div class="card"><div class="hd"><div><h3>${title} <span class="muted">(${D[k].length})</span></h3><div class="sub">${sub}</div></div></div><div class="bd"><div class="chips">${D[k].map((x, i) => `<span class="chip">${h(x)}<button type="button" data-rm="${k}:${i}" title="Bỏ">×</button></span>`).join('')}</div><div style="display:flex;gap:6px"><input type="text" data-add-in="${k}" placeholder="Thêm mục mới"><button class="btn" data-add="${k}">${icon('plus')}Thêm</button></div></div></div>`;
  const dirty = JSON.stringify(D) !== JSON.stringify(state.lists);
  el.innerHTML = pageHead('Hệ thống', 'Danh mục', 'Các danh sách chọn trong app. Bỏ một mục không đổi dữ liệu đã nhập.', `${dirty ? '<button class="btn" data-reset>Huỷ thay đổi</button>' : ''}<button class="btn pri" data-save ${dirty ? '' : 'disabled'}>${icon('check')}Lưu danh mục</button>`) +
    `<div class="grid g2"><div class="card"><div class="hd"><div><h3>Loại tài sản <span class="muted">(${D.categories.length})</span></h3><div class="sub">Tiền tố dùng để gợi ý mã: tiền tố + mã site (${h(state.settings.siteCode)}) + 5 số, vd ${h((D.categories[0] || {}).prefix || 'PC')}${h(state.settings.siteCode)}00001</div></div></div><div class="bd">
      <table class="tbl"><thead><tr><th>Loại</th><th style="width:110px">Tiền tố mã</th><th style="width:40px"></th></tr></thead><tbody>${D.categories.map((c, i) => `<tr><td><input type="text" data-cn="${i}" value="${h(c.name)}"></td><td><input type="text" data-cp="${i}" value="${h(c.prefix)}" maxlength="6" style="text-transform:uppercase"></td><td><button class="icon-btn" data-crm="${i}">${icon('x')}</button></td></tr>`).join('')}</tbody></table>
      <div style="display:flex;gap:6px;margin-top:8px"><input type="text" data-newcat placeholder="Tên loại mới"><input type="text" data-newpre placeholder="Tiền tố" style="width:100px;text-transform:uppercase"><button class="btn" data-addcat>${icon('plus')}Thêm</button></div></div></div>
      ${card('depts', 'Phòng ban', 'Phòng ban nhận tài sản, phòng ban của nhân viên')}${card('locations', 'Vị trí', 'Văn phòng, kho, công trường')}${card('suppliers', 'Nhà cung cấp', 'Gợi ý khi thêm tài sản')}${card('units', 'Đơn vị tính', '')}${card('disposalMethods', 'Hình thức thanh lý', '')}</div>`;
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const [k, i] = b.dataset.rm.split(':'); D[k].splice(+i, 1); rr(); });
  el.querySelectorAll('[data-add]').forEach(b => {
    const k = b.dataset.add, i = el.querySelector(`[data-add-in="${k}"]`);
    const add = () => { const v = i.value.trim(); if (v && !D[k].includes(v)) D[k].push(v); rr(); el.querySelector(`[data-add-in="${k}"]`).focus(); };
    b.onclick = add; i.onkeydown = e => { if (e.key === 'Enter') add(); };
  });
  el.querySelectorAll('[data-cn]').forEach(i => i.onchange = () => { D.categories[+i.dataset.cn].name = i.value.trim(); rr(); });
  el.querySelectorAll('[data-cp]').forEach(i => i.onchange = () => { D.categories[+i.dataset.cp].prefix = i.value.trim().toUpperCase(); rr(); });
  el.querySelectorAll('[data-crm]').forEach(b => b.onclick = () => { D.categories.splice(+b.dataset.crm, 1); rr(); });
  el.querySelector('[data-addcat]').onclick = () => { const n = el.querySelector('[data-newcat]').value.trim(), p = el.querySelector('[data-newpre]').value.trim().toUpperCase(); if (n) { D.categories.push({ name: n, prefix: p || 'EQ' }); rr(); } };
  const r = el.querySelector('[data-reset]'); if (r) r.onclick = () => { st.draft = null; rr(); };
  el.querySelector('[data-save]').onclick = async () => {
    D.categories = D.categories.filter(c => c.name);
    try { await B().commit([{ op: 'set', path: 'config/lists', data: D }, logOp('Sửa danh mục', '')]); st.draft = null; toast('Đã lưu danh mục'); } catch (e) { toast(errMsg(e), true); }
  };
}

/* ================= TEMPLATES ================= */
export function pageTemplates(el) {
  const st = U('tpl', { kind: 'issue' });
  const rr = () => keepFocus(() => pageTemplates(el));
  const t = tpl(st.kind);
  const excel = EXCEL_FORMS[st.kind];
  const keys = excel ? [] : Object.keys(DEFAULT_TEMPLATES[st.kind]).filter(k => TEMPLATE_LABELS[k]);
  const vars = { audit: '{ngayChu} {congTy} {soDot} {kyBaoCao} {nguoiKiem} {tomTat}', holding: '{ngayChu} {congTy} {soLuong} {nhanVien} {boPhan}' };
  const notes = {
    issue: 'In 1 thẻ cho mỗi thiết bị khi Cấp phát; ô “PC (Laptop, Desktop)” / “Other Equipment” tự chọn theo nhóm tài sản.',
    transfer: 'Dùng cho Luân chuyển (khối BORROW/ TRANSFER, chọn Rotation) và Thu hồi (khối RETURN TO GA/EC, chọn Borrow/Return). In 1 memo cho mỗi thiết bị.',
    dispose: 'A4 ngang, 19 dòng như file gốc (nhiều hơn thì tự thêm dòng); cột Original cost để trống vì app không ghi tiền.',
  };
  el.innerHTML = pageHead('Hệ thống', 'Mẫu biên bản', 'Cấp phát, luân chuyển, thanh lý in theo đúng file Excel ISO; dữ liệu phiếu tự điền vào ô.', `${excel ? '' : `<button class="btn" data-x="reset">${icon('refresh')}Khôi phục mặc định</button>`}<button class="btn${excel ? ' pri' : ''}" data-x="preview">${icon('print')}Xem thử</button>${excel ? '' : `<button class="btn pri" data-x="save">${icon('check')}Lưu mẫu</button>`}`) +
    tabsHtml(Object.entries(TEMPLATE_KINDS).map(([k, l]) => ({ k, l })), st.kind) +
    (excel ? `<div class="notice"><b>${h(excel)}</b> — dựng nguyên từ file Excel ISO (độ rộng cột, chiều cao hàng, ô gộp, viền, màu, cỡ chữ, logo header, footer). ${notes[st.kind] || ''}<br>Muốn đổi mẫu: gửi file Excel mới để cập nhật lại.</div>` : '') +
    `${!excel && notes[st.kind] ? `<div class="notice">${notes[st.kind]}</div>` : ''}<div class="card${excel ? ' hidden' : ''}"><form class="bd" data-form>
      ${keys.map(k => field(TEMPLATE_LABELS[k], TEMPLATE_MULTI.includes(k) && k !== 'signs' ? `<textarea name="${k}" rows="${k === 'noted' || k === 'terms' ? 5 : 3}">${h(t[k])}</textarea>` : inp(k, t[k]))).join('')}
      ${vars[st.kind] ? `<div class="small muted">Biến dùng được: <span class="mono">${vars[st.kind]}</span></div>` : ''}</form></div>`;
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st.kind = b.dataset.tab; rr(); });
  const read = () => { const f = el.querySelector('[data-form]'); const o = {}; keys.forEach(k => { const x = f.querySelector(`[name=${k}]`); if (x) o[k] = x.value; }); return o; };
  const X = {
    save: async () => { if (!can('lists.edit')) return toast('Không có quyền', true); const all = { ...(state.templates || {}), [st.kind]: read() }; try { await B().commit([{ op: 'set', path: 'config/templates', data: all }, logOp('Sửa mẫu biên bản', TEMPLATE_KINDS[st.kind])]); toast('Đã lưu mẫu'); } catch (e) { toast(errMsg(e), true); } },
    reset: async () => { if (!await confirmBox('Khôi phục mẫu mặc định?', `Mẫu <b>${h(TEMPLATE_KINDS[st.kind])}</b> về như file ISO ban đầu.`)) return; const all = { ...(state.templates || {}) }; delete all[st.kind]; try { await B().commit([{ op: 'set', path: 'config/templates', data: all }]); toast('Đã khôi phục'); } catch (e) { toast(errMsg(e), true); } },
    preview: () => {
      const saved = state.templates; state.templates = { ...(saved || {}), [st.kind]: read() };
      const item = { code: 'PCHCM01108', name: 'Lenovo ThinkPad Laptop', serial: 'PF4ABC12', brand: 'Lenovo', model: 'T14s G4', category: 'Laptop', qty: '1', dateUse: '2026-10-05', dateEnd: '2029-10-05', prevHolder: 'Nguyen Van A', prevLocation: 'HCM Office' };
      import('./print.js').then(P => {
        if (st.kind === 'issue') P.printMove({ no: 'BBCP-2026-001', kind: 'issue', date: today(), toName: 'Nguyen Nhat Nam', toDept: 'S-ED', fromName: '', items: [item], card: { deliveryFor: 'New staff', pcName: 'TVE-HCM-L108', config: 'i7 / 16GB / 512GB SSD', warranty: '36', software: { Windows: 'Windows 11 Pro', 'MS Office': 'Microsoft 365' } } });
        else if (st.kind === 'transfer') P.printMove({ no: 'BBLC-2026-001', kind: 'transfer', date: today(), items: [{ ...item, old: { location: 'HCM Office', holderName: 'Nguyen Van A', siteManager: 'Tong Thi Thu Minh', job: '' }, new: { location: 'Murata', holderName: 'Tran Dang Quang', siteManager: 'Huynh Quang Nghia', job: '0207097' } }], memo: { purpose: 'Điều chuyển sang dự án Murata', secretary: 'Le Thi B' } });
        else if (st.kind === 'dispose') P.printDisposal({ no: 'TL-2026-0001', dept: 'S-AD', date: today(), method: 'Huỷ bỏ', reason: 'Hỏng bo mạch', decisionNo: 'QĐ-2026-001', items: [{ ...item, prevStatus: 'broken', brokenAt: today(), holderName: 'Nguyen Van A', location: 'HCM Office' }] });
        else if (st.kind === 'audit') P.printAudit({ no: 'KK-20261231', date: today(), auditorName: 'Nguyen Van A', period: 'Cả năm 2026', items: { PCHCM01108: { name: item.name, location: 'HCM Office', holderName: 'Tran Thi B', result: 'present', note: '' } } });
        else P.printHolding({ name: 'Tran Thi B', dept: 'S-ED' }, [{ ...item, location: 'HCM Office', status: 'in_use' }]);
        state.templates = saved;
      });
    },
  };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}

/* ================= USERS ================= */
const PERM_ROWS = [
  ['Xem danh sách, hồ sơ tài sản, quét tem', 1, 1, 1, 1],
  ['Thêm, sửa tài sản, báo hỏng / thất lạc, nhập Excel', 1, 1, 0, 0],
  ['Xoá tài sản nhập nhầm, xoá nhân viên', 1, 0, 0, 0],
  ['Nhập đề nghị luân chuyển (Changing)', 1, 1, 1, 0],
  ['Chốt / huỷ luân chuyển (cập nhật danh sách)', 1, 1, 0, 0],
  ['Cấp phát, thu hồi, cho mượn, nhận trả', 1, 1, 0, 0],
  ['Thanh lý', 1, 1, 0, 0],
  ['Ghi kết quả kiểm kê', 1, 1, 1, 1],
  ['Tạo đợt, áp dụng kết quả vào sổ, xoá đợt kiểm kê', 1, 1, 0, 0],
  ['Thêm, sửa nhân viên', 1, 1, 0, 0],
  ['Báo cáo, tem QR, xuất Excel', 1, 1, 0, 0],
  ['Sửa danh mục, mẫu biên bản', 1, 1, 0, 0],
  ['Cài đặt, tài khoản, nhật ký thao tác', 1, 0, 0, 0],
];
export function pageUsers(el) {
  const st = U('users', { tab: 'acc' });
  const rr = () => keepFocus(() => pageUsers(el));
  const Us = sortBy(state.users, u => u.name);
  el.innerHTML = pageHead('Hệ thống', 'Phân quyền', 'Ai quét tem QR hay mở link web app cũng phải đăng nhập. Mỗi tài khoản một vai trò.', `<button class="btn pri" data-add>${icon('plus')}Thêm tài khoản</button>`) +
    tabsHtml([{ k: 'acc', l: 'Tài khoản', n: Us.length }, { k: 'roles', l: 'Vai trò', n: 4 }], st.tab) +
    (st.tab === 'acc' ? `<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tài khoản</th><th>Vai trò</th><th class="hide-m">Nhân viên</th><th class="hide-m">Đăng nhập gần nhất</th><th>Trạng thái</th><th></th></tr></thead><tbody>${Us.map(u => `<tr><td><div style="display:flex;gap:9px;align-items:center"><span class="avatar">${initials(u.name)}</span><div><div class="t1">${h(u.name)}${u.id === state.user.uid ? ' <span class="muted">(bạn)</span>' : ''}</div><div class="t2">${h(u.email)}</div></div></div></td><td><span class="badge b-${u.role === 'admin' ? 'on_loan' : u.role === 'manager' ? 'in_use' : u.role === 'secretary' ? 'lost' : 'in_stock'}">${h(ROLES[u.role] || u.role)}</span></td><td class="hide-m">${empLink(u.employeeId, (empById(u.employeeId) || {}).name || '')}</td><td class="hide-m">${fmtDateTime(u.lastLogin)}</td><td>${u.active !== false ? '<span class="badge b-in_use">Đang dùng</span>' : '<span class="badge b-closed">Đã khoá</span>'}</td><td><button class="btn sm" data-edit="${h(u.id)}">${icon('edit')}Sửa</button></td></tr>`).join('')}</tbody></table></div></div>
      <div class="notice" style="margin-top:14px"><b>Quên mật khẩu:</b> người dùng bấm “Quên mật khẩu?” ở trang đăng nhập, hoặc Quản trị bấm Sửa → “Gửi email đặt lại mật khẩu”. Firebase gửi link đặt lại tới email tài khoản.</div>`
      : `<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Quyền</th><th>Quản trị</th><th>Phụ trách tài sản</th><th>Thư ký</th><th>Kiểm kê</th></tr></thead><tbody>${PERM_ROWS.map(r => `<tr><td>${h(r[0])}</td>${r.slice(1).map(x => `<td>${x ? '<b style="color:var(--good)">✓</b>' : '<span class="muted">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`);
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; rr(); });
  el.querySelector('[data-add]').onclick = () => userDrawer(null);
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => userDrawer(state.users.find(u => u.id === b.dataset.edit)));
}
function userDrawer(u) {
  const isNew = !u;
  const d = u || { role: 'manager', active: true };
  const self = u && u.id === state.user.uid;
  openDrawer({
    title: isNew ? 'Thêm tài khoản' : 'Sửa tài khoản', sub: isNew ? 'Tạo tài khoản đăng nhập bằng email + mật khẩu' : h(d.email), submit: isNew ? 'Tạo tài khoản' : 'Lưu',
    html: `${field('Họ tên hiển thị', inp('name', d.name), { req: true })}${isNew ? `${field('Email đăng nhập', inp('email', '', 'email'), { req: true })}${field('Mật khẩu ban đầu', inp('pw', '', 'text', 'autocomplete="new-password"'), { req: true, hint: 'Ít nhất 6 ký tự. Báo cho người dùng và nhắc họ đổi qua “Quên mật khẩu?”.' })}` : ''}
      ${field('Vai trò', sel('role', Object.entries(ROLES).map(([value, label]) => ({ value, label })), d.role, { attrs: self ? 'disabled' : '' }), { hint: self ? 'Không tự đổi vai trò của chính mình' : '' })}
      ${field('Gắn với nhân viên', empSel('employeeId', d.employeeId || '', 'Không gắn'), { hint: 'Dùng làm người kiểm / người giao mặc định trên phiếu' })}
      ${isNew || self ? '' : `<label class="check"><input type="checkbox" name="active" ${d.active !== false ? 'checked' : ''}><span>Cho phép đăng nhập <span class="muted small">(bỏ tích để khoá tài khoản)</span></span></label>`}`,
    extraFoot: isNew ? '' : `<button class="btn" type="button" data-reset>Gửi email đặt lại mật khẩu</button>`,
    onMount(root) { const r = root.querySelector('[data-reset]'); if (r) r.onclick = async () => { try { await B().resetPassword(d.email); toast('Đã gửi email đặt lại mật khẩu tới ' + d.email); } catch (e) { toast(errMsg(e), true); } }; },
    async onSubmit(root) {
      const name = val(root, 'name'); if (!name) throw new Error('Nhập họ tên.');
      const data = { name, role: self ? d.role : val(root, 'role'), employeeId: val(root, 'employeeId') };
      if (isNew) {
        const email = val(root, 'email'), pw = val(root, 'pw');
        if (!email || pw.length < 6) throw new Error('Nhập email và mật khẩu ít nhất 6 ký tự.');
        const uid = await B().createAuthUser(email, pw);
        await B().commit([{ op: 'set', path: 'users/' + uid, data: { ...data, email, active: true, createdAt: nowIso() } }, logOp('Tạo tài khoản', email, ROLES[data.role])]);
        toast('Đã tạo tài khoản ' + email);
      } else {
        if (!self) data.active = val(root, 'active');
        await B().commit([{ op: 'merge', path: 'users/' + u.id, data }, logOp('Sửa tài khoản', d.email, `${ROLES[data.role]}${data.active === false ? ', khoá' : ''}`)]);
        toast('Đã lưu');
      }
    },
  });
}

/* ================= LOGS ================= */
export function pageLogs(el) {
  const st = U('logs', { q: '', list: null, loading: false });
  const rr = () => keepFocus(() => pageLogs(el));
  const load = async () => { st.loading = true; try { st.list = await B().recent('logs', 'at', 500); } catch (e) { toast(errMsg(e), true); st.list = []; } st.loading = false; rr(); };
  if (!st.list && !st.loading) load();
  const rows = (st.list || []).filter(l => match(st.q, l.by, l.action, l.target, l.detail));
  el.innerHTML = pageHead('Hệ thống', 'Nhật ký thao tác', 'Mọi lần ghi dữ liệu qua web app, mới nhất ở trên (500 dòng gần nhất).', `<button class="btn" data-x="export">${icon('down')}Xuất Excel</button><button class="btn" data-x="reload">${icon('refresh')}Tải lại</button>`) +
    `<div class="card"><div class="toolbar"><input type="search" data-q data-keep="logs-q" placeholder="Tìm người, thao tác, đối tượng" value="${h(st.q)}"><span class="count">${rows.length} dòng</span></div>
    <div class="tbl-wrap">${!st.list ? '<div class="empty">Đang đọc nhật ký…</div>' : rows.length ? `<table class="tbl"><thead><tr><th>Thời điểm</th><th>Người</th><th>Thao tác</th><th>Đối tượng</th><th class="hide-m">Chi tiết</th></tr></thead><tbody>${rows.map(l => `<tr><td class="nowrap">${fmtDateTime(l.at)}</td><td>${h(l.by)}</td><td class="t1">${h(l.action)}</td><td class="mono">${h(l.target)}</td><td class="hide-m small">${h(l.detail)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Chưa có nhật ký</div>'}</div></div>`;
  el.querySelector('[data-q]').oninput = e => { st.q = e.target.value; rr(); };
  const X = { reload: () => { st.list = null; load(); rr(); }, export: () => exportXlsx(`nhat-ky-${today()}.xlsx`, rows.map(l => ({ 'Thời điểm': fmtDateTime(l.at), 'Người': l.by, 'Thao tác': l.action, 'Đối tượng': l.target, 'Chi tiết': l.detail }))) };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}

/* ================= SETTINGS ================= */
export function pageSettings(el) {
  const S = state.settings, Lb = S.label;
  const demo = B().mode === 'demo';
  el.innerHTML = pageHead('Hệ thống', 'Cài đặt', 'Thông tin công ty, mã tài sản, tem QR, biên bản', `<button class="btn pri" data-save>${icon('check')}Lưu cài đặt</button>`) +
    (demo ? `<div class="notice warn"><b>Chế độ dùng thử.</b> Dữ liệu chỉ nằm trong trình duyệt này. Dán Firebase web config vào <span class="mono">js/firebase-config.js</span> để chạy thật (xem README).<div style="margin-top:8px;display:flex;gap:8px"><button class="btn sm" data-sample>Tạo dữ liệu mẫu</button><button class="btn sm danger" data-wipe>Xoá toàn bộ dữ liệu dùng thử</button></div></div>` : '') +
    `<form data-form class="grid g2">
    <div class="card"><div class="hd"><div><h3>Thông tin công ty</h3><div class="sub">In trên tem QR và biên bản</div></div></div><div class="bd">${field('Tên công ty', inp('company', S.company), { req: true })}${field('Địa chỉ', inp('address', S.address))}${field('Nơi lập biên bản', inp('city', S.city), { hint: 'Dòng “TP. Hồ Chí Minh, ngày … tháng … năm …”' })}</div></div>
    <div class="card"><div class="hd"><div><h3>Mã tài sản & kho</h3><div class="sub">Mã gợi ý = tiền tố loại + mã site + 5 số</div></div></div><div class="bd">${field('Mã site', inp('siteCode', S.siteCode), { hint: `Vd HCM → PCHCM00001. Tiền tố theo loại sửa trong <a href="#/lists">Danh mục</a>.` })}${field('Vị trí kho mặc định', combo('warehouse', state.lists.locations, S.warehouse), { hint: 'Tài sản mới, thu hồi, nhận trả mặc định về đây' })}</div></div>
    <div class="card"><div class="hd"><div><h3>Khổ tem A4</h3><div class="sub">Khớp với loại giấy decal cắt sẵn đang dùng (đơn vị mm)</div></div></div><div class="bd">
      <div class="row3">${field('Số cột', inp('l_cols', Lb.cols, 'number', 'min="1" max="6"'))}${field('Số hàng', inp('l_rows', Lb.rows, 'number', 'min="1" max="20"'))}${field('Rộng tem', inp('l_w', Lb.w, 'number', 'step="0.5"'))}</div>
      <div class="row3">${field('Cao tem', inp('l_h', Lb.h, 'number', 'step="0.5"'))}${field('Lề trên', inp('l_top', Lb.top, 'number', 'step="0.5"'))}${field('Lề trái', inp('l_left', Lb.left, 'number', 'step="0.5"'))}</div>
      <div class="row3">${field('Khoảng cách cột', inp('l_gapX', Lb.gapX, 'number', 'step="0.5"'))}${field('Khoảng cách hàng', inp('l_gapY', Lb.gapY, 'number', 'step="0.5"'))}<div></div></div>
      <div class="small muted">Kiểm tra: ${'lề trái + cột × rộng + khoảng cách ≤ 210 mm; lề trên + hàng × cao ≤ 297 mm'}. In thử một trang lên giấy thường, đặt chồng lên tờ decal để canh.</div></div></div>
    <div class="card"><div class="hd"><div><h3>QR & biên bản</h3></div></div><div class="bd">${field('Link web app trên tem', inp('baseUrl', S.baseUrl, 'url', `placeholder="${h(location.origin + location.pathname)}"`), { hint: 'Để trống = link đang mở. Chỉ đổi khi chuyển app sang tên miền khác (tem cũ sẽ phải in lại).' })}
      ${field('Nhắc biên bản chưa có bản ký sau (ngày)', inp('signedRemindDays', S.signedRemindDays, 'number', 'min="1"'))}${field('Ghi chú dưới form đăng nhập', inp('loginNote', S.loginNote, 'text', 'placeholder="Vd: Quên mật khẩu gọi anh Tuấn, phòng HC"'))}</div></div>
    </form>
    <div class="card" style="margin-top:14px"><div class="bd small muted">Phiên bản 1.0 · Dữ liệu: ${demo ? 'trình duyệt (dùng thử)' : 'Firebase Firestore'} · ${state.assets.length} tài sản, ${state.employees.length} nhân viên</div></div>`;
  el.querySelector('[data-save]').onclick = async () => {
    const f = el.querySelector('[data-form]');
    const n = k => parseFloat(val(f, k)) || 0;
    const o = { company: val(f, 'company'), address: val(f, 'address'), city: val(f, 'city'), siteCode: val(f, 'siteCode').toUpperCase(), warehouse: val(f, 'warehouse'), baseUrl: val(f, 'baseUrl'), signedRemindDays: n('signedRemindDays') || 30, loginNote: val(f, 'loginNote'),
      label: { cols: n('l_cols') || 3, rows: n('l_rows') || 8, w: n('l_w') || 64, h: n('l_h') || 34, top: n('l_top'), left: n('l_left'), gapX: n('l_gapX'), gapY: n('l_gapY') } };
    if (!o.company) return toast('Nhập tên công ty', true);
    if (o.label.left + o.label.cols * o.label.w + (o.label.cols - 1) * o.label.gapX > 210.5 || o.label.top + o.label.rows * o.label.h + (o.label.rows - 1) * o.label.gapY > 297.5) return toast('Khổ tem vượt quá trang A4 (210 × 297 mm)', true);
    try { await B().commit([{ op: 'set', path: 'config/settings', data: o }, { op: 'merge', path: 'meta/app', data: { loginNote: o.loginNote, company: o.company } }, logOp('Sửa cài đặt', '')]); toast('Đã lưu cài đặt'); } catch (e) { toast(errMsg(e), true); }
  };
  const s = el.querySelector('[data-sample]'); if (s) s.onclick = sampleData;
  const w = el.querySelector('[data-wipe]'); if (w) w.onclick = async () => { if (await confirmBox('Xoá dữ liệu dùng thử?', 'Toàn bộ dữ liệu trong trình duyệt này bị xoá.', 'Xoá', true)) B().resetDemo(); };
}

async function sampleData() {
  if (state.assets.length && !await confirmBox('Thêm dữ liệu mẫu?', 'Dữ liệu mẫu được thêm vào cạnh dữ liệu đang có.')) return;
  const emps = [['NV001', 'Phạm Thị Thu Hằng', 'S-AD', 'Thủ kho', true], ['NV002', 'Trần Minh Khoa', 'S-ED', 'Kỹ sư thiết kế'], ['NV003', 'Lê Hoàng Nam', 'S-PD', 'Site Manager'], ['NV004', 'Nguyễn Thị Lan', 'S-PU', 'Nhân viên mua hàng'], ['NV005', 'Võ Thanh Tùng', 'HCM-EC', 'Kỹ sư điện'], ['NV006', 'Đặng Quốc Huy', 'S-QC', 'QC Engineer']];
  const ops = emps.map(([code, name, dept, title, k]) => ({ op: 'set', path: 'employees/' + code, data: { code, name, dept, title, phone: '09' + String(10000000 + Math.floor(Math.random() * 8e7)), email: '', isKeeper: !!k, active: true } }));
  const items = [['Laptop', 'Lenovo ThinkPad T14s G2', 'FA', 36], ['Laptop', 'Lenovo ThinkPad E15', 'EQ', 24], ['Desktop', 'Desktop HP Z2 Tower G5', 'FA', 36], ['Software', 'Software Autodesk AEC Collection', 'FA', 36], ['Software', 'Autodesk BIM - Renew', 'EQ', 12], ['Printer', 'Printer A1 Canon TM-5200', 'FA', 36], ['Projector', 'Projector Panasonic PT-LB353', 'EQ', 24], ['Air conditioner', 'Air conditioner Daikin FTC50NV1V', 'FA', 36], ['Equipment', 'Anemometer VT110', 'EQ', 24], ['Other equipment', 'Meeting table', 'OT', 0]];
  const sites = [['HCM Office', 'Tong Thi Thu Minh'], ['Murata', 'Huynh Quang Nghia'], ['Pocari', 'Nguyen Thanh Vinh'], ['Mega-M', 'Ngo Bao Vu']];
  const site = state.settings.siteCode || 'HCM';
  const prefix = cat => (state.lists.categories.find(c => c.name === cat) || {}).prefix || 'EQ';
  const counters = {};
  const plan = ['in_use', 'in_use', 'in_use', 'in_stock', 'in_use', 'in_stock', 'in_use', 'in_use', 'broken', 'in_stock', 'in_use', 'lost'];
  let i = 0;
  for (let r = 0; r < 2; r++) for (const [cat, name, group, months] of items) {
    const p = prefix(cat) + site; counters[p] = (counters[p] || 0) + 1;
    const code = p + pad(900 + counters[p], 5);
    const st = plan[i++ % plan.length];
    const emp = st === 'in_use' ? emps[1 + (i % 5)] : null;
    const [loc, sm] = sites[i % sites.length];
    const dateUse = `${2023 + (i % 4)}-0${1 + (i % 9)}-15`;
    ops.push({ op: 'set', path: 'assets/' + code, data: { no: i, code, name, category: cat, group, qty: '1', months, dateUse, dateEnd: addMonths(dateUse, months), serial: cat === 'Software' ? '' : 'SN' + (100000 + i), status: st, holderId: emp ? emp[0] : '', holderName: emp ? emp[1] : '', dept: emp ? emp[2] : '', location: st === 'in_stock' ? 'Kho HCM' : loc, siteManager: sm, createdAt: nowIso(), updatedAt: nowIso() } });
    ops.push(histOp(code, 'create', 'Nhập tài sản (dữ liệu mẫu)', ''));
  }
  try { await B().commit(ops); toast('Đã tạo dữ liệu mẫu'); } catch (e) { toast(errMsg(e), true); }
}
