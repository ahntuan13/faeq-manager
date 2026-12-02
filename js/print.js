// Printable documents (biên bản) and A4 QR label sheets, opened in a new window.
import { state, h, fmtDate, STATUS, AUDIT_RES, assetUrl, qrSvg, toast, norm } from './core.js';

export const TEMPLATE_KINDS = {
  issue: 'Cấp phát · IT Equipment Delivery Card', transfer: 'Luân chuyển / Thu hồi · Hand-over Memo', dispose: 'Thanh lý · BR-03-F15', audit: 'Kiểm kê', holding: 'Tài sản đang giữ',
};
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
    location: 'Hochiminh', domainGroup: 'AzureAD', domainName: 'taikisha-vn.com',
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
const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
const FORM_CSS = `
@page{size:A4;margin:10mm}
body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#000;margin:0}
@media screen{body{max-width:820px;margin:20px auto;padding:0 20px;background:#eee}.sheet{background:#fff;padding:12mm;box-shadow:0 2px 10px rgba(0,0,0,.15);margin-bottom:20px}}
.sheet{page-break-after:always}.sheet:last-child{page-break-after:auto}
table{border-collapse:collapse;width:100%}
td,th{vertical-align:middle}
.b{font-weight:bold}.c{text-align:center}.r{text-align:right}
.bx td,.bx th{border:1px solid #000;padding:4px 6px}
.sec{font-weight:bold;margin:12px 0 6px}
.fill{border-bottom:1px dotted #000;min-height:16px;padding:1px 4px}
.toolbar{position:fixed;top:8px;right:8px;font-family:system-ui;font-size:13px;z-index:9}
.toolbar button{padding:6px 14px;border-radius:8px;border:0;background:#6D54E0;color:#fff;cursor:pointer}
@media print{.toolbar{display:none}body{background:#fff}}
`;
function openForm(title, sheets, css = FORM_CSS) {
  const w = window.open('', '_blank');
  if (!w) { toast('Trình duyệt chặn cửa sổ in. Cho phép popup cho trang này rồi thử lại.', true); return; }
  w.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${h(title)}</title><style>${css}</style></head><body><div class="toolbar"><button onclick="window.print()">In / Lưu PDF</button></div>${sheets.map(x => `<div class="sheet">${x}</div>`).join('')}</body></html>`);
  w.document.close();
}

/* ---- Cấp phát: IT EQUIPMENT DELIVERY CARD (GA-IT-A10-1), một thẻ cho mỗi thiết bị ---- */
export function printMove(rec) {
  if (rec.kind === 'issue') return printDeliveryCards(rec);
  return printHandoverMemo(rec);
}
export function printDeliveryCards(rec) {
  const t = tpl('issue');
  const c = rec.card || {};
  const emp = (state.employees || []).find(e => e.id === rec.toId) || {};
  const types = lines(t.softwareTypes).slice(0, 8);
  const sw = c.software || {};
  const lbl = (l, v, span = 1) => `<td class="b r" style="padding-right:3px">${h(l)}</td><td colspan="${span}"><div class="fill" style="overflow-wrap:anywhere">${h(v ?? '')}</div></td>`;
  const sheets = rec.items.map(it => `
  <table><tr><td class="b" style="font-size:14pt">${h(t.company)}</td><td style="width:140px"><table class="bx" style="font-size:9pt"><tr><td colspan="2" class="b c">${h(t.formCode)}</td></tr><tr><td class="r">Issued:</td><td class="c">${h(t.issued)}</td></tr><tr><td class="r">Revision:</td><td class="c">${h(t.revision)}</td></tr></table></td></tr>
  <tr><td colspan="2" class="b c" style="font-size:18pt;padding:6px 0 4px">${h(t.title)}</td></tr></table>
  <div class="sec">DELIVERY FOR</div><div class="fill" style="min-height:34px;border:1px solid #000;padding:6px">${h(c.deliveryFor || rec.reason || '')}</div>
  <div class="sec">USER &amp; DEPT. INFORMATION</div>
  <table style="table-layout:fixed;font-size:9pt"><colgroup><col style="width:12%"><col style="width:13%"><col style="width:12%"><col style="width:13%"><col style="width:12%"><col style="width:13%"><col style="width:12%"><col style="width:13%"></colgroup>
   <tr>${lbl('Date :', dmy(rec.date))}${lbl('Dept. code :', rec.toDept || rec.dept)}${lbl('Location :', c.location || t.location)}${lbl('Hand Over No. :', rec.no)}</tr>
   <tr><td colspan="8" style="height:6px"></td></tr>
   <tr>${lbl('Full name :', rec.toName)}${lbl('Staff code :', emp.code || rec.toId)}${lbl('Job title code :', c.jobTitle || emp.title || '')}${lbl('Level (if any) :', c.level || '')}</tr></table>
  <div class="sec">PC SPECIFICATIONS</div>
  <table style="table-layout:fixed;font-size:9pt"><colgroup><col style="width:12%"><col style="width:13%"><col style="width:12%"><col style="width:13%"><col style="width:12%"><col style="width:13%"><col style="width:12%"><col style="width:13%"></colgroup>
   <tr>${lbl('Type :', it.category)}${lbl('Warranty (m) :', c.warranty || '')}${lbl('Form date :', dmy(it.dateUse || rec.date))}${lbl('Domain or Group :', c.domainGroup || t.domainGroup)}</tr>
   <tr><td colspan="6"></td>${lbl('Domain or Group name :', c.domainName || t.domainName)}</tr>
   <tr>${lbl('PC model :', [it.brand, it.model].filter(Boolean).join(' ') || it.name, 3)}${lbl('Serial No. :', it.serial)}${lbl('PC code :', it.code)}</tr>
   <tr><td colspan="8" style="height:6px"></td></tr>
   <tr>${lbl('PC name :', c.pcName || '', 3)}${lbl('Configuation:', c.config || '', 3)}</tr></table>
  <div class="sec">SOFTWARE INFORMATION</div>
  <table class="bx"><tr><th style="width:50px">No.</th><th style="width:28%">Software type</th><th>Software name</th></tr>
   ${Array.from({ length: 8 }, (_, i) => `<tr><td class="c">${i + 1}</td><td>${h(types[i] || '')}</td><td class="c">${h(sw[types[i]] || '')}</td></tr>`).join('')}</table>
  <div class="sec">ATTACHED DOCS &amp; RECOMMEND FROM IT DEPT. (If any)</div>
  <table><tr>${lbl('Documentations', c.docs || '')}</tr><tr>${lbl('Other recommend', c.recommend || '')}</tr></table>
  <div class="sec">CONCLUTION BY USER</div><div style="border-bottom:1px solid #000;height:28px"></div>
  <div class="sec">USER COMMITMENT</div>${lines(t.commitment).map(l => `<div class="b" style="margin-left:24px">${h(l)}</div>`).join('')}
  <table style="margin-top:16px;table-layout:fixed"><tr><td style="width:40%"></td><td class="b c">HANDOVER</td><td class="b c" colspan="2">RECEIVER</td></tr>
   <tr><td></td><td class="b c">${h(t.handoverTitle)}</td><td class="b c">(Or) User</td><td class="b c">(Or) Secretary</td></tr>
   <tr style="height:70px"><td></td><td class="b c" style="vertical-align:bottom">${h(rec.fromName || t.handoverName)}</td><td class="b c" style="vertical-align:bottom">${h(rec.toName)}</td><td class="b c" style="vertical-align:bottom">${h(c.secretary || '')}</td></tr>
   <tr><td></td><td class="c">Date: ${dmy(rec.date)}</td><td class="c">Date: ${dmy(rec.date)}</td><td class="c">Date: ………</td></tr></table>`);
  openForm(rec.no, sheets);
}

/* ---- Luân chuyển / Thu hồi: FIXED ASSET & EQUIPMENT HAND-OVER MEMO, một memo cho mỗi thiết bị ---- */
export function printHandoverMemo(rec) {
  const t = tpl('transfer');
  const m = rec.memo || {};
  const signs = String(t.signs || '').split('|').map(x => x.trim());
  const ret = rec.kind === 'return';
  const sheets = rec.items.map(it => {
    const o = it.old || { location: it.prevLocation, holderName: it.prevHolder, siteManager: it.prevSiteManager, job: it.prevJob };
    const n = ret ? { location: rec.location || 'GA / EC', holderName: rec.toName } : (it.new || { location: rec.location, holderName: rec.toName, siteManager: rec.siteManager, job: rec.job });
    const from = [o.holderName, o.location].filter(Boolean).join(' – ');
    const to = [n.holderName, n.location].filter(Boolean).join(' – ');
    const signBlock = (title, active) => `<div class="b" style="margin-top:12px">${title}</div>
      <table style="table-layout:fixed;margin-top:4px"><tr>${signs.map((s, i) => `<td class="b" style="${i === 2 ? 'padding-left:20px' : ''}">${h(s)}${i === 2 ? `<div style="font-weight:bold;font-size:9pt">${h(t.checkNote)}</div>` : ''}</td>`).join('')}</tr>
      <tr style="height:60px"><td></td><td></td><td></td></tr>
      <tr>${[active ? o.holderName : '', active ? (m.secretary || '') : '', active ? (ret ? rec.toName : n.holderName) : ''].map(x => `<td>NAME: <span class="b">${h(x)}</span></td>`).join('')}</tr>
      <tr>${[0, 1, 2].map(() => `<td>DATE: ${active ? dmy(rec.date) : ''}</td>`).join('')}</tr></table>`;
    return `<div style="border:2px solid #000;padding:10px;text-align:center;font-weight:bold;font-size:16pt">${h(t.title)}</div>
    <table style="margin-top:12px;table-layout:fixed"><colgroup><col style="width:14%"><col style="width:36%"><col style="width:14%"><col style="width:36%"></colgroup>
     <tr><td class="r">Attn. :</td><td><div class="fill c">${h(m.attn || n.holderName || '')}</div></td><td class="r">Date:</td><td><div class="fill">${dmy(rec.date)}</div></td></tr>
     <tr><td class="r">Project :</td><td><div class="fill c">${h(m.project || n.location || '')}</div></td><td class="r">Item Name :</td><td><div class="fill">${h(it.name)}</div></td></tr>
     <tr><td class="r">Job no :</td><td><div class="fill c">${h(m.jobNo || n.job || '')}</div></td><td class="r">Site Manager :</td><td><div class="fill">${h(n.siteManager || '')}</div></td></tr></table>
    <table style="margin-top:12px;table-layout:fixed"><colgroup><col style="width:14%"><col style="width:36%"><col style="width:50%"></colgroup>
     <tr><td>From: </td><td><div class="fill">${h(from)}</div></td><td style="padding-left:12px">To: <span class="fill" style="display:inline-block;min-width:70%">${h(to)}</span></td></tr></table>
    <table style="margin-top:10px;table-layout:fixed"><colgroup><col style="width:24%"><col style="width:30%"><col style="width:4%"><col style="width:42%"></colgroup>
     <tr><td colspan="2"></td><td></td><td><span style="font-size:9pt">PICTURE EQUIPMENT</span><span style="float:right;font-size:9pt">Quantity: <b>${h(it.qty || 1)}</b></span></td></tr>
     ${[['OCCUPPIED DAYS', m.occupiedDays || ''], ['ITEM CODE', it.code], ['MANUFACTURER', it.brand || ''], ['MODEL NO.', it.model || ''], ['SERIAL NO.', it.serial || ''], ['CERTIFICATE NO.', m.certificateNo || '']].map(([k, v], i) => `<tr><td class="bx" style="border:1px solid #000;padding:5px">${k}</td><td style="border:1px solid #000;padding:5px;text-align:center">${h(v)}</td><td></td>${i === 0 ? `<td rowspan="6" style="border:1px solid #000"></td>` : ''}</tr>`).join('')}</table>
    <table style="margin-top:10px;table-layout:fixed"><colgroup><col style="width:54%"><col style="width:4%"><col style="width:42%"></colgroup>
     <tr><td class="b">ACCESSORIES or SPEC</td><td></td><td>Remarks</td></tr>
     <tr><td style="border:1px solid #000;height:50px;vertical-align:top;padding:4px">${h(m.accessories || '')}</td><td></td><td style="border:1px solid #000;vertical-align:top;padding:4px;text-align:center">${h(m.remarks || (ret ? 'Return to ' + (rec.location || 'GA/EC') : to ? 'Transfer to ' + (n.holderName || n.location) : ''))}</td></tr>
     <tr><td class="b" style="padding-top:8px">PURPOSE of TRANSFER</td><td></td><td></td></tr>
     <tr><td style="border:1px solid #000;height:30px;padding:4px">${h(m.purpose || rec.reason || '')}</td><td></td><td></td></tr></table>
    ${signBlock('BORROW/ TRANSFER', !ret)}${signBlock('RETURN TO GA/EC', ret)}
    <div class="b" style="margin-top:14px">NOTED:</div>${lines(t.noted).map(l => `<div style="font-size:9pt;margin-left:16px">${h(l)}</div>`).join('')}`;
  });
  openForm(rec.no, sheets);
}

/* ---- Thanh lý: LIST OF NO USE & BROKEN FIXED ASSET/ EQUIPMENT (BR-03-F15), A4 ngang ---- */
export function printDisposal(rec) {
  const t = tpl('dispose');
  const method = norm(rec.method);
  const sell = /ban|sell/.test(method), discard = /huy|discard|bo/.test(method);
  const st = it => ({ broken: 'Broken', lost: 'Lost', in_stock: 'No use', in_use: 'No use' }[it.prevStatus] || '');
  const rows = rec.items.map((it, i) => `<tr><td class="c">${i + 1}</td><td>${h(it.name)}</td><td class="c">${h(it.code)}</td><td class="c">${h(it.qty || 1)}</td><td>${h([it.brand, it.supplier].filter(Boolean).join(' / '))}</td><td></td><td class="c">${dmy(it.dateUse)}</td><td class="c">${dmy(it.dateEnd)}</td><td class="c">${dmy(it.brokenAt)}</td><td>${h([it.holderName, it.location].filter(Boolean).join(' / '))}</td><td class="c">${st(it)}</td><td class="c">${sell ? h(it.qty || 1) : ''}</td><td class="c">${discard ? h(it.qty || 1) : ''}</td><td>${h(!sell && !discard ? rec.method + (rec.reason ? ' – ' + rec.reason : '') : rec.reason)}</td></tr>`);
  const blanks = Math.max(0, 19 - rows.length);
  const q = rec.items.reduce((s, it) => s + (parseFloat(it.qty) || 1), 0);
  const signs = String(t.signs || '').split('|').map(x => x.split(/\s+\/\s+/).map(y => y.trim()));
  const css = FORM_CSS.replace('@page{size:A4;margin:10mm}', '@page{size:A4 landscape;margin:8mm}').replace('max-width:820px', 'max-width:1150px');
  const sheet = `<div class="c b" style="font-size:18pt;margin-bottom:8px">${h(t.title)}</div>
  <div style="display:flex;justify-content:space-between;font-size:11pt"><div><b>Date:</b> ${dmy(rec.date)} &nbsp;&nbsp; <b>Department:</b> ${h(rec.dept || '')}</div><div class="b">${h(t.formCode)}</div></div>
  <table class="bx" style="margin-top:8px;font-size:9pt"><thead><tr><th rowspan="2">No</th><th rowspan="2" style="width:17%">Name of FA/ EQ</th><th rowspan="2">FA/EQ code</th><th rowspan="2">Q'ty</th><th rowspan="2">Brand/ Supplier</th><th rowspan="2">Original cost<br>(VND)</th><th rowspan="2">Buying date</th><th rowspan="2">Ending depreciation date</th><th rowspan="2">Broken date</th><th rowspan="2">User/ Site</th><th rowspan="2">FA/ EQ status</th><th colspan="3">Suggestion of diposal</th></tr><tr><th>Sell out</th><th>Discard</th><th>Remark</th></tr></thead>
  <tbody>${rows.join('')}${'<tr>' + '<td>&nbsp;</td>'.repeat(14) + '</tr>'}${('<tr>' + '<td>&nbsp;</td>'.repeat(14) + '</tr>').repeat(Math.max(0, blanks - 1))}
  <tr class="b"><td></td><td class="c">TOTAL</td><td></td><td class="c">${q}</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td class="c">${sell ? q : ''}</td><td class="c">${discard ? q : ''}</td><td></td></tr></tbody></table>
  <table style="margin-top:14px;table-layout:fixed;font-size:11pt"><tr><td style="width:40%"></td>${signs.map(s => `<td class="b c">${h(s[0] || '')}</td>`).join('')}</tr>
   <tr><td></td>${signs.map(s => `<td class="b c">${h(s[1] || '')}</td>`).join('')}</tr><tr style="height:70px"><td></td>${signs.map(() => '<td></td>').join('')}</tr>
   <tr><td></td>${signs.map(() => '<td>Date:</td>').join('')}</tr></table>
  ${rec.decisionNo ? `<div style="font-size:9pt;margin-top:6px">Ref: ${h(rec.no)} · QĐ ${h(rec.decisionNo)}</div>` : ''}`;
  openForm(rec.no, [sheet], css);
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
