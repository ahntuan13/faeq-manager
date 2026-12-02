// Printable documents (biên bản) and A4 QR label sheets, opened in a new window.
import { state, h, fmtDate, STATUS, AUDIT_RES, assetUrl, qrSvg, toast, norm } from './core.js';
import { renderSheet, pages, FORM_CSS, pageCss } from './form-render.js';

export const TEMPLATE_KINDS = {
  issue: 'Cấp phát · IT Equipment Delivery Card', transfer: 'Luân chuyển / Thu hồi · Hand-over Memo', dispose: 'Thanh lý · BR-03-F15', audit: 'Kiểm kê', holding: 'Tài sản đang giữ',
};
export const EXCEL_FORMS = { issue: 'GA-IT-A10-1 · Delivery HCM', transfer: 'Hand-over Memo · TRANFER HCM', dispose: 'BR-03-F15' };
// Field labels for the template editor (keys not listed are hidden)
export const TEMPLATE_LABELS = {
  company: 'Tên công ty (dòng đầu)', formCode: 'Mã biểu mẫu ISO', issued: 'Issued', revision: 'Revision', title: 'Tiêu đề',
  location: 'Location (mặc định)', domainGroup: 'Domain or Group (mặc định)', domainName: 'Domain or Group name (mặc định)',
  softwareTypes: 'Software type (mỗi dòng một loại, tối đa 8)', commitment: 'User commitment (mỗi dòng một câu)',
  handoverTitle: 'Chức danh bên giao', handoverName: 'Tên bên giao mặc định',
  checkNote: 'Câu nhắc cạnh ô ký', signs: 'Ô chữ ký (ngăn cách bằng |)', noted: 'NOTED (mỗi dòng một ý)',
  intro: 'Đoạn mở đầu', tableIntro: 'Câu trước bảng', terms: 'Điều khoản (mỗi dòng một ý)', closing: 'Đoạn kết',
};
export const TEMPLATE_MULTI = ['softwareTypes', 'commitment', 'noted', 'terms', 'signs'];
export const DEFAULT_TEMPLATES = {
  issue: {
    company: 'TAIKISHA VIETNAM ENGINEERING INC.', formCode: 'GA-IT-A10-1', issued: '31/12/2021', revision: '2024', title: 'IT EQUIPMENT DELIVERY CARD',
    location: 'Hochiminh', domainGroup: 'AzueAD', domainName: 'taikisha-vn.com',
    softwareTypes: 'Windows\nMS Office\nAutoCAD\nPDF soft\nOther',
    commitment: 'I (user) hereby confirm to receive the Equipment as described above.\nand I commit to keep & protect it from Illegal softwares & I will use the Equipment under company regulations & IT regulations.',
    handoverTitle: 'IT Officer', handoverName: 'Do Anh Tuan',
  },
  transfer: {
    title: 'FIXED ASSET & EQUIPMENT HAND-OVER MEMO', checkNote: 'Please check before confirming', signs: 'TRANSFERED BY|SECRETARY SITE|RECEIVED BY',
    noted: '1- Maintenance and cleaning must be done before returning.\n2- Return on time (as requested)\n3- If you pass or transfer to other site, handover sheet must be made and inform to GA, If not, automatically all expense and responsibility will still be charged to your project.\n4- Return complete set and in good condition as before you borrow.\n5- Incase of missing or damaged, please make report and inform GA immediately.',
  },
  dispose: {
    title: 'LIST OF NO USE & BROKEN FIXED ASSET/ EQUIPMENT', formCode: 'BR-03-F15',
    signs: 'Prepared by / Admin section|Prepared by / AD/HR Manager|Aproved by / Area General Manager',
  },
  audit: {
    title: 'BIÊN BẢN KIỂM KÊ TÀI SẢN',
    intro: 'Hôm nay, {ngayChu}, tại {congTy}, tiến hành kiểm kê tài sản đợt {soDot}{kyBaoCao}. Người kiểm kê: {nguoiKiem}.',
    tableIntro: 'Kết quả: {tomTat}', terms: '', closing: '', signs: 'NGƯỜI KIỂM KÊ|PHỤ TRÁCH TÀI SẢN|NGƯỜI DUYỆT',
  },
  holding: {
    title: 'DANH SÁCH TÀI SẢN ĐANG GIỮ',
    intro: 'Tính đến {ngayChu}, nhân viên {nhanVien} ({boPhan}) đang giữ {soLuong} tài sản của {congTy} như sau:',
    tableIntro: '', terms: '', closing: '', signs: 'NHÂN VIÊN|PHỤ TRÁCH TÀI SẢN',
  },
};
export const tpl = kind => ({ ...DEFAULT_TEMPLATES[kind], ...((state.templates || {})[kind] || {}) });

