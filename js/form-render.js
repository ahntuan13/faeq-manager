// Renders the ISO Excel forms (layout generated from the original .xlsx in forms-data.js) as printable A4 pages,
// with app data written into specific cells. Column widths, row heights, merges, borders, fills and fonts follow the Excel file.
import { FORMS } from './forms-data.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colName = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const HA = { left: 'flex-start', center: 'center', right: 'flex-end', centerContinuous: 'center', justify: 'flex-start', fill: 'flex-start', distributed: 'center' };
const VA = { top: 'flex-start', center: 'center', bottom: 'flex-end', justify: 'center', distributed: 'center' };

function css(st) {
  const o = [];
  if (st.ff) o.push(`font-family:'${st.ff}',Calibri,Carlito,Arial,sans-serif`);
  if (st.fs) o.push(`font-size:${st.fs}pt`);
  if (st.fw) o.push('font-weight:bold');
  if (st.fi) o.push('font-style:italic');
  if (st.fu) o.push('text-decoration:underline');
  if (st.fc) o.push(`color:${st.fc}`);
  if (st.bg) o.push(`background:${st.bg}`);
  const b = st.bd || {};
  if (b.t) o.push(`border-top:${b.t}`);
  if (b.b) o.push(`border-bottom:${b.b}`);
  if (b.l) o.push(`border-left:${b.l}`);
  if (b.r) o.push(`border-right:${b.r}`);
  return o.join(';');
}

/**
 * values: { 'F13': 'text', ... } — cell address → text written into that cell (replaces the Excel value/formula)
 * opts.dupRow / opts.extraRows: insert extra copies of row dupRow after it (table forms with more lines than the template)
 * opts.option: caption of the option button to show as selected
 */
