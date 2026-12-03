"""Build the illustrated BOM from the published assembly and official inventory.
Run here with numpy/Pillow. For the boxed tool, supply LEGO's 6240515 JPEG:
https://www.lego.com/cdn/product-assets/element.img.lod5photo.192x192/6240515.jpg
Images from LDraw geometry are attributed via ATTRIBUTION.md.
"""
import argparse
import bisect
import collections
import csv
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageChops

HERE = Path(__file__).resolve().parent
TILE = 88
COLS = 12
SEPARATOR = '6240515'
P = np.array([[.80, 0, -.60], [.29, .875, .383], [.524, -.48, .70]])
P /= np.linalg.norm(P, axis=1)[:, None]
BG = (251, 252, 248)


def picture(shapes, verts, palette):
    points = np.concatenate([verts[key] for key, _ in shapes])
    colors = np.concatenate([np.tile(palette[str(c)], (len(verts[k]), 1)) for k, c in shapes])
    projected = (points @ P.T)
    xy = projected[..., :2]
    low, high = xy.min((0, 1)), xy.max((0, 1))
    xy = (xy - (high + low) / 2) * ((TILE - 12) * 2 / max(high - low)) + TILE
    normals = np.cross(projected[:, 1] - projected[:, 0], projected[:, 2] - projected[:, 0])
    normals /= np.maximum(1e-9, np.linalg.norm(normals, axis=1))[:, None]
    direction = np.array([-.46, -.63, .62])
    light = (normals @ direction) * np.where(normals[:, 2] < 0, -1, 1)
    shade = .62 + .39 * np.maximum(0, light)
    rgb = (colors[:, 0].astype(int)[:, None] >> np.array([16, 8, 0])) & 255
    # Preserve dark-part detail and show embossed/rounded surfaces at small size.
    rgb = (rgb * shade[:, None] + np.maximum(0, light[:, None]) * np.where(rgb.max(1)[:, None] < 75, 32, 11))
    rgb = np.clip(rgb * colors[:, 2, None] + (1 - colors[:, 2, None]) * np.array(BG), 0, 255).astype(int)
    pic = Image.new('RGB', (TILE * 2, TILE * 2), BG)
    draw = ImageDraw.Draw(pic)
    for i in np.argsort(projected[..., 2].mean(1)):
        draw.polygon(list(map(tuple, xy[i])), fill=tuple(rgb[i]))
    return pic.resize((TILE, TILE), Image.Resampling.LANCZOS)


def main(photo):
    model = json.loads((HERE / 'assembly.json').read_text())
    raw = (HERE / 'geometry.bin').read_bytes()
    verts = {k: np.frombuffer(raw, dtype='<f4', offset=off*4, count=n).reshape(-1, 3, 3)
             for k, (off, n) in model['meshes'].items()}
    with (HERE / 'bom.csv').open(encoding='utf-8-sig', newline='') as f:
        official = [(r[0], int(r[1]), int(r[2])) for r in list(csv.reader(f))[1:]]
    cases = collections.defaultdict(collections.Counter)
    shape_by_element = {}
    for _, step, ident, _, _, shapes in model['parts']:
        element = str(ident)
        cases[element][bisect.bisect_right(model['bagStart'], step)] += 1
        shape_by_element.setdefault(element, shapes)
        assert shape_by_element[element] == shapes
    assert set(cases) | {SEPARATOR} == {i for i, _, _ in official}
    sprite = Image.new('RGB', (TILE * COLS, TILE * ((len(official) + COLS - 1) // COLS)), BG)
    rows = []
    for idx, (element, qty, page) in enumerate(official):
        bags = [[k, v] for k, v in sorted(cases[element].items())]
        assert sum(v for _, v in bags) == qty - (1 if element == SEPARATOR else 0)
        if element == SEPARATOR:
            sep = Image.open(photo).convert('RGB')
            diff = ImageChops.difference(sep, Image.new('RGB', sep.size, sep.getpixel((0, 0)))).convert('L')
            box = diff.point(lambda n: 255 if n > 20 else 0).getbbox()
            if box:
                sep = sep.crop(box)
            sep.thumbnail((TILE - 13, TILE - 13), Image.Resampling.LANCZOS)
            pic = Image.new('RGB', (TILE, TILE), BG)
            pic.paste(sep, ((TILE - sep.width) // 2, (TILE - sep.height) // 2))
        else:
            pic = picture(shape_by_element[element], verts, model['palette'])
        assert pic.getextrema() != tuple((x, x) for x in BG)
        sprite.paste(pic, (idx % COLS * TILE, idx // COLS * TILE))
        rows.append(dict(element=element, quantity=qty, page=page, bags=bags, tile=idx))
    sums = [sum(v for r in rows for b, v in r['bags'] if b == k) for k in range(1, 9)]
    assert sums == [124, 94, 77, 126, 167, 137, 182, 107]
    assert sum(r['quantity'] for r in rows) == 1015
    sprite.save(HERE / 'bom-thumbs.webp', quality=84, method=6)
    (HERE / 'bom-by-bag.json').write_text(json.dumps(dict(columns=COLS, bagTotals=sums, rows=rows), separators=(',', ':'))+'\n')
    with (HERE / 'bom-by-bag.csv').open('w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['LEGO官方元素號', '總數', *['第%d袋'%b for b in range(1,9)], '隨盒拆件器（不列入組裝袋）', '官方料表頁碼'])
        for r in rows:
            bags = dict(r['bags'])
            w.writerow([r['element'], r['quantity'], *[bags.get(b, 0) for b in range(1, 9)], int(r['element']==SEPARATOR), r['page']])
    print(len(rows), sums, sprite.size)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('separator_jpg', type=Path)
    main(parser.parse_args().separator_jpg)