function ngayChu(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return 'ngày … tháng … năm …';
  return `ngày ${m[3]} tháng ${m[2]} năm ${m[1]}`;
}
const fill = (s, vars) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

const CSS = `
@page{size:A4;margin:16mm 14mm}
body{font-family:"Times New Roman",Times,serif;font-size:13pt;color:#000;margin:0}
.hd{display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center;font-size:11.5pt}
.hd b{display:block}
.hd u{text-decoration:underline}
.date{text-align:right;font-style:italic;margin:12px 0 6px}
h1{text-align:center;font-size:15pt;margin:10px 0 12px}
p{margin:5px 0;text-align:justify}
table{width:100%;border-collapse:collapse;margin:8px 0;font-size:11.5pt}
th,td{border:1px solid #000;padding:4px 5px;vertical-align:top}
th{background:#f2f2f2}
td.c{text-align:center}
ol{margin:6px 0 6px 18px;padding:0}
.signs{display:grid;gap:10px;margin-top:22px;text-align:center;page-break-inside:avoid}
.signs b{display:block}
.signs i{display:block;font-size:11pt}
.signs .nm{margin-top:70px;font-weight:bold}
.toolbar{position:fixed;top:8px;right:8px;font-family:system-ui;font-size:13px}
@media screen{body{max-width:800px;margin:24px auto;padding:0 24px}}
.toolbar button{padding:6px 14px;border-radius:8px;border:1px solid #999;background:#6D54E0;color:#fff;cursor:pointer}
@media print{.toolbar{display:none}}
`;

function openDoc(title, body, css = CSS) {
  const w = window.open('', '_blank');
  if (!w) { toast('Trình duyệt chặn cửa sổ in. Cho phép popup cho trang này rồi thử lại.', true); return; }
  w.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${h(title)}</title><style>${css}</style></head><body><div class="toolbar"><button onclick="window.print()">In / Lưu PDF</button></div>${body}</body></html>`);
  w.document.close();
}

function header(no) {
  const s = state.settings;
  return `<div class="hd"><div><b>${h(s.company)}</b>${s.address ? `<div>${h(s.address)}</div>` : ''}${no ? `<div>Số: ${h(no)}</div>` : ''}</div>
  <div><b>CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><u><b>Độc lập - Tự do - Hạnh phúc</b></u></div></div>`;
}
function signs(t, names) {
  const labels = String(t.signs || '').split('|').map(x => x.trim()).filter(Boolean);
  return `<div class="signs" style="grid-template-columns:repeat(${labels.length},1fr)">${labels.map((l, i) => `<div><b>${h(l)}</b><i>(Ký, ghi rõ họ tên)</i><div class="nm">${h(names[i] || '')}</div></div>`).join('')}</div>`;
}
function person(label, name, title, dept) {
  return `<p><b>${h(label)}:</b> Ông/Bà <b>${h(name || '……………………')}</b>${title ? ` &nbsp; Chức vụ: ${h(title)}` : ''}${dept ? ` &nbsp; Bộ phận: ${h(dept)}` : ''}</p>`;
}
const termsHtml = t => { const lines = String(t.terms || '').split('\n').map(x => x.trim()).filter(Boolean); return lines.length ? `<ol>${lines.map(l => `<li>${h(l)}</li>`).join('')}</ol>` : ''; };

const dmy = iso => fmtDate(iso) || '';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ymd = iso => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? [+m[1], +m[2], +m[3]] : null; };
const dMmmYy = iso => { const d = ymd(iso); return d ? `${d[2]}-${MON[d[1] - 1]}-${String(d[0]).slice(2)}` : ''; };
const longDate = iso => { const d = ymd(iso); return d ? `${MONTH[d[1] - 1]} ${d[2]}, ${d[0]}` : ''; };
const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);

function openPages(title, key, body) {
  const w = window.open('', '_blank');
  if (!w) { toast('Trình duyệt chặn cửa sổ in. Cho phép popup cho trang này rồi thử lại.', true); return; }
  w.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${h(title)}</title><style>${pageCss(key)}${FORM_CSS}</style></head><body><div class="toolbar">Khổ A4 ${key === 'dispose' ? 'ngang' : 'dọc'}, in tỉ lệ 100% &nbsp;<button onclick="window.print()">In / Lưu PDF</button></div>${body}</body></html>`);
  w.document.close();
}

