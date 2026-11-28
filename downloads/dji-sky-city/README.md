# 大疆天空之城｜建築圖校正版
**獨立積木建築研究。2,749 件；48 個施工步驟；約 1:800。**

此版先依 [Foster + Partners 平面與立面圖](orientation.md) 判讀被正面遮擋的樓體，再用 [Arup](https://www.arup.com/en-us/projects/dji-headquarters/)、[CTBUH 工程論文](https://global.ctbuh.org/resources/papers/4590-Brooker_DJISkyCity.pdf) 和 [DJI](https://www.dji.com/newsroom/news/dji-opens-new-headquarters-for-creative-community-in-the-sky) 核對。沒有使用 [SPBrix 商品](https://www.letbricks.com/product/moc-244414-1-800-scale-dji-sky-city-building-blocks-set-2749pcs-by-spbrix/) 的付費搭建指引或原版零件表。相同片數不是相同設計。

## 如何看出前後左右的差別

- 正南俯看會先看到寬面南翼。朝北看，塔芯較露出，外側翼仍越過核心北線兩格。兩塔各三翼，每翼高低兩個量體，合計 **12 個**；不是只在同一排貼八個玻璃盒，也不是一塔裝四個對稱十字翼。
- 細看每座核心的內側翼與朝外並轉北的翼，北側沒有整面留白。各翼的起訖樓層不同，因此不是在每一個高度，四側都同時有房間。[兩個高度的模型切片](model-plan.svg) 可區分平面位置與被遮擋的量體。
- 東塔較高，頂部含基座 288 mm；完整展示底座 256 × 176 mm。比例受凸粒格距及板高限制，不是建築測量模型。玻璃桁架用選定立面的淺灰短板近似，沒有一律套用大白 V。
- 第 26 步放置整片 2×16（4282）橋板；兩端各有兩個實際凸粒承托，不是在跨中對接。橋中央比端點多一層薄板呈淺拱；兩側的纜索是兩件可採購的白色編織繩（BrickLink **x127c10pb01**、LEGO **4125326**）。線兩端扣進模型柱頭，真正下垂；橋面與兩座塔芯之間各留入內凹口。

## 數位驗收與侷限

- 原生 LDraw 主裝配的 2,749 件實物、GLB 的 2,749 個幾何實例、BOM 與 BrickLink 採購表數量一致；22 種零件設計，41 組零件／顏色都核對到實物 Element ID。柔線的編織節點只是同一條繩的內部幾何，不重複計件。
- 依 48 個步驟檢查格位撞件、上方遮擋與扣點連通；對兩條柔線另算連續線段與附近磚體／凸粒的間隙。模型為一個連通組件。橋上另驗 18 × 2 格、連續 5 板高的淨空，通過兩端門楣下方。
- **未作實體試搭或承重試驗。** 長懸挑和橋板需實際驗證扣合力，勿靠提拉橋體搬動模型。料號核對不代表當下有貨。
- 材料透光在不同檢視器會不同；透視展示渲染、正投影驗收圖、可旋轉 GLB 都出自同一份組裝座標。[模型自檢](inspection.json) 與[來源／對照](orientation.md) 可另查。

## 使用檔案

[線上旋轉](orbit.html) · [施工步驟](manual.html) · [原生 LDraw](DJI-Sky-City.ldr) · [GLB](DJI-Sky-City.glb) · [參數化生成及檢查程式](design-source.zip) · [CSV](BOM.csv) · [採購 XML](BrickLink-Wanted-List.xml)

原生檔以 MPD 語法內嵌白繩姿態，一個 LDR 就能載入。零件資料依 [LDraw 社群授權與署名](LDraw-attribution/SOURCE-PARTS.md)。建築照片與建築師原圖都是外部參考連結，未重新散布。
