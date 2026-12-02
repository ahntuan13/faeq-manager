// Printable documents (biên bản) and A4 QR label sheets, opened in a new window.
import { state, h, fmtDate, STATUS, AUDIT_RES, assetUrl, qrSvg, toast } from './core.js';

export const TEMPLATE_KINDS = {
  issue: 'Cấp phát', return: 'Thu hồi', transfer: 'Luân chuyển', dispose: 'Thanh lý', audit: 'Kiểm kê', holding: 'Tài sản đang giữ',
};
export const DEFAULT_TEMPLATES = {
  issue: {
    title: 'BIÊN BẢN BÀN GIAO TÀI SẢN', symbol: 'BBCP', giver: 'BÊN GIAO', receiver: 'BÊN NHẬN',
    intro: 'Hôm nay, {ngayChu}, tại {congTy}, chúng tôi gồm:',
    tableIntro: 'Hai bên cùng tiến hành bàn giao {soLuong} tài sản dưới đây:',
    terms: 'Bên nhận đã kiểm tra, xác nhận tài sản đúng chủng loại, số lượng và tình trạng như bảng trên.\nBên nhận có trách nhiệm sử dụng, bảo quản tài sản đúng mục đích công việc; không tự ý cho mượn, tháo lắp hoặc mang ra khỏi công ty khi chưa được phép.\nTài sản hư hỏng, mất mát do lỗi chủ quan, bên nhận chịu trách nhiệm theo quy định của công ty.\nKhi nghỉ việc hoặc chuyển công tác, bên nhận có trách nhiệm bàn giao lại đầy đủ tài sản.',
    closing: 'Biên bản được lập thành 02 bản có giá trị như nhau, mỗi bên giữ 01 bản.',
    signs: 'BÊN GIAO|BÊN NHẬN|NGƯỜI DUYỆT',
  },
  return: {
    title: 'BIÊN BẢN THU HỒI TÀI SẢN', symbol: 'BBTH', giver: 'BÊN TRẢ', receiver: 'BÊN NHẬN LẠI',
    intro: 'Hôm nay, {ngayChu}, tại {congTy}, chúng tôi gồm:',
    tableIntro: 'Hai bên cùng tiến hành thu hồi {soLuong} tài sản dưới đây:',
    terms: 'Bên nhận lại đã kiểm tra tình trạng tài sản tại thời điểm thu hồi như bảng trên.',
    closing: 'Biên bản được lập thành 02 bản có giá trị như nhau, mỗi bên giữ 01 bản.',
    signs: 'BÊN TRẢ|BÊN NHẬN LẠI|NGƯỜI DUYỆT',
  },
  transfer: {
    title: 'BIÊN BẢN LUÂN CHUYỂN TÀI SẢN', symbol: 'BBLC', giver: 'BÊN GIAO', receiver: 'BÊN NHẬN',
    intro: 'Hôm nay, {ngayChu}, tại {congTy}, chúng tôi gồm:',
    tableIntro: 'Hai bên cùng tiến hành luân chuyển {soLuong} tài sản dưới đây:',
    terms: 'Kể từ ngày ký biên bản, bên nhận chịu trách nhiệm quản lý, sử dụng các tài sản trên.',
    closing: 'Biên bản được lập thành 02 bản có giá trị như nhau, mỗi bên giữ 01 bản.',
    signs: 'BÊN GIAO|BÊN NHẬN|NGƯỜI DUYỆT',
  },
  dispose: {
    title: 'BIÊN BẢN THANH LÝ TÀI SẢN', symbol: 'TL',
    intro: 'Hôm nay, {ngayChu}, tại {congTy}, căn cứ quyết định {soQD}, tiến hành thanh lý {soLuong} tài sản dưới đây theo hình thức: {hinhThuc}.',
    tableIntro: 'Lý do: {lyDo}',
    terms: '',
    closing: 'Kể từ ngày ký, các tài sản trên được loại khỏi sổ quản lý tài sản.',
    signs: 'NGƯỜI LẬP|PHỤ TRÁCH TÀI SẢN|NGƯỜI DUYỆT',
  },
  audit: {
    title: 'BIÊN BẢN KIỂM KÊ TÀI SẢN', symbol: 'KK',
    intro: 'Hôm nay, {ngayChu}, tại {congTy}, tiến hành kiểm kê tài sản đợt {soDot}{kyBaoCao}. Người kiểm kê: {nguoiKiem}.',
    tableIntro: 'Kết quả: {tomTat}',
    terms: '',
    closing: '',
    signs: 'NGƯỜI KIỂM KÊ|PHỤ TRÁCH TÀI SẢN|NGƯỜI DUYỆT',
  },
  holding: {
    title: 'DANH SÁCH TÀI SẢN ĐANG GIỮ', symbol: '',
    intro: 'Tính đến {ngayChu}, nhân viên {nhanVien} ({boPhan}) đang giữ {soLuong} tài sản của {congTy} như sau:',
    tableIntro: '',
    terms: '',
    closing: '',
    signs: 'NHÂN VIÊN|PHỤ TRÁCH TÀI SẢN',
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

export function printMove(rec) {
  const t = tpl(rec.kind);
  const vars = { ngayChu: ngayChu(rec.date), congTy: state.settings.company, soLuong: rec.items.length };
  const rows = rec.items.map((it, i) => `<tr><td class="c">${i + 1}</td><td>${h(it.code)}</td><td>${h(it.name)}</td><td>${h(it.serial)}</td><td class="c">${h(it.unit)}</td><td class="c">1</td><td>${h(rec.condition)}</td><td>${rec.kind !== 'issue' ? h(it.prevHolder) : ''}</td></tr>`).join('');
  const body = `${header(rec.no)}<div class="date">${h(state.settings.city)}, ${ngayChu(rec.date)}</div><h1>${h(t.title)}</h1>
  <p>${h(fill(t.intro, vars))}</p>
  ${person(t.giver, rec.fromName, rec.fromTitle, rec.fromDept)}
  ${person(t.receiver, rec.toName || rec.dept, rec.toTitle, rec.toDept || rec.dept)}
  ${rec.location ? `<p>Vị trí đặt tài sản: ${h(rec.location)}${rec.siteManager ? ` &nbsp; Site Manager: ${h(rec.siteManager)}` : ''}</p>` : ''}
  ${rec.reason ? `<p>Lý do: ${h(rec.reason)}</p>` : ''}
  <p>${h(fill(t.tableIntro, vars))}</p>
  <table><thead><tr><th>STT</th><th>Mã tài sản</th><th>Tên tài sản</th><th>Số serial</th><th>ĐVT</th><th>SL</th><th>Tình trạng</th><th>${rec.kind !== 'issue' ? 'Người giữ trước' : 'Ghi chú'}</th></tr></thead><tbody>${rows}</tbody></table>
  ${rec.note ? `<p>Ghi chú: ${h(rec.note)}</p>` : ''}
  ${termsHtml(t)}<p>${h(fill(t.closing, vars))}</p>
  ${signs(t, [rec.fromName, rec.toName, rec.approverName])}`;
  openDoc(rec.no, body);
}

export function printDisposal(rec) {
  const t = tpl('dispose');
  const vars = { ngayChu: ngayChu(rec.date), congTy: state.settings.company, soLuong: rec.items.length, soQD: rec.decisionNo || '……', hinhThuc: rec.method, lyDo: rec.reason || '' };
  const rows = rec.items.map((it, i) => `<tr><td class="c">${i + 1}</td><td>${h(it.code)}</td><td>${h(it.name)}</td><td>${h(it.serial)}</td><td class="c">${h(it.unit)}</td><td>${h(STATUS[it.prevStatus] || '')}</td></tr>`).join('');
  const body = `${header(rec.no)}<div class="date">${h(state.settings.city)}, ${ngayChu(rec.date)}</div><h1>${h(t.title)}</h1>
  <p>${h(fill(t.intro, vars))}</p><p>${h(fill(t.tableIntro, vars))}</p>
  <table><thead><tr><th>STT</th><th>Mã tài sản</th><th>Tên tài sản</th><th>Số serial</th><th>ĐVT</th><th>Tình trạng trước thanh lý</th></tr></thead><tbody>${rows}</tbody></table>
  ${rec.note ? `<p>Ghi chú: ${h(rec.note)}</p>` : ''}${termsHtml(t)}<p>${h(fill(t.closing, vars))}</p>
  ${signs(t, [rec.by, '', rec.approverName])}`;
  openDoc(rec.no, body);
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
