// Pages: dashboard, assets, asset detail, moves (cấp phát/thu hồi/luân chuyển), loans, disposals.
import {
  state, STATUS, STATUS_COLOR, KIND, GROUPS, AUDIT_RES, can, h, fmtDate, fmtDateTime, today, daysBetween, match, sortBy, initials,
  statusBadge, empById, assetByCode, activeAssets, heldBy, icon, toast, errMsg, confirmBox, openDrawer, val, field, inp, sel, combo,
  empSel, keeperId, assetPicker, exportXlsx, readXlsx, pickFile, saveAsset, importAssets, suggestCode, doMove, doLoan, doLoanReturn,
  setStatus, doDispose, deleteAsset, assetUrl, qrDataUrl, docId, logOp, histOp, nowIso,
  keepFocus,
} from './core.js';
import { printMove, printDisposal, printLabels } from './print.js';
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
  const unsigned = state.transfers.filter(x => !x.signedUrl && daysBetween(x.date, t) > remind).length + state.disposals.filter(x => !x.signedUrl && daysBetween(x.date, t) > remind).length;
  const todo = [
    { n: overdue.length, t: 'Mượn quá hạn chưa trả', s: 'Nhắc người mượn trả lại', href: '#/loans/late', ic: 'clock', c: 'var(--bad)', bg: 'var(--bad-soft)' },
    { n: by('broken'), t: 'Hỏng, chờ thanh lý', s: 'Lập phiếu thanh lý', href: '#/assets/broken', ic: 'alert', c: 'var(--bad)', bg: 'var(--bad-soft)' },
    { n: by('lost'), t: 'Thất lạc', s: 'Tìm lại hoặc thanh lý', href: '#/assets/lost', ic: 'search', c: 'var(--warn)', bg: 'var(--warn-soft)' },
    { n: leftHolding.length, t: 'Nhân viên đã nghỉ còn giữ tài sản', s: 'Lập phiếu thu hồi', href: '#/employees/left', ic: 'user', c: 'var(--warn)', bg: 'var(--warn-soft)' },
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
  ['active', 'Đang quản lý', a => a.status !== 'disposed'], ['in_stock', 'Trong kho', a => a.status === 'in_stock'],
  ['in_use', 'Đang sử dụng', a => a.status === 'in_use'], ['on_loan', 'Cho mượn', a => a.status === 'on_loan'],
  ['issue', 'Cần xử lý', a => a.status === 'broken' || a.status === 'lost'], ['broken', 'Hỏng', a => a.status === 'broken'],
  ['lost', 'Thất lạc', a => a.status === 'lost'], ['disposed', 'Đã thanh lý', a => a.status === 'disposed'], ['all', 'Tất cả', () => true],
];
export function pageAssets(el, arg) {
  const st = U('assets', { tab: 'active', q: '', page: 0, sel: new Set() });
  if (arg && st._arg !== arg) { st.tab = arg; st._arg = arg; st.page = 0; }
  const rr = () => keepFocus(() => pageAssets(el));
  const tabDef = ASSET_TABS.find(t => t[0] === st.tab) || ASSET_TABS[0];
  const A = state.assets;
  let rows = A.filter(tabDef[2]).filter(a => (!st.cat || a.category === st.cat) && (!st.grp || a.group === st.grp) && (!st.dept || a.dept === st.dept) && (!st.loc || a.location === st.loc) && match(st.q, a.code, a.name, a.serial, a.holderName, a.brand, a.model, a.location, a.siteManager));
  rows = sortBy(rows, a => a.code);
  const shown = rows.slice(st.page * PAGE, (st.page + 1) * PAGE);
  for (const c of [...st.sel]) if (!assetByCode(c)) st.sel.delete(c);
  const allOn = shown.length && shown.every(a => st.sel.has(a.code));
  el.innerHTML = pageHead('Tài sản', 'Danh sách tài sản', `${activeAssets().length} tài sản đang quản lý`,
    `<button class="btn" data-x="export">${icon('down')}Xuất Excel</button>` +
    (can('asset.edit') ? `<button class="btn" data-x="import">${icon('up')}Nhập từ Excel</button><button class="btn pri" data-x="add">${icon('plus')}Thêm tài sản</button>` : '')) +
    tabsHtml(ASSET_TABS.map(t => ({ k: t[0], l: t[1], n: A.filter(t[2]).length })), st.tab) +
    `<div class="card"><div class="toolbar"><input type="search" data-q data-keep="assets-q" placeholder="Tìm mã, tên, serial, người dùng, vị trí" value="${h(st.q)}">
      ${filterSel('cat', 'Tất cả loại', uniq(A.map(a => a.category)), st.cat)}${filterSel('grp', 'Tất cả nhóm', GROUPS, st.grp)}
      ${filterSel('dept', 'Tất cả phòng ban', uniq(A.map(a => a.dept)), st.dept)}${filterSel('loc', 'Tất cả vị trí', uniq(A.map(a => a.location)), st.loc)}
      <span class="count">${rows.length} kết quả</span></div>
      ${st.sel.size ? `<div class="toolbar" style="background:#faf9ff"><b>Đã chọn ${st.sel.size}</b><button class="btn sm" data-x="labels">${icon('qr')}In tem</button>${can('move') ? `<button class="btn sm" data-x="issue">Cấp phát</button><button class="btn sm" data-x="return">Thu hồi</button>` : ''}<button class="btn sm ghost" data-x="clear">Bỏ chọn</button></div>` : ''}
      <div class="tbl-wrap">${rows.length ? `<table class="tbl"><thead><tr><th style="width:30px"><input type="checkbox" data-all ${allOn ? 'checked' : ''}></th><th>Tài sản</th><th class="hide-m">Loại</th><th class="hide-m">Nhóm</th><th>Người sử dụng</th><th class="hide-m">Vị trí</th><th>Tình trạng</th></tr></thead><tbody>
      ${shown.map(a => `<tr class="click" data-code="${h(a.code)}"><td data-stop><input type="checkbox" data-sel="${h(a.code)}" ${st.sel.has(a.code) ? 'checked' : ''}></td><td><div class="t1">${h(a.name)}</div><div class="t2 mono">${h(a.code)}${a.serial ? ' · ' + h(a.serial) : ''}</div></td><td class="hide-m">${h(a.category)}</td><td class="hide-m">${a.group ? `<span class="tag">${h(a.group)}</span>` : ''}</td><td>${a.holderName ? `<div>${h(a.holderName)}</div>` : '<span class="muted">Chưa giao</span>'}<div class="t2">${h(a.dept)}</div></td><td class="hide-m">${h(a.location)}</td><td>${statusBadge(a.status)}</td></tr>`).join('')}
      </tbody></table>` : `<div class="empty">${A.length ? 'Không có tài sản phù hợp' : 'Chưa có tài sản nào. Bấm “Thêm tài sản” hoặc “Nhập từ Excel”.'}</div>`}</div>${pager(rows.length, st)}</div>`;
  bindTabs(el, st, 'tab', rr); bindFilters(el, st, rr); bindPager(el, st, rr);
  el.querySelectorAll('tr[data-code]').forEach(r => r.onclick = e => { if (e.target.closest('[data-stop]')) return; go('a/' + encodeURIComponent(r.dataset.code)); });
  el.querySelectorAll('[data-sel]').forEach(c => c.onchange = () => { c.checked ? st.sel.add(c.dataset.sel) : st.sel.delete(c.dataset.sel); rr(); });
  const all = el.querySelector('[data-all]');
  if (all) all.onchange = () => { shown.forEach(a => all.checked ? st.sel.add(a.code) : st.sel.delete(a.code)); rr(); };
  const X = {
    export: () => exportXlsx(`tai-san-${today()}.xlsx`, rows.map(assetRow)),
    import: importAssetsFlow,
    add: () => assetForm(null),
    labels: () => labelDialog(state.assets.filter(a => st.sel.has(a.code))),
    issue: () => moveForm('issue', [...st.sel]),
    return: () => moveForm('return', [...st.sel]),
    clear: () => { st.sel.clear(); rr(); },
  };
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => X[b.dataset.x]());
}
const COLS = [['code', 'Mã tài sản'], ['name', 'Tên tài sản'], ['category', 'Loại'], ['group', 'Nhóm (TSCĐ/CCDC/Khác)'], ['brand', 'Thương hiệu'], ['model', 'Model'], ['serial', 'Số serial'], ['unit', 'Đơn vị tính'], ['supplier', 'Nhà cung cấp'], ['purchaseDate', 'Ngày mua (yyyy-mm-dd)'], ['useMonth', 'Tháng năm sử dụng (yyyy-mm)'], ['dept', 'Phòng ban'], ['location', 'Vị trí'], ['holderCode', 'Mã NV người sử dụng'], ['siteManager', 'Site Manager'], ['note', 'Ghi chú']];
function assetRow(a) {
  const o = {};
  for (const [k, l] of COLS) o[l] = k === 'holderCode' ? ((empById(a.holderId) || {}).code || '') : (a[k] || '');
  o['Người sử dụng'] = a.holderName || '';
  o['Tình trạng'] = STATUS[a.status] || a.status;
  return o;
}
async function importAssetsFlow() {
  openDrawer({
    title: 'Nhập tài sản từ Excel', sub: 'Mỗi dòng một tài sản, dòng đầu là tiêu đề cột',
    html: `<div class="notice">Tải file mẫu, điền dữ liệu rồi chọn file để nhập. Cột bắt buộc: <b>Mã tài sản</b>, <b>Tên tài sản</b>. Có <b>Mã NV người sử dụng</b> thì tài sản vào trạng thái Đang sử dụng, không có thì vào Trong kho. Mã đã tồn tại sẽ bị bỏ qua.</div>
      <button class="btn" type="button" data-tpl>${icon('down')}Tải file mẫu</button>
      <div style="margin-top:14px"><button class="btn pri" type="button" data-pick>${icon('up')}Chọn file Excel…</button></div><div data-out style="margin-top:12px"></div>`,
    onMount(root, close) {
      root.querySelector('[data-tpl]').onclick = () => exportXlsx('mau-nhap-tai-san.xlsx', [Object.fromEntries(COLS.map(([k, l]) => [l, k === 'code' ? 'PCHCM00001' : k === 'name' ? 'Laptop Dell Latitude 5540' : k === 'category' ? 'Laptop' : k === 'group' ? 'CCDC' : k === 'unit' ? 'cái' : '']))]);
      root.querySelector('[data-pick]').onclick = async () => {
        const f = await pickFile(); if (!f) return;
        const out = root.querySelector('[data-out]');
        try {
          const raw = await readXlsx(f);
          const get = (r, l) => { const k = Object.keys(r).find(x => x.trim().toLowerCase().startsWith(l.split(' (')[0].toLowerCase())); return k ? String(r[k]).trim() : ''; };
          const ok = [], skip = [];
          const seen = new Set(state.assets.map(a => a.code));
          for (const r of raw) {
            const a = {}; for (const [k, l] of COLS) a[k] = get(r, l);
            if (!a.code || !a.name) { skip.push(`${a.code || '(không mã)'}: thiếu mã hoặc tên`); continue; }
            if (seen.has(a.code)) { skip.push(`${a.code}: mã đã có`); continue; }
            seen.add(a.code);
            if (a.group && !GROUPS.includes(a.group)) a.group = /fa|tscđ|tscd/i.test(a.group) ? 'TSCĐ' : /eq|ccdc/i.test(a.group) ? 'CCDC' : 'Khác';
            const emp = a.holderCode ? state.employees.find(e => (e.code || e.id) === a.holderCode) : null;
            delete a.holderCode;
            Object.assign(a, emp ? { status: 'in_use', holderId: emp.id, holderName: emp.name, dept: a.dept || emp.dept || '' } : { status: 'in_stock', holderId: '', holderName: '' });
            if (!a.location) a.location = emp ? '' : state.settings.warehouse || '';
            ok.push(a);
          }
          out.innerHTML = `<div class="notice">${ok.length} tài sản hợp lệ, ${skip.length} dòng bỏ qua.${skip.length ? `<div class="small muted" style="margin-top:6px;max-height:120px;overflow:auto">${skip.map(h).join('<br>')}</div>` : ''}</div>${ok.length ? `<button class="btn pri" type="button" data-go>Nhập ${ok.length} tài sản</button>` : ''}`;
          const b = out.querySelector('[data-go]');
          if (b) b.onclick = async () => { b.disabled = true; try { await importAssets(ok); toast(`Đã nhập ${ok.length} tài sản`); close(); } catch (e) { toast(errMsg(e), true); b.disabled = false; } };
        } catch (e) { out.innerHTML = `<div class="notice warn">Không đọc được file: ${h(errMsg(e))}</div>`; }
      };
    },
  });
}

