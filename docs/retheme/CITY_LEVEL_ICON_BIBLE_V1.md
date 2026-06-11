# Mia's Diary 城市关卡叙事与 Icon Bible V1

> 目标：把现有关卡包装从“国家章节”改成“城市目的地章节”，并把前 8 关拆成可直接给美术执行的逐关主题表。
> 约束：`不改当前关卡结构、不改棋盘、不改层数和机制；只重做叙事、背景主题含义、过渡页和 icon 体系。`
> icon 规则：`每组固定 15 个`，同组 icon 保持统一风格、复杂度适中、便于做成小清新手帐贴纸。

---

## 1. 结构改法

### 1.1 章节单位从国家改成城市

以后章节不再对用户说“法国、阿根廷、瑞典”，而是直接说更具体的目的地。

建议原则：

- 面向用户展示时，用`城市 / 目的地名`
- 后台配置可以继续沿用旧 `chapterId`，但前端文案全部换成城市名
- 一个章节就是 Mia 在一个城市或一个非常明确的目的地的连续手帐页

### 1.2 当前版本的城市映射建议

基于现有 1-100 关结构，先给出一版城市化映射建议：

| 现有关卡段 | 当前旧章节 | 建议对外新章节名 |
|---|---|---|
| 1-3 | france | Paris |
| 4-8 | argentina | El Calafate |
| 9-14 | sweden | Stockholm |
| 15-20 | usa | New York |
| 21-30 | italy | Rome |
| 31-40 | portugal | Lisbon |
| 41-50 | spain | Barcelona |
| 51-60 | brazil | Rio de Janeiro |
| 61-70 | poland | Warsaw |
| 71-80 | germany | Munich |
| 81-90 | swiss | Lucerne |
| 91-100 | norway | Bergen |

后续新版本可以再换成你更想要的城市池，比如：

- Amsterdam
- Shanghai
- Bali
- Bangkok
- Cairo
- Cape Town

但就当前代码包来说，先把前 8 关包装稳，比现在就全量重排 100 关更务实。

---

## 2. Icon 设计总规则

### 2.1 每组 icon 固定 15 个

每一关或每一个背景主题，对应固定 15 个 icon。

要求：

- 足够代表该城市 / 该天主题
- 小图也能识别
- 轮廓清楚
- 造型不要太细碎
- 配色柔和，适合 `Mia's Diary`

### 2.2 尽量避免跨城市重复

通用旅行物尽量少用。

少用：

- 相机
- 行李牌
- 飞机票
- 路牌
- 普通地图

多用：

- 地标轮廓
- 当地植物
- 建筑元素
- 本地食物
- 生活方式小物
- 艺术与文化符号

### 2.3 同组 icon 不要太复杂

因为后面要做统一小图标风格，所以 icon 选型要控制在：

- 单体
- 正面或 3/4 视角
- 少层级
- 少镂空
- 不依赖大面积文字

---

## 3. 前 8 关总览

当前前 8 关建议重命名为：

- `Paris` 三天
- `El Calafate` 五天

对应关系如下：

| 关卡 | 城市 | Day | 背景资源 | 手帐页主题 | 解锁块 |
|---|---|---:|---|---|---|
| 1 | Paris | 1 | `art/bg/levelbg_france` | 巴黎初见 | 页眉标题块 |
| 2 | Paris | 2 | `art/bg/levelbg_france_04` | 博物馆与花园 | 中央艺术块 |
| 3 | Paris | 3 | `art/bg/levelbg_france_50` | 左岸日常 | 底部生活块 |
| 4 | El Calafate | 1 | `art/bg/levelbg_argentina_01` | 湖边抵达 | 标题与地图钉块 |
| 5 | El Calafate | 2 | `art/bg/levelbg_argentina_02` | 冰川远望 | 主照片块 |
| 6 | El Calafate | 3 | `art/bg/levelbg_argentina_03` | 山野徒步 | 中段自然拼贴块 |
| 7 | El Calafate | 4 | `art/bg/levelbg_argentina_04` | 风与高地 | 纪念贴纸块 |
| 8 | El Calafate | 5 | `art/bg/levelbg_argentina_05` | 旅程收束 | 右下收尾块 + 整页完成 |

---

## 4. Paris 章节设计

### 4.1 章节故事线

Paris 是 Mia's Diary 的开场站。

叙事顺序：

1. 第一天先认识巴黎的城市名片
2. 第二天走进艺术、花园与博物馆
3. 第三天进入巴黎的街角日常

这样一章完成后，玩家得到的是一整页完整的 `Paris` 手帐，而不是三个割裂景点。

---

### Level 1 · Paris Day 1

### 主题名

`Paris First Glance`

### 手帐页说明

这是 Mia 刚到巴黎的第一页，核心是“城市第一次被认出来”。

### 过渡页表现

- 标题：`Paris · Day 1`
- 副句：`A city I knew from postcards finally opened in front of me.`
- 未解锁状态：主照片位置是问号轮廓
- 通关后：解锁页眉标题、城市主贴纸和第一块主图边框

### icon 15 个

