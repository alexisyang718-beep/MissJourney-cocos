"""
按 20关棋盘编辑表.xlsx 回写指定关卡 JSON
用法：
    python3 .scripts/apply_board_edit.py 1          # 回写第 1 关
    python3 .scripts/apply_board_edit.py 1 5 17     # 回写第 1, 5, 17 关
    python3 .scripts/apply_board_edit.py all        # 回写全部 20 关

回写规则：
- 读取 sheet 元信息区的 rows/cols/layers
- 解析每层网格，单元格 1 / 2 / 3 = 该位置 1/2/3 张 tile
- type 分配策略：
    1) 保留原 JSON 的 type 总池数量（如 {'snowflake':9, 'chili':6, ...}）
    2) 用 seeded random 重新打乱后按"layer 升序 → row 升序 → col 升序"分配
    3) 自动备份原 JSON 到 .bak
"""
import json
import os
import random
import shutil
import sys
from collections import Counter, defaultdict

import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX = os.path.join(ROOT, '20关棋盘编辑表.xlsx')
LEVELS_DIR = os.path.join(ROOT, 'assets', 'resources', 'config', 'levels')

CHAP = {1: '法国', 2: '法国', 3: '法国',
        4: '阿根廷', 5: '阿根廷', 6: '阿根廷', 7: '阿根廷', 8: '阿根廷',
        9: '瑞典', 10: '瑞典', 11: '瑞典', 12: '瑞典', 13: '瑞典', 14: '瑞典',
        15: '美国', 16: '美国', 17: '美国', 18: '美国', 19: '美国', 20: '美国'}


def parse_sheet(ws):
    """从 sheet 解析 rows/cols/layers + 每层 (row, col, count) 列表"""
    # 元信息（R2~R10 固定布局）
    meta = {}
    for r in range(2, 11):
        label = ws.cell(row=r, column=1).value
        value = ws.cell(row=r, column=2).value
        if label and value is not None:
            meta[str(label).strip()] = value

    rows = int(meta.get('rows', 0))
    cols = int(meta.get('cols', 0))
    layers = int(meta.get('layers', 0))

    # 扫描所有"Layer N" 标题行，定位每层网格
    layer_grids = {}
    cur_row = 1
    max_row = ws.max_row
    while cur_row <= max_row:
        label = ws.cell(row=cur_row, column=1).value
        if label and isinstance(label, str) and label.startswith('Layer '):
            # 提取 layer 编号
            try:
                layer = int(label.split()[1])
            except (IndexError, ValueError):
                cur_row += 1
                continue
            # 下一行 = "row\col" 列号 header，再下一行起 = rows 行数据
            grid_start = cur_row + 2
            tile_positions = []  # (row, col, count)
            for grid_r in range(rows):
                for grid_c in range(cols):
                    cell_v = ws.cell(row=grid_start + grid_r, column=grid_c + 2).value
                    if cell_v is None or str(cell_v).strip() == '':
                        continue
                    try:
                        n = int(cell_v)
                    except (TypeError, ValueError):
                        continue
                    if n > 0:
                        tile_positions.append((grid_r, grid_c, n))
            layer_grids[layer] = tile_positions
            cur_row = grid_start + rows
        else:
            cur_row += 1

    return rows, cols, layers, layer_grids