export function printMove(rec) {
  if (rec.kind === 'issue') return printDeliveryCards(rec);
  return printHandoverMemo(rec);
}
const isPC = it => /laptop|desktop|ipad|pc|computer|server/i.test(`${it.category} ${it.name}`);

/* ---- Cấp phát: IT EQUIPMENT DELIVERY CARD (GA-IT-A10-1) — layout from the Excel file, one card per item ---- */
export function printDeliveryCards(rec) {
  const c = rec.card || {};
  const emp = (state.employees || []).find(e => e.id === rec.toId) || {};
  const sw = c.software || {};
  const types = ['Windows', 'MS Office', 'AutoCAD', 'PDF soft', 'Other'];
  const extraTypes = Object.keys(sw).filter(t => !types.includes(t)).slice(0, 3);
  const sheets = rec.items.map(it => {
    const v = {
      F13: longDate(rec.date), L13: rec.toDept || rec.dept || emp.dept || '', S13: c.location || 'Hochiminh', Y13: rec.no,
      F15: rec.toName || '', L15: emp.code || rec.toId || '', S15: c.jobTitle || emp.title || '', Y15: c.level || '',
      F20: it.category || '', J20: c.warranty || '', M20: dmy(it.dateUse), S20: c.domainGroup || 'AzueAD', Y20: c.domainName || 'taikisha-vn.com',
      F22: [it.brand, it.model].filter(Boolean).join(' ') || it.name, L22: it.serial || '', S22: it.code,
      F24: c.pcName || '', S24: c.config || '',
      F43: c.docs || '', F45: c.recommend || '',
      Q57: rec.fromName || 'Do Anh Tuan', U57: rec.toName || '', Y57: c.secretary || '',
      R59: dMmmYy(rec.date), V59: dMmmYy(rec.date), Z59: c.secretary ? dMmmYy(rec.date) : '',
    };
    types.forEach((t, i) => { v['G' + (32 + i)] = sw[t] || ''; });
    extraTypes.forEach((t, i) => { v['C' + (37 + i)] = t; v['G' + (37 + i)] = sw[t] || ''; });
    return renderSheet('issue', v, { option: isPC(it) ? 'PC (Laptop, Desktop)' : 'Other Equipment' });
  });
  openPages(rec.no, 'issue', pages('issue', sheets));
}

/* ---- Luân chuyển / Thu hồi: FIXED ASSET & EQUIPMENT HAND-OVER MEMO — layout from the Excel file, one memo per item ---- */
export function printHandoverMemo(rec) {
  const m = rec.memo || {};
  const ret = rec.kind === 'return';
  const sheets = rec.items.map(it => {
    const o = it.old || { location: it.prevLocation, holderName: it.prevHolder, siteManager: it.prevSiteManager, job: it.prevJob };
    const n = ret ? { location: rec.location || 'GA / EC', holderName: rec.toName, job: '' } : (it.new || { location: rec.location, holderName: rec.toName, siteManager: rec.siteManager, job: rec.job });
    const emp = (state.employees || []).find(e => e.name && e.name === (m.attn || n.holderName)) || {};
    const remarks = [m.remarks || (ret ? `Return to ${rec.location || 'GA/EC'}` : n.holderName ? `Transfer to ${n.holderName}` : n.location ? `Transfer to ${n.location}` : ''), m.purpose || rec.reason || ''].filter(Boolean).join('\n');
    const v = {
      B8: emp.code || '', C9: m.attn || n.holderName || '', J9: dMmmYy(rec.date), C10: m.project || n.location || '', J10: it.name, C11: m.jobNo || n.job || '',
      C14: [o.holderName, o.location].filter(Boolean).join(' – '), F14: [n.holderName, n.location].filter(Boolean).join(' – '), M14: it.qty || '1',
      E16: m.occupiedDays || '', E17: it.code, E18: it.brand || '', E19: it.model || '', E20: it.serial || '', E21: m.certificateNo || '',
      B23: m.accessories || '', J26: remarks,
    };
    const blk = ret ? { name: 41, date: 42 } : { name: 33, date: 34 };
    v['C' + blk.name] = o.holderName || '';
    v['H' + blk.name] = m.secretary || '';
    v['L' + blk.name] = ret ? (rec.toName || '') : (n.holderName || '');
    v['C' + blk.date] = v['H' + blk.date] = v['L' + blk.date] = dMmmYy(rec.date);
    if (!m.secretary) v['H' + blk.date] = '';
    return renderSheet('transfer', v, { option: m.type || (ret ? 'Borrow/Return' : 'Rotation') });
  });
  openPages(rec.no, 'transfer', pages('transfer', sheets));
}

