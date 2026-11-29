#!/usr/bin/env python3
"""Generate the FABFORM set from the separately verified DJI release."""
import csv, html, json, re, struct
from collections import Counter, defaultdict
from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = root / 'downloads/dji-sky-city'
data = json.loads((source / 'part-placements.json').read_text())
audit = json.loads((source / 'inspection.json').read_text())
glb = (source / 'DJI-Sky-City.glb').read_bytes()
g = json.loads(glb[20:20+struct.unpack_from('<I',glb,12)[0]])
nodes = {int(n['name'].split()[0]):n for n in g['nodes'] if 'mesh' in n}
assert len(nodes)==len(data['parts'])==2749
base_parts, colors, groups = {}, {}, defaultdict(list)
bom = {}
with (source/'BOM.csv').open(encoding='utf-8-sig') as f:
    for row in csv.DictReader(f):
        key = (row['LDraw input file'].split('.')[0], row['LDraw color ID'])
        if 'posed' in row['LDraw input file']:
            key=('76384',row['LDraw color ID'])
        bom[key] = row
seen = Counter()
def rounded(v):
    return [round(x, 7) or 0 for x in v]
for p in data['parts']:
    raw, c = p['part'], str(p['color'])
    pid, cid = 'DJI-'+raw,'DJI-'+c
    n = nodes[p['n']]
    assert n['name'].endswith(' · '+raw)
    assert g['meshes'][n['mesh']]['name']==raw+'-'+c
    x,z,y,h=p['x'],p['z'],p['y'],p['height']
    w,d=p['width'],p['depth']
    bw,bd=(d,w) if p['rot'] else (w,d)
    label=audit['catalog'][raw]['label']
    base_parts[pid]={'name':label,'w':bw,'d':bd,'h':h}
    name,hexcode,_=data['palette'][c]
    colors[cid]={'name':name,'hex':hexcode,**({'opacity':.78} if c in ('33','43') else {})}
    tx,ty,tz=n['translation']
    assert abs(tx-(x+(w-1)/2))<1e-4 and abs(tz-(z+(d-1)/2))<1e-4
    assert abs(ty-(y+h)*.4)<1e-4
    q=n.get('rotation',[0,0,0,1])
    assert not q[0] and not q[2]
    # The catalogue uses centred grid boxes; GLB meshes use LDraw's top origin.
    p0=dict(part=pid,color=cid,x=x,z=z,y=y,r=1 if p['rot'] else (2 if abs(q[1])>.9 else 0),
        heightShift=round(ty-y*.4,4),q=rounded(q))
    groups[p['step']].append(p0)
    seen[raw,c]+=1
assert set(seen)==set(bom)
assert all(int(bom[key]['Quantity'])==count for key,count in seen.items())
assert sorted(groups)==list(range(1,49))

names='''底座第一層|底座交錯扣接|中央廣場底板|兩側花園基座|花園鋪面與邊框|花台、步道與綠化|雙塔第一段核心|雙塔第二段核心|南翼下層托臂|南翼下層玻璃|南翼與核心找平|外側翼下層托臂|外側翼下層玻璃|內側翼下層托臂|內外翼玻璃續接|雙塔核心向上延伸|核心與樓翼立面|外側翼玻璃續接|核心與下層玻璃|核心與翼樓收邊|內翼下層樓頂|下層樓翼屋頂與空中花園|核心找平接上層|南翼上層托臂|南翼上層玻璃|空橋主跨與上層托臂|空橋入口橫梁|外側翼上層樓板|空橋中央淺拱與纜索柱|空橋雙索與玻璃|西塔上層內翼托臂與門楣|外側翼玻璃續接|核心與上層玻璃|核心與外翼續接|南翼上層玻璃續接|雙塔核心向上延伸|雙塔核心與內翼|外側翼續接與上層屋頂|核心與上層樓頂|核心與外側翼屋頂|內翼上層玻璃閉合|雙塔核心與屋頂|西塔塔頂找平|西塔屋頂設備屏|東塔內翼上層屋頂|東塔核心封頂|東塔塔頂找平|東塔屋頂設備屏'''.split('|')
hints={2:'底座第二層跨扣第一層接縫。',26:'先對齊兩塔扣點，再放整片 4282 主橋板。',29:'橋中央高一片薄板，兩側保留繩索端點。',30:'兩條白繩各扣在同側的兩支柱頂，弧線向下；實物先核對兩索長度和扣合。'}
assert len(names)==48
bagspec=[(1,6,'底座與花園'),(7,13,'雙塔核心與下層外翼'),(14,23,'下層內翼與空中花園'),(24,30,'上層托臂與空橋'),(31,41,'上層樓翼與帷幕'),(42,48,'雙塔塔頂與收邊')]
manifest = {
 'model':{'id':'dji-sky-city','code':'FABFORM / DJI 01','name':'大疆天空之城','en':'DJI Sky City','series':'international','revision':1,
 'description':'雙塔各有六個錯層懸吊量體；南翼展寬，外翼轉向北側。24 樓的淺拱空橋設有兩條白色下垂纜索，從雙塔內側凹口進出。2,749 件、48 步。',
 'width':32,'depth':22,'camera':[1,.55,1.35],'geometry':'DJI-Sky-City.glb',
 'bags':[dict(name=title,steps=[dict(name=names[i-1],hint=hints.get(i,'依原模型步序，對照標示位置安裝。'),pieces=groups[i]) for i in range(a,b+1)]) for a,b,title in bagspec],
 'views':[dict(id=i,name=name,direction=v,scope='all',note=note,**kw) for i,name,v,note,kw in [
 ('south','南面',[0,.08,1],'從南面可辨識兩塔展寬的南翼。',{}),
 ('north','北面',[0,.08,-1],'外側翼轉到塔芯北線外兩格。',{}),
 ('east','東面',[1,.08,0],'由東側看高塔與錯層翼樓。',{}),
 ('west','西面',[-1,.08,0],'由西側比較外翼、玻璃體與塔芯。',{}),
 ('roof','俯視',[0,1,.0001],'俯看三翼在平面上的位置。',{}),
 ('bridge','空橋',[.2,.18,1],'空橋兩端各自退入塔芯凹口。',{'region':[7,25,5,12,40,58]})]]},
 'reference':{'edition':'建築圖校正版・約 1:800','guide':True,
 'observation':'依 Foster + Partners 平面、立面與剖面圖重建，並核對 DJI、Arup 與 CTBUH 資料。',
 'interpretation':'同一座塔的三翼各有上下兩個量體。48 步與可溯源的 2,749 件清單均來自校正後的數位模型，未做實體承重測試。',
 'sources':[{'label':label,'url':url} for label,url in [
 ('DJI 建築官方說明','https://www.dji.com/newsroom/news/dji-opens-new-headquarters-for-creative-community-in-the-sky'),
 ('Arup 結構與建築資料','https://www.arup.com/en-us/projects/dji-headquarters/'),
 ('CTBUH 設計及工程論文','https://global.ctbuh.org/resources/papers/4590-Brooker_DJISkyCity.pdf')]]},
 'catalog':{'parts':base_parts,'colors':colors}}
out=root/'data/dji-sky-city.json'
out.write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{len(nodes)} pieces across {len(groups)} steps and {len(bagspec)} bags; {out.stat().st_size} bytes')