export function renderSheet(key, values = {}, opts = {}) {
  const F = FORMS[key];
  let rows = [...F.rows];
  let cells = F.cells.map(c => ({ ...c }));
  const extra = opts.extraRows || 0;
  if (extra > 0 && opts.dupRow) {
    const d = opts.dupRow;
    const tpl = cells.filter(c => c.r === d);
    cells = cells.map(c => (c.r > d ? { ...c, r: c.r + extra } : c));
    for (let k = 1; k <= extra; k++) tpl.forEach(c => cells.push({ ...c, r: d + k, t: '' }));
    rows.splice(d, 0, ...Array(extra).fill(rows[d - 1]));
  }
  const nCols = F.cols.length;
  const byPos = new Map(cells.map(c => [c.r + ':' + c.c, c]));
  const covered = new Set();
  cells.forEach(c => { if (c.rs || c.cs) for (let r = c.r; r < c.r + (c.rs || 1); r++) for (let k = c.c; k < c.c + (c.cs || 1); k++) if (r !== c.r || k !== c.c) covered.add(r + ':' + k); });
  // Excel lets text spill into an empty neighbour but clips it when the neighbour has content
  const textOf = (r, c) => { const cell = byPos.get(r + ':' + c); if (!cell) return ''; const a = colName(c) + r; return Object.prototype.hasOwnProperty.call(values, a) ? String(values[a] ?? '') : (cell.fx ? '' : cell.t || ''); };
  const W = F.cols.reduce((a, b) => a + b, 0);
  const H = rows.reduce((a, b) => a + b, 0);
  let html = `<table class="xl" style="width:${W}px"><colgroup>${F.cols.map(w => `<col style="width:${w}px">`).join('')}</colgroup><tbody>`;
  for (let r = 1; r <= rows.length; r++) {
    if (!rows[r - 1]) continue;
    html += `<tr style="height:${rows[r - 1]}px">`;
    for (let c = 1; c <= nCols; c++) {
      const pos = r + ':' + c;
      if (covered.has(pos) || !F.cols[c - 1]) continue;
      const cell = byPos.get(pos);
      if (!cell) { html += '<td></td>'; continue; }
      const st = F.styles[cell.s] || {};
      const addr = colName(c) + r;
      let text = Object.prototype.hasOwnProperty.call(values, addr) ? values[addr] : (cell.fx ? '' : cell.t || '');
      text = esc(text).replace(/\n/g, '<br>');
      const span = `${cell.rs ? ` rowspan="${cell.rs}"` : ''}${cell.cs ? ` colspan="${cell.cs}"` : ''}`;
      // spill like Excel: across empty neighbours, stop at the first neighbour with content
      let spill = '';
      if (text && !st.wr) {
        const own = F.cols.slice(c - 1, c - 1 + (cell.cs || 1)).reduce((a, b) => a + b, 0);
        const ha = st.ha || 'left';
        if (ha === 'left' || ha === 'general' || !st.ha) {
          let w = own, k = c + (cell.cs || 1);
          while (k <= nCols && !covered.has(r + ':' + k) && !textOf(r, k)) { w += F.cols[k - 1]; k++; }
          spill = `;width:${w - 4}px;overflow:hidden`;
        } else if (ha === 'right') {
          let w = own, k = c - 1;
          while (k >= 1 && !covered.has(r + ':' + k) && !textOf(r, k)) { w += F.cols[k - 1]; k--; }
          spill = `;width:${w - 4}px;margin-left:${own - w}px;overflow:hidden`;
        }
      }
      const inner = text ? (st.wr
        ? `<div class="w" style="text-align:${st.ha === 'centerContinuous' ? 'center' : st.ha || 'left'};justify-content:${VA[st.va] || 'flex-end'}${st.in ? `;padding-left:${st.in * 9}px` : ''}">${text}</div>`
        : `<div class="x" style="justify-content:${HA[st.ha] || (/^-?[\d.,]+$/.test(text) ? 'flex-end' : 'flex-start')};align-items:${VA[st.va] || 'flex-end'}${st.in ? `;padding-left:${st.in * 9}px` : ''}${spill}">${text}</div>`) : '';
      html += `<td${span} style="${css(st)}">${inner}</td>`;
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  // option buttons (ActiveX in the Excel file), anchored by col/row + pixel offsets
  const cx = i => F.cols.slice(0, i).reduce((a, b) => a + b, 0);
  const ry = i => rows.slice(0, i).reduce((a, b) => a + b, 0);
  const ctrls = (F.controls || []).map(k => {
    const [c1, o1, r1, p1, c2, o2, r2, p2] = k.anchor;
    const x = cx(c1) + o1, y = ry(r1) + p1, w = cx(c2) + o2 - x, hgt = ry(r2) + p2 - y;
    const on = opts.option && opts.option === k.caption;
    return `<div class="opt" style="left:${x}px;top:${y}px;width:${Math.max(w, 60)}px;height:${hgt}px"><span class="rb${on ? ' on' : ''}"></span>${esc(k.caption)}</div>`;
  }).join('');
  return { html: `<div class="xlw" style="width:${W}px;height:${H}px">${html}${ctrls}</div>`, W, H };
}

/* A4 pages with Excel margins, fit-to-page scaling, header logos and footer text */
export function pages(key, sheets) {
  const F = FORMS[key];
  const land = F.page.orientation === 'landscape';
  const pw = land ? 1122.5 : 793.7, ph = land ? 793.7 : 1122.5;
  const m = F.page.margins;
  const ml = m.left * 96, mr = m.right * 96, mt = m.top * 96, mb = m.bottom * 96;
  const n = sheets.length;
  return sheets.map((s, i) => {
    const aw = pw - ml - mr, ah = ph - mt - mb;
    const z = Math.min(1, aw / s.W, ah / s.H);
    const left = F.page.center ? ml + (aw - s.W * z) / 2 : ml;
    const hi = F.headerImages || {};
    const head = Object.entries(hi).map(([k, im]) => `<img class="hdr" src="${new URL(im.src, location.href).href}" style="${k === 'LH' ? `left:${ml}px` : `right:${mr}px`};top:${m.header * 96}px;width:${im.w * 4 / 3}px;height:${im.h * 4 / 3}px" alt="">`).join('');
    const foot = `<div class="ftr" style="left:${ml}px;right:${mr}px;bottom:${m.footer * 96}px"><span>${esc(F.footer.l || '')}</span><span>${F.footer.r ? esc(F.footer.r.replace('{p}', i + 1).replace('{n}', n)) : ''}</span></div>`;
    return `<div class="pg" style="width:${pw}px;height:${ph}px">${head}<div class="pc" style="left:${left}px;top:${mt}px;transform:scale(${z.toFixed(4)})">${s.html}</div>${foot}</div>`;
  }).join('');
}

export const FORM_CSS = `
*{box-sizing:border-box}
body{margin:0;background:#e9e9ef;font-family:Calibri,Carlito,Arial,sans-serif;color:#000}
.pg{position:relative;background:#fff;margin:16px auto;box-shadow:0 2px 12px rgba(0,0,0,.18);overflow:hidden;page-break-after:always;break-after:page}
.pg:last-child{page-break-after:auto;break-after:auto}
.pc{position:absolute;transform-origin:0 0}
.hdr{position:absolute;object-fit:contain}
.ftr{position:absolute;display:flex;justify-content:space-between;font-family:'Times New Roman',Times,serif;font-size:9pt}
.xlw{position:relative}
table.xl{border-collapse:collapse;table-layout:fixed;font-family:Calibri,Carlito,Arial,sans-serif;font-size:11pt}
table.xl td{padding:0 2px;overflow:visible;white-space:nowrap;vertical-align:bottom;position:relative}
table.xl td .x{display:flex;height:100%;width:100%;white-space:pre;position:relative;z-index:1}
table.xl td .x>*{flex:none}
table.xl td .w{display:flex;flex-direction:column;height:100%;white-space:normal;word-break:break-word;line-height:1.15}
.opt{position:absolute;display:flex;align-items:center;gap:5px;font-family:Arial,sans-serif;font-size:9.5pt;white-space:nowrap}
.rb{width:12px;height:12px;border:1px solid #333;border-radius:50%;display:inline-block;position:relative;background:#fff;flex:none}
.rb.on::after{content:"";position:absolute;inset:2.5px;border-radius:50%;background:#000}
.toolbar{position:fixed;top:8px;right:8px;font-family:system-ui;font-size:13px;z-index:9;background:#fff;padding:6px 10px;border-radius:10px;box-shadow:0 2px 8px rgba(0,0,0,.15)}
.toolbar button{padding:6px 14px;border-radius:8px;border:0;background:#6D54E0;color:#fff;cursor:pointer}
@media print{body{background:#fff}.pg{margin:0;box-shadow:none}.toolbar{display:none}}
`;
export const pageCss = key => `@page{size:A4 ${FORMS[key].page.orientation === 'landscape' ? 'landscape' : 'portrait'};margin:0}`;