def rewrite_level(lv, seed=20260531):
    chapter = CHAP.get(lv, '?')
    sheet_name = f'第{lv:02d}关·{chapter}'
    json_file = os.path.join(LEVELS_DIR, f'level-{lv:03d}.json')

    wb = openpyxl.load_workbook(XLSX, data_only=True)
    if sheet_name not in wb.sheetnames:
        print(f'❌ sheet {sheet_name} 不存在')
        return False
    ws = wb[sheet_name]

    rows, cols, layers, layer_grids = parse_sheet(ws)
    # v3: 自动用实际网格层数覆盖元信息（避免用户改了网格但忘了改元信息行）
    actual_layers = max(layer_grids.keys()) + 1 if layer_grids else layers
    if actual_layers != layers:
        print(f'  ⚠️ 元信息 layers={layers}，实际网格 layers={actual_layers} → 自动用实际值')
        layers = actual_layers
    print(f'\n=== 第 {lv} 关 · {chapter} ===')
    print(f'  rows={rows} cols={cols} layers={layers}')

    # 统计新布局每层张数
    total_new = 0
    for L in sorted(layer_grids):
        n = sum(cnt for (_, _, cnt) in layer_grids[L])
        print(f'  Layer {L}: {n} 张')
        total_new += n
    print(f'  总数：{total_new}')

    # 读原 JSON 拿 type 池
    if not os.path.exists(json_file):
        print(f'❌ {json_file} 不存在')
        return False
    d = json.load(open(json_file, encoding='utf-8'))
    orig_tiles = d.get('tiles', [])
    # 只统计整数坐标 tile 的 type（小数坐标是运行时机制注入）
    orig_int_tiles = [t for t in orig_tiles if isinstance(t['row'], int) and isinstance(t['col'], int)]
    orig_types = [t['type'] for t in orig_int_tiles]
    orig_type_count = Counter(orig_types)
    # v2: 若旧池存在不是 3 倍数的 type（之前回写裁剪损坏），自动从 git HEAD 重置
    bad_types = [(tt, n) for tt, n in orig_type_count.items() if n % 3 != 0]
    if bad_types:
        import subprocess
        print(f'  ⚠️ 检测到 type 池损坏（非 3 倍数）：{bad_types}')
        try:
            r = subprocess.run(
                ['git', 'show', f'HEAD:assets/resources/config/levels/level-{lv:03d}.json'],
                capture_output=True, text=True, check=True,
            )
            head_d = json.loads(r.stdout)
            head_int_tiles = [t for t in head_d.get('tiles', [])
                              if isinstance(t['row'], int) and isinstance(t['col'], int)]
            head_pool = [t['type'] for t in head_int_tiles]
            print(f'  ↻ 从 git HEAD 重置 type 池：{dict(Counter(head_pool))}')
            orig_types = head_pool
            orig_type_count = Counter(orig_types)
        except Exception as e:
            print(f'  ❌ 回滚失败：{e}（继续用当前池）')
    print(f'  原 type 池：{dict(orig_type_count)}（{len(orig_types)} 张）')

    # type 池数量与新布局对齐
    if len(orig_types) != total_new:
        diff = total_new - len(orig_types)
        if diff > 0:
            # 新布局多出 → 用原 type 中频次最高者按比例补
            print(f'  ⚠️ 新布局多 {diff} 张，按原比例补充')
            sorted_types = sorted(orig_type_count.items(), key=lambda kv: -kv[1])
            i = 0
            while diff > 0:
                tt, _ = sorted_types[i % len(sorted_types)]
                orig_types.append(tt)
                diff -= 1
                i += 1
        else:
            # 新布局少 → 每次从频次最高的 type 中砍掉 3 张（保持每 type 是 3 倍数 = 三消可行）
            cut = -diff
            if cut % 3 != 0:
                print(f'  ❌ 裁剪量 {cut} 不是 3 倍数，回退到随机裁剪（可能产生非三消 type）')
                rng_cut = random.Random(seed)
                while diff < 0:
                    idx = rng_cut.randrange(len(orig_types))
                    orig_types.pop(idx)
                    diff += 1
            else:
                print(f'  ⚠️ 新布局少 {cut} 张，按 3 张一组同 type 裁剪')
                for _ in range(cut // 3):
                    # 选当前频次最高的 type（且 ≥ 6 张，砍后还剩 ≥ 3 张能三消）
                    candidates = [(tt, n) for tt, n in orig_type_count.items() if n >= 6]
                    if not candidates:
                        # fallback：找仍 ≥ 3 的
                        candidates = [(tt, n) for tt, n in orig_type_count.items() if n >= 3]
                    candidates.sort(key=lambda kv: -kv[1])
                    tt = candidates[0][0]
                    # 删除 orig_types 中 3 张该 type
                    removed = 0
                    for i in range(len(orig_types) - 1, -1, -1):
                        if orig_types[i] == tt:
                            orig_types.pop(i)
                            removed += 1
                            if removed == 3:
                                break
                    orig_type_count[tt] -= 3
                diff = 0

    assert len(orig_types) == total_new, f'type 池数量对不上：{len(orig_types)} vs {total_new}'

    # 打乱 type 池
    rng = random.Random(seed + lv)
    rng.shuffle(orig_types)

    # 生成新 tile 列表（layer 升序 → row 升序 → col 升序）
    new_positions = []
    for L in sorted(layer_grids):
        for (rr, cc, cnt) in sorted(layer_grids[L]):
            for _ in range(cnt):
                new_positions.append((L, rr, cc))

    new_tiles = []
    for idx, (L, rr, cc) in enumerate(new_positions):
        new_tiles.append({
            'id': f'L{lv:03d}_T{idx + 1:03d}',
            'type': orig_types[idx],
            'row': rr,
            'col': cc,
            'layer': L,
        })

    # 保留原本的小数坐标 tile（运行时机制 placeholder，如果原 JSON 有）
    float_tiles = [t for t in orig_tiles if not (isinstance(t['row'], int) and isinstance(t['col'], int))]
    if float_tiles:
        print(f'  保留 {len(float_tiles)} 张小数坐标 tile')
        new_tiles.extend(float_tiles)

    # 校验每 type 是否 3 倍数（必要条件）
    new_type_count = Counter(t['type'] for t in new_tiles)
    bad = [(tt, n) for tt, n in new_type_count.items() if n % 3 != 0]
    if bad:
        print(f'  ⚠️ 警告：以下 type 不是 3 倍数（无法三消）：{bad}')

    # 校验每层 type 分布
    by_layer = defaultdict(list)
    for t in new_tiles:
        if isinstance(t['row'], int):
            by_layer[t['layer']].append(t['type'])
    for L in sorted(by_layer):
        print(f'  Layer {L} type: {dict(Counter(by_layer[L]))}')

    # 写回
    d['rows'] = rows
    d['cols'] = cols
    d['layers'] = layers
    d['tiles'] = new_tiles

    bak_file = json_file + '.bak'
    shutil.copy(json_file, bak_file)
    with open(json_file, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
    print(f'  ✅ 已写入 {json_file}（备份 .bak）')
    return True


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return
    args = sys.argv[1:]
    if args == ['all']:
        targets = list(range(1, 21))
    else:
        targets = [int(x) for x in args]
    for lv in targets:
        rewrite_level(lv)


if __name__ == '__main__':
    main()