export function assetForm(a, { dup } = {}) {
  const isNew = !a || dup;
  const L = state.lists;
  const d = a ? { ...a } : { group: 'CCDC', unit: 'cái', location: state.settings.warehouse, purchaseDate: today() };
  if (dup) d.code = '';
  const cats = L.categories.map(c => c.name);
  openDrawer({
    title: dup ? 'Nhân bản tài sản' : isNew ? 'Thêm tài sản' : 'Sửa tài sản',
    sub: isNew ? 'Tài sản mới vào kho với tình trạng Trong kho' : h(a.code),
    submit: isNew ? 'Thêm tài sản' : 'Lưu',
    html: `<div class="sect"><div class="st">Thông tin chung</div>
      ${field('Tên tài sản', inp('name', d.name, 'text', 'placeholder="Vd: Laptop Dell Latitude 5540"'), { req: true })}
      <div class="row2">${field('Loại tài sản', sel('category', cats.includes(d.category) || !d.category ? cats : [d.category, ...cats], d.category, { empty: 'Chọn loại' }))}
      ${field('Mã tài sản', inp('code', d.code, 'text', isNew ? '' : 'readonly'), { req: true, hint: isNew ? 'Tự gợi ý theo loại + mã site, sửa được' : 'Mã đã gắn tem, không đổi được' })}</div>
      <div class="row2">${field('Thương hiệu', inp('brand', d.brand))}${field('Model', inp('model', d.model))}</div>
      <div class="row2">${field('Nhóm', sel('group', GROUPS, d.group))}${field('Đơn vị tính', combo('unit', L.units, d.unit))}</div>
      <div class="row2">${field('Số serial', inp('serial', d.serial))}${isNew ? field('Số lượng', inp('qty', 1, 'number', 'min="1" max="200"'), { hint: 'Nhiều máy giống nhau: mỗi máy một mã, một tem' }) : ''}</div></div>
      <div class="sect"><div class="st">Mua sắm</div>
      <div class="row2">${field('Ngày mua', inp('purchaseDate', d.purchaseDate, 'date'))}${field('Nhà cung cấp', combo('supplier', L.suppliers, d.supplier))}</div>
      ${field('Tháng năm sử dụng', inp('useMonth', d.useMonth, 'month'), { hint: 'Trống thì lần cấp phát đầu tự ghi' })}</div>
      <div class="sect"><div class="st">Khác</div>
      <div class="row2">${field('Vị trí', combo('location', L.locations, d.location))}${field('Site Manager', combo('siteManager', state.employees.map(e => e.name), d.siteManager))}</div>
      ${field('Link ảnh tài sản', inp('photoUrl', d.photoUrl, 'url', 'placeholder="https://… (ảnh trên Google Drive, OneDrive…)"'))}
      ${field('Ghi chú', `<textarea name="note">${h(d.note)}</textarea>`)}</div>`,
    onMount(root) {
      if (!isNew) return;
      const code = root.querySelector('[name=code]');
      let touched = !!d.code;
      code.oninput = () => { touched = true; };
      const cat = root.querySelector('[name=category]');
      const sug = () => { if (!touched) code.value = suggestCode(cat.value); };
      cat.onchange = sug; sug();
    },
    async onSubmit(root) {
      const keys = ['name', 'category', 'code', 'brand', 'model', 'group', 'unit', 'serial', 'purchaseDate', 'supplier', 'useMonth', 'location', 'siteManager', 'photoUrl', 'note'];
      const o = Object.fromEntries(keys.map(k => [k, val(root, k)]));
      if (!isNew) o.code = a.code;
      if (o.code.includes('/')) throw new Error('Mã tài sản không được chứa dấu /');
      const qty = isNew ? Math.max(1, Math.min(200, parseInt(val(root, 'qty'), 10) || 1)) : 1;
      const codes = await saveAsset(o, isNew, qty);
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
    if (a.status === 'in_use') acts.push(['return', 'arrowIn', 'Thu hồi về kho'], ['transfer', 'swap', 'Luân chuyển sang người khác']);
    if (a.status === 'on_loan' && loan) acts.push(['loanret', 'arrowIn', 'Nhận trả']);
    if (['in_stock', 'in_use'].includes(a.status)) acts.push(['broken', 'alert', 'Báo hỏng']);
    if (['in_stock', 'in_use', 'on_loan'].includes(a.status)) acts.push(['lost', 'search', 'Báo thất lạc']);
    if (a.status === 'lost') acts.push(['found', 'pin', 'Tìm thấy, nhập lại kho']);
    if (['in_stock', 'broken', 'lost'].includes(a.status)) acts.push(['dispose', 'trash', 'Thanh lý']);
  }
  if (E) acts.push(['dup', 'dup', 'Nhân bản: thêm máy giống máy này']);
  if (can('*admin')) acts.push(['del', 'trash', 'Xoá tài sản nhập nhầm']);
  const main = acts.find(x => ['issue', 'return', 'loanret', 'found', 'dispose'].includes(x[0]));
  const kv = [['Mã tài sản', a.code], ['Loại', a.category], ['Nhóm', a.group], ['Thương hiệu', a.brand], ['Model', a.model], ['Số serial', a.serial], ['Ngày mua', fmtDate(a.purchaseDate)], ['Nhà cung cấp', a.supplier], ['Tháng năm sử dụng', a.useMonth ? a.useMonth.split('-').reverse().join('/') : ''], ['Người sử dụng', a.holderName], ['Phòng ban', a.dept], ['Vị trí', a.location], ['Site Manager', a.siteManager], ['Đơn vị tính', a.unit], ['Tình trạng khi giao gần nhất', a.condition]];
  const auditBox = audit ? (() => { const it = audit.items[a.code]; return `<div class="notice"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>${icon('check')} Đợt kiểm kê ${h(audit.no)} đang mở</b><span class="muted">Kết quả: ${it.result ? AUDIT_RES[it.result] : 'chưa kiểm'}</span><span style="flex:1"></span>${can('audit.record') ? `<div class="res-btns" data-audit="${h(audit.id)}">${Object.entries(AUDIT_RES).map(([k, l]) => `<button type="button" data-res="${k}" class="${k === 'wrong' ? 'wrong' : k} ${it.result === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}<a href="#/audit/${encodeURIComponent(audit.id)}">Mở đợt</a></div></div>`; })() : '';
  el.innerHTML = `<div class="crumb"><a href="#/assets">Tài sản</a> / ${h(a.code)}</div>
    <div class="ph"><div><h1>${h(a.name)} ${statusBadge(a.status)}</h1><div class="sub">${[a.category, [a.brand, a.model].filter(Boolean).join(' '), a.serial ? 'Serial ' + a.serial : ''].filter(Boolean).map(h).join(' · ')}</div></div>
    <div class="acts">${E && a.status !== 'disposed' ? `<button class="btn" data-a="edit">${icon('edit')}Sửa</button>` : ''}${main ? `<button class="btn pri" data-a="${main[0]}">${icon(main[1])}${h(main[2])}</button>` : ''}</div></div>
    ${auditBox}
    ${a.status === 'disposed' ? `<div class="notice warn">Đã thanh lý ngày ${fmtDate(a.disposedAt)}${a.disposalNo ? ` theo phiếu <b>${h(a.disposalNo)}</b>` : ''}.</div>` : ''}
    <div class="grid g-main">
      <div>
        <div class="card"><div class="hd"><h3>Thông tin tài sản</h3></div><div class="bd"><div class="kv">${kv.map(([k, v]) => `<div><div class="k">${h(k)}</div><div class="v">${h(v || '—')}</div></div>`).join('')}${a.note ? `<div class="wide"><div class="k">Ghi chú</div><div class="v" style="font-weight:400">${h(a.note)}</div></div>` : ''}</div></div></div>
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
  const pool = kind === 'issue' ? state.assets.filter(a => a.status === 'in_stock') : state.assets.filter(a => a.status === 'in_use');
  const selected = new Set(preset.filter(c => pool.some(a => a.code === c)));
  const L = state.lists;
  const title = { issue: 'Cấp phát tài sản', return: 'Thu hồi tài sản', transfer: 'Luân chuyển tài sản' }[kind];
  const sub = { issue: 'Giao tài sản trong kho cho nhân viên hoặc phòng ban', return: 'Thu tài sản về kho, bỏ người sử dụng', transfer: 'Chuyển tài sản đang dùng sang người khác' }[kind];
  const recv = kind === 'return'
    ? `<div class="sect"><div class="st">Nhận lại</div>${field('Người nhận lại (thủ kho)', empSel('toId', keeperId()))}${field('Cất về', combo('location', L.locations, state.settings.warehouse))}
       <label class="check"><input type="checkbox" name="broken"><span>Tài sản hỏng khi thu hồi <span class="muted small">(chuyển sang Hỏng, chờ thanh lý)</span></span></label></div>`
    : `<div class="sect"><div class="st">Giao cho</div>${field('Người nhận', empSel('toId', ''))}${field('Phòng ban nhận', sel('dept', L.depts, '', { empty: 'Chọn' }), { hint: 'Tự lấy theo người nhận; để trống người nhận nếu giao cho cả phòng ban' })}
       <div class="row2">${field('Vị trí đặt', combo('location', L.locations, '', 'Nơi làm việc của người nhận'))}${field('Site Manager', combo('siteManager', state.employees.map(e => e.name), ''))}</div></div>`;
  openDrawer({
    title, sub, submit: KIND[kind],
    html: `<div class="sect"><div class="st">${kind === 'issue' ? 'Tài sản trong kho' : 'Tài sản đang sử dụng'}</div><div data-picker></div><div style="height:10px"></div></div>${recv}
      <div class="sect"><div class="st">Phiếu</div><div class="row2">${field('Ngày', inp('date', today(), 'date'), { req: true })}${field(kind === 'return' ? 'Tình trạng khi nhận' : 'Tình trạng khi giao', inp('condition', '', 'text', 'placeholder="Vd: Tốt, đủ sạc"'))}</div>
      ${field('Lý do', inp('reason', '', 'text', `placeholder="${kind === 'return' ? 'Vd: Nhân viên nghỉ việc' : kind === 'issue' ? 'Vd: Nhân viên mới' : 'Vd: Điều chuyển sang công trình mới'}"`))}
      ${kind !== 'return' ? field('Người giao', empSel('fromId', kind === 'issue' ? keeperId() : '', kind === 'transfer' ? 'Người đang giữ' : 'Chọn')) : ''}
      ${field('Người duyệt', empSel('approverId', ''))}${field('Ghi chú', '<textarea name="note"></textarea>')}</div>
      <label class="check"><input type="checkbox" name="print" checked><span>Mở biên bản để in sau khi lưu</span></label>`,
    onMount(root) {
      assetPicker(root.querySelector('[data-picker]'), sortBy(pool, a => a.code), selected);
      const to = root.querySelector('[name=toId]'), dept = root.querySelector('[name=dept]');
      if (to && dept) to.onchange = () => { const e = empById(to.value); if (e && e.dept) { if (![...dept.options].some(o => o.value === e.dept)) dept.add(new Option(e.dept, e.dept)); dept.value = e.dept; } };
    },
    async onSubmit(root) {
      const f = { codes: selected, toId: val(root, 'toId'), dept: val(root, 'dept'), location: val(root, 'location'), siteManager: val(root, 'siteManager'), date: val(root, 'date'), condition: val(root, 'condition'), reason: val(root, 'reason'), fromId: val(root, 'fromId'), approverId: val(root, 'approverId'), note: val(root, 'note'), broken: val(root, 'broken') };
      if (kind === 'transfer' && !f.toId) throw new Error('Chọn người nhận mới.');
      const rec = await doMove(kind, f);
      toast(`Đã lập ${rec.no}`);
      if (val(root, 'print')) printMove(rec);
    },
  });
}
export function showMove(r) {
  if (!r) return;
  openDrawer({
    title: `${KIND[r.kind]} · ${r.no}`, sub: `${fmtDate(r.date)} · lập bởi ${h(r.by || '')}`,
    html: `<div class="kv" style="margin-bottom:12px">${[['Người giao', r.fromName], ['Người nhận', r.toName || r.dept], ['Phòng ban', r.dept || r.toDept], ['Vị trí', r.location], ['Site Manager', r.siteManager], ['Tình trạng', r.condition], ['Lý do', r.reason], ['Người duyệt', r.approverName], ['Ghi chú', r.note]].map(([k, v]) => `<div><div class="k">${k}</div><div class="v">${h(v || '—')}</div></div>`).join('')}</div>
      <div class="card"><table class="tbl"><thead><tr><th>Tài sản</th><th>${r.kind === 'issue' ? 'Serial' : 'Người giữ trước'}</th></tr></thead><tbody>${r.items.map(i => `<tr><td><a href="#/a/${encodeURIComponent(i.code)}">${h(i.name)}</a><div class="t2 mono">${h(i.code)}</div></td><td>${h(r.kind === 'issue' ? i.serial : i.prevHolder)}</td></tr>`).join('')}</tbody></table></div>
      <div style="margin-top:12px">${signedBox(r)}</div>`,
    extraFoot: `<button class="btn" type="button" data-p>${icon('print')}In biên bản</button>`,
    onMount(root, close) { root.querySelector('[data-p]').onclick = () => printMove(r); bindSigned(root, 'transfers', r, close); },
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
  let rows = T.filter(x => st.tab === 'all' || (st.tab === 'unsigned' ? unsigned(x) : x.kind === st.tab))
    .filter(x => (!st.month || (x.date || '').startsWith(st.month)) && match(st.q, x.no, x.fromName, x.toName, x.dept, x.reason, x.location, ...x.items.map(i => i.code + ' ' + i.name)));
  rows = sortBy(rows, x => (x.date || '') + x.at).reverse();
  const shown = rows.slice(st.page * PAGE, (st.page + 1) * PAGE);
  const months = uniq(T.map(x => (x.date || '').slice(0, 7))).reverse();
  el.innerHTML = pageHead('Tài sản', 'Cấp phát & thu hồi', 'Giao tài sản cho nhân viên, thu về kho, chuyển người dùng',
    `<button class="btn" data-x="export">${icon('down')}Xuất Excel</button>` + (can('move') ? `<button class="btn" data-x="return">${icon('arrowIn')}Thu hồi</button><button class="btn" data-x="transfer">${icon('swap')}Luân chuyển</button><button class="btn pri" data-x="issue">${icon('arrowOut')}Cấp phát</button>` : '')) +
    `<div class="stats"><div class="stat"><div class="lb">Cấp phát tháng này</div><div class="v">${thisMonth('issue')}</div></div><div class="stat"><div class="lb">Thu hồi tháng này</div><div class="v">${thisMonth('return')}</div></div><div class="stat"><div class="lb">Luân chuyển tháng này</div><div class="v">${thisMonth('transfer')}</div></div><div class="stat"><div class="lb">Sẵn sàng cấp phát</div><div class="v">${state.assets.filter(a => a.status === 'in_stock').length}</div><div class="s">Tài sản trong kho</div></div></div>` +
    tabsHtml([{ k: 'all', l: 'Tất cả', n: T.length }, { k: 'issue', l: 'Cấp phát' }, { k: 'return', l: 'Thu hồi' }, { k: 'transfer', l: 'Luân chuyển' }, { k: 'unsigned', l: 'Chưa có bản ký', n: T.filter(unsigned).length }], st.tab) +
    `<div class="card"><div class="toolbar"><input type="search" data-q data-keep="moves-q" placeholder="Tìm số phiếu, tài sản, người, lý do" value="${h(st.q)}"><select data-f="month" style="width:auto"><option value="">Mọi tháng</option>${months.map(m => `<option value="${m}" ${m === st.month ? 'selected' : ''}>${m.split('-').reverse().join('/')}</option>`).join('')}</select><span class="count">${rows.length} phiếu</span></div>
    <div class="tbl-wrap">${rows.length ? `<table class="tbl"><thead><tr><th>Ngày</th><th>Loại</th><th>Tài sản</th><th>Người giao</th><th>Người nhận</th><th class="hide-m">Vị trí</th><th class="hide-m">Lý do</th><th>Biên bản</th></tr></thead><tbody>${shown.map(r => `<tr class="click" data-no="${h(r.no)}"><td class="nowrap"><div class="t1">${fmtDate(r.date)}</div><div class="t2 mono">${h(r.no)}</div></td><td><span class="badge b-${r.kind}">${KIND[r.kind]}</span></td><td><div class="t1">${h(r.items[0] && r.items[0].name)}${r.items.length > 1 ? ` <span class="muted">+${r.items.length - 1}</span>` : ''}</div><div class="t2 mono">${h(r.items[0] && r.items[0].code)}</div></td><td>${h(r.fromName)}</td><td>${h(r.toName || r.dept)}<div class="t2">${h(r.toName ? r.dept : '')}</div></td><td class="hide-m">${h(r.location)}</td><td class="hide-m">${h(r.reason)}<div class="t2">${h(r.condition)}</div></td><td class="nowrap" data-stop><button class="icon-btn" title="In biên bản" data-print="${h(r.no)}">${icon('print')}</button> ${r.signedUrl ? `<a class="icon-btn" title="Bản đã ký" href="${h(r.signedUrl)}" target="_blank" rel="noopener">${icon('link')}</a>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Chưa có phiếu</div>'}</div>${pager(rows.length, st)}</div>`;
  bindTabs(el, st, 'tab', rr); bindFilters(el, st, rr); bindPager(el, st, rr);
  el.querySelectorAll('tr[data-no]').forEach(r => r.onclick = e => { if (e.target.closest('[data-stop]')) return; showMove(T.find(x => x.no === r.dataset.no)); });
  el.querySelectorAll('[data-print]').forEach(b => b.onclick = () => printMove(T.find(x => x.no === b.dataset.print)));
  const X = {
    export: () => exportXlsx(`giao-nhan-${today()}.xlsx`, rows.flatMap(r => r.items.map(i => ({ 'Ngày': fmtDate(r.date), 'Số phiếu': r.no, 'Loại': KIND[r.kind], 'Mã tài sản': i.code, 'Tên tài sản': i.name, 'Người giao': r.fromName, 'Người nhận': r.toName, 'Phòng ban': r.dept, 'Vị trí': r.location, 'Site Manager': r.siteManager, 'Tình trạng': r.condition, 'Lý do': r.reason, 'Người duyệt': r.approverName, 'Bản ký': r.signedUrl })))),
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
    title: 'Thanh lý tài sản', sub: 'Chỉ ghi hình thức, lý do, số quyết định; không ghi tiền', submit: 'Thanh lý',
    html: `<div class="sect"><div class="st">Tài sản (trong kho, hỏng, thất lạc)</div><div data-picker></div><div style="height:10px"></div></div>
      <div class="sect"><div class="st">Phiếu thanh lý</div><div class="row2">${field('Ngày', inp('date', today(), 'date'), { req: true })}${field('Hình thức', sel('method', state.lists.disposalMethods, '', { empty: 'Chọn' }), { req: true })}</div>
      ${field('Lý do', inp('reason', '', 'text', 'placeholder="Vd: Hỏng bo mạch, hết linh kiện thay thế"'))}<div class="row2">${field('Số quyết định', inp('decisionNo', '', 'text', 'placeholder="QĐ-2026-001"'))}${field('Người duyệt', empSel('approverId', ''))}</div>
      ${field('Ghi chú', '<textarea name="note"></textarea>')}</div><label class="check"><input type="checkbox" name="print" checked><span>Mở biên bản thanh lý để in sau khi lưu</span></label>`,
    onMount(root) { assetPicker(root.querySelector('[data-picker]'), sortBy(pool, a => a.code), selected); },
    async onSubmit(root) {
      const ok = await confirmBox('Thanh lý tài sản?', `${selected.size} tài sản sẽ chuyển sang <b>Đã thanh lý</b> và rời khỏi danh sách đang quản lý.`, 'Thanh lý', true);
      if (!ok) return false;
      const rec = await doDispose({ codes: selected, date: val(root, 'date'), method: val(root, 'method'), reason: val(root, 'reason'), decisionNo: val(root, 'decisionNo'), approverId: val(root, 'approverId'), note: val(root, 'note') });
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