1. Eiffel Tower
2. Arc de Triomphe
3. Seine River bridge
4. Louvre glass pyramid
5. Notre-Dame facade
6. Sacre-Coeur dome
7. Champs-Elysees tree line
8. Paris balcony window
9. Morris green news kiosk
10. Paris metro entrance sign
11. Street cafe awning
12. Classic perfume bottle
13. Beret hat
14. Croissant
15. Fleur-de-lis sticker

### 设计备注

- 这一组不要放相机、机票、吊牌这种通用物
- 地标和巴黎街景元素占主导
- `Champs-Elysees tree line` 用“林荫大道树排”轮廓处理，做成简洁 icon

---

### Level 2 · Paris Day 2

### 主题名

`Museum Walk & Garden Notes`

### 手帐页说明

今天 Mia 在博物馆与花园之间走走停停，收集的是艺术与园林的印象。

### 过渡页表现

- 标题：`Paris · Day 2`
- 副句：`Frames, quiet halls, and a garden path that felt like a painting.`
- 未解锁状态：中部拼贴块是问号和胶带轮廓
- 通关后：解锁中段艺术拼贴区

### icon 15 个

1. Oval golden frame
2. Water lily painting card
3. Marble bust sculpture
4. Museum ticket stub
5. Audio guide device
6. Small easel
7. Paint palette
8. Artist brush bundle
9. Garden fountain
10. Tuileries chair
11. Rose trellis arch
12. Glass greenhouse dome
13. Antique pocket watch
14. Cameo brooch
15. Pressed garden flower

### 设计备注

- 这一组主打“艺术 + 花园”，不要继续堆地标
- `Water lily painting card` 可以做成抽象色块，不必写实名画名
- `Pressed garden flower` 很适合手帐质感

---

### Level 3 · Paris Day 3

### 主题名

`Left Bank Little Things`

### 手帐页说明

第三天不是打卡，而是收集巴黎日常生活的小东西，让这一页真正有温度。

### 过渡页表现

- 标题：`Paris · Day 3`
- 副句：`Coffee, windows, perfume, and all the tiny reasons I wanted to stay longer.`
- 未解锁状态：底部生活块是留白便签区
- 通关后：解锁底部生活块，完成整页 Paris 手帐

### icon 15 个

1. Espresso cup
2. Macaron pair
3. Baguette loaf
4. Cafe chair
5. Bistro round table
6. Vintage street lamp
7. Flower shop bucket
8. Ribbon gift box
9. Silk scarf
10. Elegant high heel
11. Vintage compact mirror
12. Lipstick tube
13. Fashion sketch card
14. Small convertible car
15. Blue storefront door

### 设计备注

- 这里可以放你提到的“法国汽车感”，但只用 1 个 `small convertible car` 即可
- 整组重点是巴黎生活方式，不是品牌展览
- 通关后整个 Paris 页面应该像一页“城市初遇 + 艺术 + 日常”的手帐

---

## 5. El Calafate 章节设计

### 5.1 为什么不用“Argentina”做对外叙事

你说得对，用户感知上说国家太泛。

当前 4-8 关更适合包装成一个明确目的地，而不是整个阿根廷。

基于现有背景气质，建议先把这章改成：

`El Calafate`

这样叙事会更具体，也能承接冰川、湖泊、山野这些视觉。

### 5.2 章节故事线

El Calafate 五天的节奏：

1. 湖边抵达
2. 冰川初见
3. 山野徒步
4. 风中的高地
5. 收束整页旅程

这五天组成一整页偏自然系的旅行手帐。

---

### Level 4 · El Calafate Day 1

### 主题名

`Arrival by the Lake`

### 手帐页说明

这是抵达日，Mia 先把湖边、木屋、码头和小镇入口的印象收进第一页。

### 过渡页表现

- 标题：`El Calafate · Day 1`
- 副句：`Cold air, pale water, and a town that felt small enough to keep in a notebook.`
- 未解锁状态：页眉和地图钉位置是问号
- 通关后：解锁标题、日期章、第一块目的地定位区域

### icon 15 个

1. Lake Argentino silhouette
2. Wooden pier
3. Lakeside cabin
4. Snow-capped ridge
5. Calafate berry branch
6. Patagonian wool beanie
7. Knit mittens
8. Thermos flask
9. Hiking map pin
10. Wooden direction post
11. Binoculars
12. Camper van
13. Puffer jacket
14. Boat dock rope ring
15. Frosted pine tree

### 设计备注

- 这一组以“抵达目的地”环境元素为主
- 虽然有 `map pin`，但这里只能出现一次，作为定位 icon，不再在后面章节重复使用

---

### Level 5 · El Calafate Day 2

### 主题名

`Glacier Viewpoint`

### 手帐页说明

第二天的主题很明确，就是站在观景点第一次看到冰川。

### 过渡页表现

- 标题：`El Calafate · Day 2`
- 副句：`Blue light in the ice, wind in my sleeves, and a silence that felt enormous.`
- 未解锁状态：主照片块是大问号与撕边相框
- 通关后：解锁大照片区

### icon 15 个