/* ---- Thanh lý: LIST OF NO USE & BROKEN FIXED ASSET/ EQUIPMENT (BR-03-F15) — 19 lines per sheet like the Excel file ---- */
export function printDisposal(rec) {
  const method = norm(rec.method);
  const sell = /ban|sell/.test(method), discard = /huy|discard|bo/.test(method);
  const st = it => ({ broken: 'Broken', lost: 'Lost', in_stock: 'No use', in_use: 'No use' }[it.prevStatus] || '');
  const items = rec.items;
  const extra = Math.max(0, items.length - 19);
  const v = { C3: dmy(rec.date), C4: rec.dept || '' };
  items.forEach((it, i) => {
    const r = 8 + i, q = it.qty || '1';
    Object.assign(v, {
      ['A' + r]: String(i + 1), ['B' + r]: it.name, ['C' + r]: it.code, ['D' + r]: q, ['E' + r]: [it.brand, it.supplier].filter(Boolean).join(' / '), ['F' + r]: '',
      ['G' + r]: dMmmYy(it.dateUse), ['H' + r]: dMmmYy(it.dateEnd), ['I' + r]: dMmmYy(it.brokenAt), ['J' + r]: [it.holderName, it.location].filter(Boolean).join(' / '),
      ['K' + r]: st(it), ['L' + r]: sell ? q : '', ['M' + r]: discard ? q : '', ['N' + r]: !sell && !discard ? [rec.method, rec.reason].filter(Boolean).join(' – ') : rec.reason || '',
    });
  });
  const tr = 27 + extra;
  const qty = items.reduce((s, it) => s + (parseFloat(it.qty) || 1), 0);
  Object.assign(v, { ['D' + tr]: String(qty), ['F' + tr]: '-', ['L' + tr]: sell ? String(qty) : '0', ['M' + tr]: discard ? String(qty) : '0' });
  openPages(rec.no, 'dispose', pages('dispose', [renderSheet('dispose', v, { dupRow: 26, extraRows: extra })]));
}

export function printAudit(audit) {
  const t = tpl('audit');
  const items = Object.entries(audit.items || {}).map(([code, it]) => ({ code, ...it })).sort((a, b) => a.code.localeCompare(b.code));
  const cnt = k => items.filter(i => i.result === k).length;
  const tomTat = `tổng ${items.length} tài sản; có mặt ${cnt('present')}, thiếu ${cnt('missing')}, hỏng ${cnt('broken')}, sai vị trí ${cnt('wrong')}, chưa kiểm ${items.filter(i => !i.result).length}.`;
  const vars = { ngayChu: ngayChu(audit.date), congTy: state.settings.company, soDot: audit.no, kyBaoCao: audit.period ? ` (${audit.period})` : '', nguoiKiem: audit.auditorName || '', tomTat };
  const rows = items.map((it, i) => `<tr><td class="c">${i + 1}</td><td>${h(it.code)}</td><td>${h(it.name)}</td><td>${h(it.location)}</td><td>${h(it.holderName)}</td><td>${h(AUDIT_RES[it.result] || 'Chưa kiểm')}${it.result === 'wrong' && it.actualLocation ? ': ' + h(it.actualLocation) : ''}</td><td>${h(it.note)}</td></tr>`).join('');
  const body = `${header(audit.no)}<div class="date">${h(state.settings.city)}, ${ngayChu(audit.date)}</div><h1>${h(t.title)}</h1>
  <p>${h(fill(t.intro, vars))}</p><p>${h(fill(t.tableIntro, vars))}</p>
  <table><thead><tr><th>STT</th><th>Mã</th><th>Tên tài sản</th><th>Vị trí theo sổ</th><th>Người dùng</th><th>Kết quả</th><th>Ghi chú</th></tr></thead><tbody>${rows}</tbody></table>
  ${termsHtml(t)}${t.closing ? `<p>${h(fill(t.closing, vars))}</p>` : ''}
  ${signs(t, [audit.auditorName, '', ''])}`;
  openDoc(audit.no, body);
}

