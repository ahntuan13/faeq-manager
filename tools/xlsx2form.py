"""Convert the ISO Excel forms into a layout JSON the web app renders 1:1.

Usage: python3 xlsx2form.py <out.js>
Reads the original forms from /mnt/user-data/uploads (theme, cells, merges, sizes, borders,
fonts, fills, option buttons, header/footer) and writes js/forms-data.js.
"""
import json, re, sys, zipfile, colorsys
import xml.etree.ElementTree as ET
import openpyxl
from openpyxl.utils import get_column_letter as L, column_index_from_string as CI
from openpyxl.styles.colors import COLOR_INDEX

SRC = {
    'issue': ('/mnt/user-data/uploads/de583cec-cap_phat.xlsx', 60, 29),
    'transfer': ('/mnt/user-data/uploads/65fc86fc-luan_chuyen.xlsx', 52, 14),
    'dispose': ('/mnt/user-data/uploads/8463ef5d-thanh_ly.xlsx', 38, 14),
}
NS = {'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}


def theme_colors(path):
    z = zipfile.ZipFile(path)
    x = ET.fromstring(z.read('xl/theme/theme1.xml'))
    cs = x.find('.//a:clrScheme', NS)
    out = {}
    for el in cs:
        tag = el.tag.split('}')[1]
        c = el[0]
        out[tag] = c.get('lastClr') or c.get('val')
    order = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink']
    return [out.get(k, '000000') for k in order]


def tint(hexrgb, t):
    r, g, b = (int(hexrgb[i:i + 2], 16) / 255 for i in (0, 2, 4))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = l * (1 + t) if t < 0 else l * (1 - t) + t
    r, g, b = colorsys.hls_to_rgb(h, max(0, min(1, l)), s)
    return '%02X%02X%02X' % (round(r * 255), round(g * 255), round(b * 255))


def color(c, theme, default=None):
    if c is None:
        return default
    try:
        if c.type == 'rgb' and c.rgb and isinstance(c.rgb, str):
            v = c.rgb[-6:]
            return '#' + v if c.rgb not in ('00000000',) else default
        if c.type == 'theme' and c.theme is not None:
            v = theme[c.theme] if c.theme < len(theme) else '000000'
            if c.tint:
                v = tint(v, c.tint)
            return '#' + v
        if c.type == 'indexed' and c.indexed is not None:
            if c.indexed in (64, 65):
                return default
            return '#' + COLOR_INDEX[c.indexed][-6:]
    except Exception:
        pass
    return default


BORDER = {'thin': '1px solid', 'hair': '1px solid', 'medium': '2px solid', 'thick': '3px solid', 'dashed': '1px dashed',
          'mediumDashed': '2px dashed', 'dotted': '1px dotted', 'double': '3px double', 'dashDot': '1px dashed',
          'mediumDashDot': '2px dashed', 'dashDotDot': '1px dotted', 'mediumDashDotDot': '2px dotted', 'slantDashDot': '2px dashed'}


def bside(side, theme):
    if side is None or not side.style:
        return None
    return f"{BORDER.get(side.style, '1px solid')} {color(side.color, theme, '#000000')}"


def col_px(w):
    return int(w * 7 + 5) if w else 0


def fmt_value(v, nf):
    import datetime
    if isinstance(v, datetime.datetime):
        if 'mmm' in nf:
            return v.strftime('%d-%b-%y').lstrip('0')
        return v.strftime('%d/%m/%Y')
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return '' if v is None else str(v)


def parse_vml_controls(path, sheet_rel_dir='xl/worksheets/_rels/sheet1.xml.rels'):
    """Option buttons: anchors from vmlDrawing1 + captions from activeX bins."""
    z = zipfile.ZipFile(path)
    names = z.namelist()
    out = []
    vmls = [n for n in names if n.startswith('xl/drawings/vmlDrawing') and n.endswith('.vml')]
    for v in vmls:
        txt = z.read(v).decode('utf8', 'ignore')
        for m in re.finditer(r'<v:shape id="(OptionButton\d+|CheckBox\d+)".*?<x:Anchor>\s*([\d,\s]+)</x:Anchor>', txt, re.S):
            a = [int(x) for x in m.group(2).replace('\n', '').split(',')]
            out.append({'id': m.group(1), 'anchor': a})
    # captions: activeX bins in order
    caps = []
    for n in sorted([n for n in names if re.match(r'xl/activeX/activeX\d+\.bin', n)], key=lambda s: int(re.findall(r'\d+', s)[-1])):
        b = z.read(n)
        s = re.findall(rb'[\x20-\x7e]{3,}', b)
        s = [x.decode() for x in s if x not in (b'Cambria', b'Arial', b'Times New Roman', b'Calibri', b'Tahoma')]
        caps.append(s)
    return out, caps


def header_images(path):
    z = zipfile.ZipFile(path)
    names = z.namelist()
    res = {}
    for v in [n for n in names if n.startswith('xl/drawings/vmlDrawing') and n.endswith('.vml')]:
        txt = z.read(v).decode('utf8', 'ignore')
        rels = v.replace('xl/drawings/', 'xl/drawings/_rels/') + '.rels'
        if rels not in names:
            continue
        rtxt = z.read(rels).decode()
        rmap = dict(re.findall(r'Id="(rId\d+)"[^>]*Target="\.\./media/([^"]+)"', rtxt))
        rmap.update({k: v2 for v2, k in re.findall(r'Target="\.\./media/([^"]+)"[^>]*Id="(rId\d+)"', rtxt)})
        for m in re.finditer(r'<v:shape id="(LH|RH|CH)".*?width:([\d.]+)pt;\s*height:([\d.]+)pt.*?o:relid="(rId\d+)"', txt, re.S):
            res[m.group(1)] = {'file': rmap.get(m.group(4)), 'w': float(m.group(2)), 'h': float(m.group(3))}
    return res


def convert(key, path, max_row, max_col):
    theme = theme_colors(path)
    wb = openpyxl.load_workbook(path, keep_links=False)
    ws = wb.active
    dcw = ws.sheet_format.defaultColWidth or (ws.sheet_format.baseColWidth or 8) + 0.71
    drh = ws.sheet_format.defaultRowHeight or 15
    widths = {}
    for k, d in ws.column_dimensions.items():
        if d.min:
            for c in range(d.min, min(d.max, max_col) + 1):
                widths[c] = 0 if d.hidden else (d.width if d.width else dcw)
    cols = [col_px(widths.get(c, dcw)) for c in range(1, max_col + 1)]
    rows = []
    for r in range(1, max_row + 1):
        d = ws.row_dimensions.get(r)
        if d is not None and d.hidden:
            rows.append(0)
        else:
            ht = d.ht if d is not None and d.ht else drh
            rows.append(round(ht * 4 / 3, 1))
    merged = {}
    covered = set()
    for m in ws.merged_cells.ranges:
        if m.min_row > max_row or m.min_col > max_col:
            continue
        merged[(m.min_row, m.min_col)] = (min(m.max_row, max_row), min(m.max_col, max_col))
        for rr in range(m.min_row, min(m.max_row, max_row) + 1):
            for cc in range(m.min_col, min(m.max_col, max_col) + 1):
                if (rr, cc) != (m.min_row, m.min_col):
                    covered.add((rr, cc))
    cells = []
    for r in range(1, max_row + 1):
        if rows[r - 1] == 0:
            continue
        for c in range(1, max_col + 1):
            if (r, c) in covered or cols[c - 1] == 0:
                continue
            r2, c2 = merged.get((r, c), (r, c))
            cell = ws.cell(r, c)
            st = {}
            f = cell.font
            if f:
                if f.b: st['fw'] = 'bold'
                if f.i: st['fi'] = 1
                if f.u: st['fu'] = 1
                if f.sz: st['fs'] = float(f.sz)
                if f.name: st['ff'] = f.name
                fc = color(f.color, theme)
                if fc and fc.upper() != '#000000': st['fc'] = fc
            fl = cell.fill
            if fl is not None and fl.fill_type == 'solid':
                bg = color(fl.fgColor, theme)
                if bg and bg.upper() not in ('#FFFFFF',): st['bg'] = bg
            al = cell.alignment
            if al:
                if al.horizontal and al.horizontal not in ('general',): st['ha'] = al.horizontal
                if al.vertical: st['va'] = al.vertical
                if al.wrap_text: st['wr'] = 1
                if al.indent: st['in'] = al.indent
            # borders from the edges of the merged area
            top = bside(ws.cell(r, c).border.top, theme) or (bside(ws.cell(r - 1, c).border.bottom, theme) if r > 1 else None)
            left = bside(ws.cell(r, c).border.left, theme) or (bside(ws.cell(r, c - 1).border.right, theme) if c > 1 else None)
            bottom = None
            for cc in range(c, c2 + 1):
                bottom = bside(ws.cell(r2, cc).border.bottom, theme) or bside(ws.cell(r2 + 1, cc).border.top, theme)
                if bottom: break
            right = None
            for rr in range(r, r2 + 1):
                right = bside(ws.cell(rr, c2).border.right, theme) or bside(ws.cell(rr, c2 + 1).border.left, theme)
                if right: break
            if r2 > r and not top:
                pass
            b = {}
            if top: b['t'] = top
            if bottom: b['b'] = bottom
            if left: b['l'] = left
            if right: b['r'] = right
            if b: st['bd'] = b
            v = cell.value
            text = ''
            formula = None
            if isinstance(v, str) and v.startswith('='):
                formula = v
            else:
                text = fmt_value(v, cell.number_format or '')
            if not st and not text and not formula and r2 == r and c2 == c:
                continue
            item = {'a': f'{L(c)}{r}', 'r': r, 'c': c}
            if r2 > r: item['rs'] = r2 - r + 1
            if c2 > c: item['cs'] = c2 - c + 1
            if text: item['t'] = text
            if formula: item['fx'] = formula[:60]
            item['s'] = st
            cells.append(item)
    ps = ws.page_setup
    pm = ws.page_margins
    hf = ws.oddFooter
    footer = {'l': re.sub(r'&"[^"]*"|&\d+|&K[0-9A-F]{6}', '', (hf.left.text or '')).strip() if hf and hf.left else '',
              'r': 'Page {p}/{n}' if hf and hf.right and hf.right.text else ''}
    has_header_img = bool(ws.oddHeader and ws.oddHeader.left and ws.oddHeader.left.text and '&G' in (ws.oddHeader.left.text or ''))
    ctrls, caps = parse_vml_controls(path)
    imgs = header_images(path) if has_header_img else {}
    return {
        'cols': cols, 'rows': rows, 'cells': cells,
        'page': {'orientation': ps.orientation or 'portrait', 'margins': {k: getattr(pm, k) for k in ('left', 'right', 'top', 'bottom', 'header', 'footer')}, 'center': bool(ws.print_options.horizontalCentered)},
        'footer': footer, 'headerImages': imgs, 'controls': ctrls, 'captions': caps,
    }


CAPTIONS = {  # option buttons (ActiveX) — caption per control, read from xl/activeX/*.bin via sheet rels
    'issue': {'OptionButton1': 'PC (Laptop, Desktop)', 'OptionButton2': 'Other Equipment'},
    'transfer': {'OptionButton1': 'Repair', 'OptionButton2': 'Borrow/Return', 'OptionButton3': 'Rotation'},
}

def compact(form, key):
    styles, idx = [], {}
    for c in form['cells']:
        k = json.dumps(c['s'], sort_keys=True)
        if k not in idx:
            idx[k] = len(styles); styles.append(c['s'])
        c['s'] = idx[k]
        del c['a']
    form['styles'] = styles
    form['controls'] = [{**c, 'caption': CAPTIONS.get(key, {}).get(c['id'], '')} for c in form['controls']]
    del form['captions']
    hi = form['headerImages']
    form['headerImages'] = {k: {'src': 'assets/forms/' + ('logo.png' if k == 'LH' else 'iso.png'), 'w': v['w'], 'h': v['h']} for k, v in hi.items()}
    return form

if __name__ == '__main__':
    out = {k: compact(convert(k, *v), k) for k, v in SRC.items()}
    js = '// Sinh tự động từ file Excel ISO gốc bằng tools/xlsx2form.py — không sửa tay.\nexport const FORMS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(sys.argv[1], 'w').write(js)
    for k, v in out.items():
        print(k, 'cols', sum(v['cols']), 'px; rows', round(sum(v['rows'])), 'px;', len(v['cells']), 'cells;', len(v['styles']), 'styles', v['controls'], v['headerImages'], v['footer'])