1. Perito Moreno glacier front
2. Ice crack shard
3. Glacier arch
4. Viewpoint railing
5. Observation deck sign
6. Snow goggles
7. Winter scarf
8. Fur-lined boot
9. Ice axe badge
10. Penguin sticker
11. Condor silhouette
12. Glacier boat
13. Frozen water droplet
14. Blue crystal souvenir
15. Wind flag marker

### 设计备注

- 这一组核心是冰川，不要混入城市元素
- `penguin` 和 `condor` 可以处理得很简化，像纪念贴纸，不走写实

---

### Level 6 · El Calafate Day 3

### 主题名

`Trail and Wild Flowers`

### 手帐页说明

第三天从观景转向步道，收集徒步过程中的植物、山路和装备小物。

### 过渡页表现

- 标题：`El Calafate · Day 3`
- 副句：`The trail bent through wind and light, and every small flower felt worth keeping.`
- 未解锁状态：中段自然拼贴块是便签轮廓
- 通关后：解锁中段自然拼贴区

### icon 15 个

1. Trekking boot
2. Walking pole
3. Patagonian wild flower
4. Edelweiss-like alpine bloom
5. Mountain trail marker stone
6. Rope bridge plank
7. Canvas backpack
8. Compass rose
9. Field notebook
10. Sketch pencil
11. Feather found on trail
12. Mountain hare
13. Dry grass bundle
14. Cliff edge sign
15. Camp mug

### 设计备注

- 这一组更偏“徒步采集感”，手帐气质会更强
- `field notebook` 可以做成小便签书，和整体主题一致

---

### Level 7 · El Calafate Day 4

### 主题名

`Wind on the High Plain`

### 手帐页说明

第四天去到更开阔的高地，风感、旷野感更强，主题偏硬朗自然。

### 过渡页表现

- 标题：`El Calafate · Day 4`
- 副句：`Nothing but wind, long grass, and the feeling that the sky had no edges.`
- 未解锁状态：纪念贴纸块是撕贴区轮廓
- 通关后：解锁高地纪念贴纸区

### icon 15 个

1. Guanaco silhouette
2. Windmill marker
3. High plain grass tuft
4. Patagonian fox
5. Falcon feather
6. Leather travel journal strap
7. Rustic lantern
8. Enamel kettle
9. Sheep wool skein
10. Ranch fence post
11. Saddle blanket pattern
12. Sun over ridge emblem
13. Distant mountain line
14. Wooden cabin chimney
15. Storm cloud patch

### 设计备注

- 这组重点是“风、草原、高地”，不要再放冰川物件
- `saddle blanket pattern` 适合做成地域纹样 icon，很有识别度

---

### Level 8 · El Calafate Day 5

### 主题名

`Last Page Before Leaving`

### 手帐页说明

最后一天不是新景点，而是整理这一段旅程，把整页手帐真正完成。

### 过渡页表现

- 标题：`El Calafate · Day 5`
- 副句：`I kept the blue of the ice, the smell of wool, and the quiet of the lake for one more page.`
- 未解锁状态：右下收尾块和完成印章区是问号
- 通关后：解锁收尾块、路线印章和整页完成态

### icon 15 个

1. Travel route stamp
2. Glacier postcard
3. Lake postcard
4. Berry jam jar
5. Handmade wool scarf
6. Souvenir enamel mug
7. Wooden chalet magnet
8. Stitched patch badge
9. Pressed silver leaf
10. Snowy mountain photo frame
11. Handwritten date label
12. Ribbon bookmark
13. Wax seal stamp
14. Memory box tin
15. Completed page rosette

### 设计备注

- 这一组主打“旅程收束”，像把前几天的内容整理归档
- 这组非常适合做成最像手帐贴纸的一套 icon

---

## 6. 过渡页统一规则

你提到的“先不揭晓 Day 1-3 去哪里，只显示问号，通关后再解锁一块区域”，这里给一版统一规则。

### 进入关卡前

- 显示：`City · Day X`
- 页面主体是一页未完整打开的手帐
- 当关对应的解锁块是 `?`
- 其他已完成区域显示已贴好的内容

### 通关后

- 当前 `?` 翻成真实内容
- 弹出一条 Mia 的手帐短句
- 更新该城市手帐页完成度

### 整章完成后

- 展示完整城市手帐
- 给一个城市完成标题，如 `Paris Complete` / `El Calafate Complete`
- 让用户有“收藏了一整页”的感受，而不是只过了几关

---

## 7. 给美术的执行格式

美术落图时，每关都按同一模板执行：

1. 关卡主题名
2. 15 个 icon
3. 该关解锁的手帐区域
4. 对应背景图的色感建议
5. 该组 icon 的禁用元素

这样可以避免后面 icon 越画越散。

---

## 8. 下一步建议

这份文档已经能直接给前 8 关出 icon 方向。

接下来最合理的顺序是：

1. 先确认前 8 关的城市名和 Day 主题
2. 先出 `Paris Day1-3` 和 `El Calafate Day1-5` 的 icon 草图
3. 同时把转场页 UI 改成“手帐页问号解锁”结构
4. 再继续扩 `Stockholm` 和 `New York` 的后续章节规划
