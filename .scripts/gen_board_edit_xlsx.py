"""
生成 20关棋盘编辑表.xlsx
- 一关一个 sheet
- 每层一个网格，单元格 1=有tile / 空=无
- 顶部元信息（rows/cols/layers/...）和 tile type 池只读
- README sheet 说明编辑规则
"""
import json
import os
from collections import defaultdict, Counter

import openpyxl
from openpyxl.styles import PatternFill, Font, Alignment, Border, Side
from openpyxl.formatting.rule import CellIsRule
from openpyxl.utils import get_column_letter

LEVELS_DIR = 'assets/resources/config/levels'
OUT = '20关棋盘编辑表.xlsx'

CHAP = {1: '法国', 2: '法国', 3: '法国',
        4: '阿根廷', 5: '阿根廷', 6: '阿根廷', 7: '阿根廷', 8: '阿根廷',
        9: '瑞典', 10: '瑞典', 11: '瑞典', 12: '瑞典', 13: '瑞典', 14: '瑞典',
        15: '美国', 16: '美国', 17: '美国', 18: '美国', 19: '美国', 20: '美国'}

# ====== 样式 ======
TITLE_FONT = Font(name='Microsoft YaHei', size=14, bold=True, color='FFFFFF')
TITLE_FILL = PatternFill('solid', fgColor='4F81BD')
META_LABEL_FONT = Font(name='Microsoft YaHei', size=10, bold=True)
META_LABEL_FILL = PatternFill('solid', fgColor='DBE5F1')
META_VALUE_FONT = Font(name='Microsoft YaHei', size=10)
META_VALUE_FILL = PatternFill('solid', fgColor='F2F2F2')
LAYER_HDR_FONT = Font(name='Microsoft YaHei', size=11, bold=True, color='FFFFFF')
LAYER_HDR_FILL = PatternFill('solid', fgColor='9BBB59')
GRID_HDR_FONT = Font(name='Microsoft YaHei', size=9, bold=True, color='595959')
GRID_HDR_FILL = PatternFill('solid', fgColor='E7E6E6')
EDIT_FONT = Font(name='Microsoft YaHei', size=10, color='1F497D', bold=True)
THIN_BORDER = Border(
    left=Side(style='thin', color='BFBFBF'),
    right=Side(style='thin', color='BFBFBF'),
    top=Side(style='thin', color='BFBFBF'),
    bottom=Side(style='thin', color='BFBFBF'),
)
CENTER = Alignment(horizontal='center', vertical='center')


def build_readme(wb):
    ws = wb.active
    ws.title = '_README'
    ws.column_dimensions['A'].width = 90
    text = """
20 关棋盘编辑表 — 使用说明

【文件用途】
    每个 sheet 对应一个关卡（共 20 个 + 本说明 sheet）
    可视化展示每层 (layer) 的 tile 分布，并允许你直接编辑

【编辑方式】
    1) 每层有一个网格表格，行 = row，列 = col
       - 单元格填 1  → 该位置有 1 张 tile
       - 单元格留空 → 该位置无 tile
       - 单元格填 2/3/4 → 同位置叠 N 张（少见，仅小猪/金色 cover quad）
    2) 改完保存，告诉 AI：「按 20关棋盘编辑表 回写所有关卡 JSON」即可

【type 回写规则】
    - 新位置原本有 tile → 保留原 type
    - 新增位置（旧 JSON 没有）→ 从该层旧 tile 中随机抽 type
    - 删除位置 → 直接丢弃，剩余 tile 重新分配 id

【元信息区只读】
    顶部蓝灰色块 (rows / cols / layers / 难度机制 等) 不要改
    要改 rows/cols/layers，请在 20关设计-part1.xlsx 主表改后重生成

【小数坐标提示】
    某些层底部会显示「小数坐标 (2.5, 2.5)×4」
    这是运行时机制注入（golden tile 覆盖位等），原 JSON 数据里就有
    回写脚本会保留这些 tile，不要在网格里去模拟它们

【注意事项】
    - 不要改 sheet 名（脚本依靠 sheet 名定位关卡 ID）
    - 不要插入/删除行列，破坏布局会导致回写失败
    - 网格外的单元格请保持空白
    """
    for i, line in enumerate(text.strip().split('\n'), start=1):
        ws.cell(row=i, column=1, value=line)