export function printHolding(emp, assets) {
  const t = tpl('holding');
  const vars = { ngayChu: ngayChu(new Date().toISOString()), congTy: state.settings.company, soLuong: assets.length, nhanVien: emp.name, boPhan: emp.dept || '' };
  const rows = assets.map((a, i) => `<tr><td class="c">${i + 1}</td><td>${h(a.code)}</td><td>${h(a.name)}</td><td>${h(a.serial)}</td><td>${h(a.location)}</td><td>${h(STATUS[a.status])}</td></tr>`).join('');
  const body = `${header('')}<div class="date">${h(state.settings.city)}, ${ngayChu(new Date().toISOString())}</div><h1>${h(t.title)}</h1>
  <p>${h(fill(t.intro, vars))}</p>
  <table><thead><tr><th>STT</th><th>Mã tài sản</th><th>Tên tài sản</th><th>Số serial</th><th>Vị trí</th><th>Tình trạng</th></tr></thead><tbody>${rows}</tbody></table>
  ${termsHtml(t)}${t.closing ? `<p>${h(fill(t.closing, vars))}</p>` : ''}${signs(t, [emp.name, ''])}`;
  openDoc('Tài sản đang giữ - ' + emp.name, body);
}

/* A4 label sheet: cols × rows grid, sizes in mm, optional blank cells to reuse a partly used sheet */
export function printLabels(assets, startCell = 1) {
  const L = { ...state.settings.label };
  const cols = +L.cols || 3, rows = +L.rows || 8, per = cols * rows;
  const w = +L.w || 64, hgt = +L.h || 34;
  const cells = Array(Math.max(0, startCell - 1)).fill(null).concat(assets);
  const pages = [];
  for (let i = 0; i < cells.length; i += per) pages.push(cells.slice(i, i + per));
  const qrSize = Math.min(hgt - 4, w * 0.45);
  const company = state.settings.company;
  const lbl = a => a ? `<div class="lb"><div class="q" style="width:${qrSize}mm;height:${qrSize}mm">${qrSvg(assetUrl(a.code))}</div><div class="tx"><div class="cd">${h(a.code)}</div><div class="nm">${h(a.name)}</div><div class="co">${h(company)}</div></div></div>` : '<div class="lb empty"></div>';
  const css = `@page{size:A4;margin:0}body{margin:0;font-family:Arial,Helvetica,sans-serif}
  .pg{width:210mm;height:297mm;box-sizing:border-box;padding:${+L.top || 0}mm 0 0 ${+L.left || 0}mm;display:grid;grid-template-columns:repeat(${cols},${w}mm);grid-auto-rows:${hgt}mm;column-gap:${+L.gapX || 0}mm;row-gap:${+L.gapY || 0}mm;page-break-after:always;align-content:start}
  .pg:last-child{page-break-after:auto}
  .lb{display:flex;align-items:center;gap:2mm;padding:2mm;box-sizing:border-box;overflow:hidden;outline:1px dashed #ddd}
  .q svg{width:100%;height:100%;display:block}
  .tx{min-width:0;flex:1}.cd{font-weight:bold;font-size:10pt;word-break:break-all}.nm{font-size:8pt;margin-top:1mm;max-height:9mm;overflow:hidden}.co{font-size:6.5pt;color:#444;margin-top:1mm}
  .toolbar{position:fixed;top:8px;right:8px;font-family:system-ui;font-size:13px;background:#fff;padding:6px 10px;border:1px solid #ccc;border-radius:8px}
  .toolbar button{padding:6px 14px;border-radius:8px;border:0;background:#6D54E0;color:#fff;cursor:pointer}
  @media print{.toolbar{display:none}.lb{outline:none}}`;
  const body = pages.map(p => `<div class="pg">${p.map(lbl).join('')}</div>`).join('');
  const win = window.open('', '_blank');
  if (!win) return toast('Trình duyệt chặn cửa sổ in. Cho phép popup cho trang này rồi thử lại.', true);
  win.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Tem QR</title><style>${css}</style></head><body><div class="toolbar">${assets.length} tem · ${pages.length} trang A4 · viền nét đứt không in ra &nbsp;<button onclick="window.print()">In</button></div>${body}</body></html>`);
  win.document.close();
}