def build_level_sheet(wb, lv):
    fpath = os.path.join(LEVELS_DIR, f'level-{lv:03d}.json')
    if not os.path.exists(fpath):
        return None
    d = json.load(open(fpath))
    rows = d.get('rows', 0)
    cols = d.get('cols', 0)
    layers = d.get('layers', 0)
    tiles = d.get('tiles', [])
    mech = d.get('mechanics') or {}
    chapter = CHAP.get(lv, '?')
    sheet_name = f'第{lv:02d}关·{chapter}'
    ws = wb.create_sheet(sheet_name)

    ws.column_dimensions['A'].width = 9
    for c in range(1, cols + 2):
        ws.column_dimensions[get_column_letter(c + 1)].width = 4

    r = 1
    # 标题
    title = ws.cell(row=r, column=1, value=f'第 {lv} 关 · {chapter}')
    title.font = TITLE_FONT
    title.fill = TITLE_FILL
    title.alignment = CENTER
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=cols + 2)
    ws.row_dimensions[r].height = 22
    r += 1

    # 元信息
    meta_pairs = [
        ('关卡 ID', d.get('id', '')),
        ('rows', rows),
        ('cols', cols),
        ('layers', layers),
        ('tile 总数', len(tiles)),
        ('tileBase', d.get('tileBase', '')),
        ('slotCapacity', d.get('slotCapacity', '')),
        ('背景图', d.get('background', '')),
        ('难度机制', ', '.join(mech.keys()) if mech else '无'),
    ]
    for label, value in meta_pairs:
        c1 = ws.cell(row=r, column=1, value=label)
        c1.font = META_LABEL_FONT
        c1.fill = META_LABEL_FILL
        c1.alignment = CENTER
        c2 = ws.cell(row=r, column=2, value=str(value))
        c2.font = META_VALUE_FONT
        c2.fill = META_VALUE_FILL
        c2.alignment = Alignment(horizontal='left', vertical='center')
        ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=cols + 2)
        r += 1
    r += 1

    # 按 layer 分组
    by_layer = defaultdict(list)
    float_by_layer = defaultdict(list)
    for t in tiles:
        if isinstance(t['row'], int) and isinstance(t['col'], int):
            by_layer[t['layer']].append(t)
        else:
            float_by_layer[t['layer']].append(t)

    all_layers = sorted(set([*by_layer.keys(), *float_by_layer.keys()]))
    for layer in all_layers:
        layer_tiles = by_layer.get(layer, [])
        layer_label = '最底层' if layer == 0 else ('最表面' if layer == layers - 1 else '中间层')
        total_n = len(layer_tiles) + len(float_by_layer.get(layer, []))
        hdr = ws.cell(row=r, column=1,
                      value=f'Layer {layer} （{layer_label}） — {total_n} 张')
        hdr.font = LAYER_HDR_FONT
        hdr.fill = LAYER_HDR_FILL
        hdr.alignment = CENTER
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=cols + 2)
        ws.row_dimensions[r].height = 18
        r += 1

        # 列号 header
        h0 = ws.cell(row=r, column=1, value='row\\col')
        h0.font = GRID_HDR_FONT
        h0.fill = GRID_HDR_FILL
        h0.alignment = CENTER
        h0.border = THIN_BORDER
        for c in range(cols):
            cell = ws.cell(row=r, column=c + 2, value=c)
            cell.font = GRID_HDR_FONT
            cell.fill = GRID_HDR_FILL
            cell.alignment = CENTER
            cell.border = THIN_BORDER
        r += 1

        # 计数同坐标 tile
        cgrid = defaultdict(int)
        for t in layer_tiles:
            cgrid[(t['row'], t['col'])] += 1

        grid_start_row = r
        for rr in range(rows):
            label = ws.cell(row=r, column=1, value=rr)
            label.font = GRID_HDR_FONT
            label.fill = GRID_HDR_FILL
            label.alignment = CENTER
            label.border = THIN_BORDER
            for c in range(cols):
                cell = ws.cell(row=r, column=c + 2)
                n = cgrid.get((rr, c), 0)
                if n > 0:
                    cell.value = n
                    cell.font = EDIT_FONT
                cell.alignment = CENTER
                cell.border = THIN_BORDER
            r += 1
        grid_end_row = r - 1

        # 条件格式：>=1 涂蓝
        grid_range = f'{get_column_letter(2)}{grid_start_row}:{get_column_letter(cols + 1)}{grid_end_row}'
        ws.conditional_formatting.add(
            grid_range,
            CellIsRule(
                operator='greaterThanOrEqual', formula=['1'],
                fill=PatternFill('solid', fgColor='4F81BD'),
                font=Font(color='FFFFFF', bold=True),
            ),
        )

        # 小数坐标提示
        floats = float_by_layer.get(layer, [])
        if floats:
            fc = Counter((t['row'], t['col']) for t in floats)
            fc_str = ', '.join(
                f'({rr},{cc})×{n}' if n > 1 else f'({rr},{cc})'
                for (rr, cc), n in sorted(fc.items())
            )
            ws.cell(row=r, column=1, value='小数坐标').font = META_LABEL_FONT
            ws.cell(row=r, column=1).fill = PatternFill('solid', fgColor='FFE699')
            ws.cell(row=r, column=2, value=fc_str).font = META_VALUE_FONT
            ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=cols + 2)
            r += 1

        r += 1

    return ws


def main():
    wb = openpyxl.Workbook()
    build_readme(wb)
    for lv in range(1, 21):
        build_level_sheet(wb, lv)
    wb.save(OUT)
    print(f'已生成: {OUT}')
    print(f'sheets: {wb.sheetnames}')


if __name__ == '__main__':
    main()
