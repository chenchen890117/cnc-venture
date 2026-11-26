# 文章發布指南 · Article Publishing Guide

CnC Venture 網站的文章系統。
**你不需要寫任何 HTML，也不需要動任何設計檔案。**

發一篇文章，只有五個動作：

> **① 建立資料夾 → ② 放 Markdown → ③ 放照片 → ④ 填基本資料 → ⑤ 上傳**

上傳之後，Netlify 會自動重新產生：文章頁（中英雙語）、分類列表頁、拓展誌首頁、延伸閱讀、上一篇／下一篇、sitemap 與 SEO 標籤。

---

## 0. 先認識一件事：`/content` 資料夾

網站的所有文章，都住在 repo 裡的 `content/` 資料夾。

```
content/
├── _config.json        ← 網站設定（分類名稱、選單、頁尾文字）
├── events/             ← 活動頁（例如 Lantern Night，見第 10 節）
├── news/               ← 分類一：最新活動消息
├── stories/            ← 分類二：創業案例分享
└── market/             ← 分類三：在地知識分享
    └── phoenix-metro-market-guide/     ← 一篇文章 = 一個資料夾
        ├── meta.json       基本資料
        ├── zh-tw.md        中文內容
        ├── en.md           英文內容
        └── images/         這篇文章要用的照片
```

**規則只有一條：一篇文章 = 一個資料夾。**
資料夾名字就是網址。

---

## 1. 建立資料夾

在你要的分類底下，開一個新資料夾。

| 分類 | 資料夾 | 網址會變成 |
|---|---|---|
| 最新活動消息 | `content/news/` | `/zh-tw/insights/news/` |
| 創業案例分享 | `content/stories/` | `/zh-tw/insights/stories/` |
| 在地知識分享 | `content/market/` | `/zh-tw/insights/market/` |

資料夾名稱（slug）的規則：

- 只用**小寫英文、數字、連字號**：`taipei-trade-show-2026` ✅
- 不要用中文、空格、底線：`台北展覽 2026` ❌
- 取名要像網址，不要像標題：`opening-a-restaurant-in-arizona`

這個名字之後**不要改**——改了等於換網址，舊連結會失效。

範例：

```
content/news/phoenix-trade-mission-2026/
```

---

## 2. 放 Markdown

在資料夾裡建立兩個檔案：

- `zh-tw.md` — 中文
- `en.md` — 英文

> **只想先發一種語言？可以。**
> 只放 `zh-tw.md`，網站就只會產生中文頁。英文頁不會出現、不會 404，
> 搜尋引擎也不會被告知「有英文版」。等英文寫好，再補 `en.md` 就好。

每個 `.md` 檔案分成兩段：**上面的基本資料**，和**下面的內文**。

```markdown
---
title: 鳳凰城貿易訪問團 2026
standfirst: 這裡寫一段引言，出現在大標題下方。兩三句，說明這篇在講什麼。
description: 這段給 Google 和社群分享用，大約 60–120 字。
cardBlurb: 出現在列表卡片上的一句話。
crumb: 鳳凰城貿易訪問團
heroAlt: 一句話描述封面照片的內容（給視障讀者與搜尋引擎）
readingTime: 6 分鐘閱讀
dateLabel: 2026 年 9 月
---

## 第一個小標

這裡開始寫內文。空一行就是新的一段。

## 第二個小標

繼續寫。
```

上下兩段之間用 `---` 隔開，**上面那三條線不能刪**。

### 基本資料欄位

| 欄位 | 必填 | 說明 |
|---|:--:|---|
| `title` | ✅ | 文章標題 |
| `standfirst` | | 大標下方的引言 |
| `description` | | SEO 與社群分享的描述 |
| `cardBlurb` | | 列表卡片上的一句話 |
| `crumb` | | 麵包屑上的短標題（沒填就用 `title`） |
| `heroAlt` | ✅ | 封面照片的文字描述 |
| `heroCaption` | | 封面照片下方的圖說 |
| `readingTime` | | 例如 `6 分鐘閱讀` / `6 min read` |
| `dateLabel` | | 例如 `2026 年 9 月` / `September 2026` |

專案頁（`type` 是 `project`）另外可以填：`status`、`statusShort`、`industry`，以及專案資訊表格：

```markdown
facts:
  狀態 | 市場探索 · 進行中
  產業 | 餐飲品牌
  市場 | 亞利桑那州・大鳳凰城
  目前階段 | 選址與商圈研究
```

`facts:` 下面每一行**開頭要空兩格**，中間用 `|` 分開。

---

## 3. 寫內文：你會用到的全部語法

### 段落

直接寫。**空一行**代表新的一段。

```markdown
這是第一段。

這是第二段。
```

### 標題

```markdown
## 大標題（會自動編號 01、02、03…）
### 小標題
```

**不要用 `#` 一個井字號**——那是文章主標題，系統會自動放。

### 粗體、斜體、連結

```markdown
這裡是 **粗體**，這裡是 *斜體*。
這是一個 [連結](https://cncventure.org/)。
```

### 條列

```markdown
- 第一點
- 第二點
- 第三點
```

有順序的用數字：

```markdown
1. 先做這個
2. 再做這個
```

### 引言（大字引述）

行首加 `>`。想署名的話，最後一行用破折號開頭。

```markdown
> 目標不是快點開幕，而是選對市場。
> — 專案筆記
```

### 重點整理框（米色）

```markdown
:::callout
Label: 重點整理
Title: 這個專案的關鍵取決於什麼
- 第一項
- 第二項
- 第三項
Note: 最下面的補充說明（可以不寫）
:::
```

### 免責提醒（橘線）

任何牽涉到**法律、稅務、移民、證照、不動產**的內容，請務必加這一段。

```markdown
:::advisory
相關規定會因城市、郡、物件與業態而不同，也會隨時間調整。這裡的內容是幫助你建立方向感，不是專業建議——實際做決定前，請與具備資格的美國律師、會計師、稅務、移民、不動產與證照顧問確認細節。
:::
```

### 旁註（在正文旁邊的小字）

```markdown
:::note
補充一句不影響閱讀主線的話。螢幕夠寬的時候會跑到左邊留白處。
:::
```

### 分隔線

```markdown
---
```

---

## 4. 放照片

把照片放進文章資料夾裡的 `images/`：

```
content/news/phoenix-trade-mission-2026/
└── images/
    ├── delegation-visit.jpg
    └── city-hall.jpg
```

然後在內文裡這樣寫：

```markdown
:::image delegation-visit.jpg
Alt: 訪問團在鳳凰城市政廳前合影
Caption: 訪問團在鳳凰城市政廳。這是行程的第二天。
Credit: CnC Venture
Size: wide
:::
```

| 欄位 | 說明 |
|---|---|
| `Alt` | **必填。** 描述照片內容，給視障讀者與搜尋引擎看。 |
| `Caption` | 照片下方的圖說 |
| `Credit` | 攝影或來源 |
| `Size` | 照片寬度，見下表 |

### 四種照片寬度

| `Size` | 桌機實際寬度 | 什麼時候用 |
|---|---|---|
| `standard` | 與內文同寬（約 760px） | 預設，一般說明用圖 |
| `wide` | 突出到內文之外（約 1120px） | 章節之間的呼吸點、關鍵畫面 |
| `portrait` | 直式，約 500px | 直幅照片、人像 |
| `duo` | 兩張並排 | 對照、前後、兩個地點 |

（寫 `feature` 或 `full` 也可以，會自動當成 `wide`。照片不會滿到瀏覽器邊緣——這是刻意的。）

兩張並排要這樣寫：

```markdown
:::image before.jpg | after.jpg
Alt: 改造前的店面
Alt2: 改造後的店面
Caption: 同一個空間，兩個階段。
Size: duo
:::
```

### 照片規格建議

- **封面照**：至少 1600 × 900 px（16:9）
- **內文照**：至少 1200 px 寬
- 格式 `.jpg`，檔案盡量壓在 **300 KB 以內**
- 檔名用小寫英文與連字號：`delegation-visit.jpg` ✅ `照片1.JPG` ❌

> **關於封面照**
> 封面照放在共用的 `img/` 資料夾（不是 `images/`），
> 然後在 `meta.json` 的 `hero` 寫檔名。
> 如果你只想用文章自己的照片當封面，把它放進 `img/` 也可以。

**照片內容必須誠實。** 不要用猶他州的照片標成亞利桑那，也不要用別的城市的照片標成 Phoenix。這是我們一貫的原則。

---

## 5. 填基本資料：`meta.json`

在文章資料夾裡建立 `meta.json`：

```json
{
  "type": "article",
  "category": "news",
  "hero": "hero-trade-mission.jpg",
  "published": "2026-09-15",
  "updated": "2026-09-15",
  "order": 0,
  "related": ["phoenix-metro-market-guide"]
}
```

| 欄位 | 說明 |
|---|---|
| `type` | `article`（文章）或 `project`（進行中的專案） |
| `category` | `news` / `stories` / `market`，要和資料夾名稱一致 |
| `hero` | 封面照檔名，放在 `img/` 資料夾裡 |
| `published` | 發布日期，格式 `YYYY-MM-DD` |
| `updated` | 最後更新日期 |
| `order` | 同日期時的排序，數字小的在前 |
| `related` | 延伸閱讀要放哪幾篇（填資料夾名稱）。留 `[]` 系統會自動挑同分類的 |
| `draft` | 加 `"draft": true` 就不會發布，可以先放著慢慢寫 |

**JSON 的三個地雷**：所有引號要用**英文的** `"`；每一行結尾要有逗號，**最後一行不要**；括號要成對。

---

## 6. 上傳

1. 打開 **<https://github.com/chenchen890117/cnc-venture/upload/main>**
2. 把整個文章資料夾拖進去
   （拖 `content` 資料夾也可以，GitHub 會自己保留路徑）
3. 下方輸入一句說明，例如 `新增文章：鳳凰城貿易訪問團 2026`
4. 按 **Commit changes**

Netlify 會自動偵測到、跑一次建置、把新頁面發布上線。大約 **1–2 分鐘**。

---

## 7. 上線後檢查

新文章上線後，這幾個網址應該都要是對的：

- 中文文章頁 `https://cncventure.org/zh-tw/insights/<資料夾名>/`
- 英文文章頁 `https://cncventure.org/en/insights/<資料夾名>/`
- 分類頁上有它 `https://cncventure.org/zh-tw/insights/news/`
- 拓展誌首頁上有它 `https://cncventure.org/zh-tw/insights/`
- 活動頁（若是活動）`https://cncventure.org/zh-tw/events/<資料夾名>/`

順手看一下：封面照有出來、中文標題是粗黑體、上一篇／下一篇是對的、右上角語言切換會跳到對應的另一語言版本。

---

## 8. 出問題的時候

Netlify 的建置如果失敗，網站會**維持在上一個正常版本**，不會壞掉。你可以在 Netlify 的 **Deploys** 頁面看到錯誤訊息。

常見的幾種：

| 訊息 | 意思 | 怎麼修 |
|---|---|---|
| `hero image /img/xxx.jpg does not exist` | `meta.json` 的 `hero` 寫錯，或照片沒上傳 | 檢查檔名大小寫是否完全一致 |
| `references a missing image` | 內文的 `:::image` 檔名和 `images/` 裡的對不上 | 同上 |
| `slug "xxx" collides with the category` | 資料夾名稱和分類名稱撞名 | 換一個資料夾名稱 |
| `has no title — skipped` | `.md` 的基本資料裡少了 `title` | 補上 `title:` |
| `Unexpected token in JSON` | `meta.json` 格式錯了 | 檢查引號、逗號、括號 |
| `! ... has no Alt:` | 只是提醒，不會中斷 | 建議還是補上 `Alt:` |

---

## 9. 想新增一個分類？

打開 `content/_config.json`，在 `categories` 陣列裡加一組：

```json
{
  "slug": "resources",
  "en": "Resources & Tools",
  "zh-tw": "資源與工具",
  "blurb_en": "Checklists, templates and reference material.",
  "blurb_zh": "檢查清單、範本與參考資料。"
}
```

然後建立對應的 `content/resources/` 資料夾。分類頁、選單、sitemap 都會自動長出來——不用改任何程式碼。

---

## 10. 活動頁（`content/events/`）

活動頁和文章頁用的是**同一套發布流程**，只是版型不一樣：它用海報式的開場、五大體驗卡、三天節目卡、攤位方案卡，最後收在報名表單。

```
content/events/lantern-night-2027/
├── meta.json
├── zh-tw.md
├── en.md
└── images/
```

網址會是 `/zh-tw/events/lantern-night-2027/`，並自動出現在 `/zh-tw/events/`。

### `meta.json`（活動版）

```json
{
  "type": "event",
  "hero": "ln-keyvisual.jpg",
  "published": "2026-11-26",
  "updated": "2026-11-26",
  "order": 0,
  "event": {
    "startDate": "2027-02-19T15:00:00-07:00",
    "endDate": "2027-02-21T22:00:00-07:00",
    "venueName": "808 廣場 / 7th Street Plaza",
    "city": "Phoenix",
    "region": "AZ",
    "country": "US",
    "form": "https://docs.google.com/forms/d/e/.../viewform"
  }
}
```

`type` 要寫 `"event"`。`event` 區塊的時間用 ISO 格式加時區（亞利桑那整年都是 `-07:00`，不換日光節約時間），這些會變成 Google 搜尋結果裡的活動資訊。

### 開場的欄位

活動頁的基本資料多了幾個欄位，都是給海報式開場用的：

| 欄位 | 說明 |
|---|---|
| `wordmark` | 最大的那組英文字，會自動一個字一行（`LANTERN NIGHT` → 兩行） |
| `nameLine` | 中文名，例如 `夜光未央` |
| `festivalLine` | 副標，例如 `2027 元宵夜市` |
| `standfirst` | 標語，例如 `提一盞燈，點亮夜未央。` |
| `dateLine` | 大字日期，例如 `2027 年 2 月 19–21 日` |
| `dateShort` | 列表卡片上的短日期，例如 `2027.02.19–21` |
| `placeLine` | 時間與地點那一行 |
| `keywords` | 最下面那排關鍵字 |
| `ctaPrimary` | 主按鈕文字，連到 `meta.json` 裡的表單 |
| `ctaSecondary` / `ctaSecondaryHref` | 次按鈕，通常連到頁內錨點如 `#vendors` |

### 活動頁專屬的區塊

除了文章的所有語法（標題、段落、引言、`:::callout`、`:::advisory`、`:::note`、`:::image`）之外，活動頁多了六種。

**`:::facts`** — 活動概要／聯絡資訊。每行三欄：標籤、值、補充說明（補充可以不寫）。

```markdown
:::facts
- 日期 | 2027 年 2 月 19–21 日 | 週五至週日，共三天
- 時間 | 每日 15:00–22:00 | North Phoenix 當地時間
:::
```

**`:::rhythm`** — 時間軸。

```markdown
:::rhythm
Label: 每日節奏
- 15:00 | 下午體驗
- 17:30 | 傍晚點燈
:::
```

**`:::steps`** — 編號步驟。每行三欄：中文、英文小標、說明。

```markdown
:::steps
- 領燈 | COLLECT | 於服務處領取燈籠
- 提燈逛市集 | STROLL | 提著燈，走過美食與文創
:::
```

**`:::card`** — 體驗卡。**一張寫一個 `:::card`，連續寫幾張就自動排成一排。**

```markdown
:::card
Eyebrow: FOOD
Title: 台灣味，在夜市相遇
Image: ln-exp-food.jpg
Alt: 夜市餐桌上的台灣小吃
小吃、飲品與多元餐飲，從下午一路吃到夜晚。
:::
```

**`:::day`** — 節目日卡。一樣是一天寫一個，連續寫就排成一排；想強調某一天就加 `Feature: yes`（那張會變成朱紅底）。

```markdown
:::day
Weekday: SAT FEB
Date: 20
Name: 元宵團圓夜
En: Lantern Festival Night
Feature: yes
- 元宵正日，三天最盛大的點燈時刻
:::
```

**`:::tier`** — 方案卡（攤位、贊助）。一樣是一個方案寫一個。

```markdown
:::tier
Eyebrow: FOOD
Name: 美食攤位
Price: USD 1,200
Unit: ／攤・三天合計
Count: 規劃 36 攤
- 適合 | 台灣小吃、飲品、甜點與多元餐飲
- 價值 | 傍晚至夜間的用餐人潮
:::
```

> `Price` 寫數字（`USD 1,200`）會用襯線體大字；寫文字（`洽詢`）會自動改用黑體、小一點——因為 Fraunces 沒有中文字。不用自己判斷。
> 想加一個小圓標，寫 `Badge: 聯合冠名，非獨家`。

**同一張卡放兩種價格**（例如台灣攤商與本地攤商）：加 `Price2`，並用 `PriceLabel` / `Price2Label` 標出各自適用對象。

```markdown
:::tier
Eyebrow: FOOD
Name: 美食攤位
PriceLabel: 台灣攤商
Price: USD 1,200
Unit: ／攤・三天
Price2Label: 美國本地攤商
Price2: USD 1,100
Count: 規劃 36 攤
- 適合 | 台灣小吃、飲品、甜點與多元餐飲
:::
```

兩個價格會並排、中間有一條細線，字級自動縮小並且不會斷行。第二個價格要用不同單位的話，再加一行 `Unit2`。

**`:::route`** — 兩種（或多種）報名入口。一樣是一個寫一個，連續寫就排成一排。

```markdown
:::route
Name: 台灣攤商
Sub: 從台灣來設攤
Button: 填寫台灣攤商報名表
Href: https://docs.google.com/forms/d/e/.../viewform
- 費用含現場金流代收、在地人力協助與稅務處理
- 美食 $1,200｜遊戲 $900｜文創 $700
:::

:::route
Name: 美國本地攤商
Sub: 已在美國營運
Badge: 線上表單準備中
Pending: yes
Button: 來信洽詢本地攤位
Href: mailto:jane@cncventure.org?subject=Lantern%20Night%202027
Note: 線上報名表單即將開放。
- 自理金流、人力與稅務，每攤便宜 100 美元
:::
```

`Pending: yes` 會把按鈕改成外框樣式、頂線改成灰色，用來表示「還沒開放」。表單好了之後，把 `Href` 換成表單網址、刪掉 `Badge` 和 `Pending` 兩行就正式開放了。

**`:::stats`** — 數字總覽（場域單元之類）。

```markdown
:::stats
Total: 52
Totallabel: 規劃配置單元
- 美食 | 36
- 文創 | 6
概念配置，實際攤位依現場勘查確認。
:::
```

**`:::cta`** — 報名區塊。

```markdown
:::cta
Label: JOIN US｜歡迎加入
Title: 讓台灣的好味道與好設計，在鳳凰城被看見。
這裡寫一段說明。
Button: 填寫報名／洽詢表單
Href: https://docs.google.com/forms/d/e/.../viewform
Note: 表單送出後，我們會與你聯繫。
:::
```

### 頁內錨點

標題後面加 `{#id}` 就能從按鈕或其他段落連過去：

```markdown
## 攤商招募｜三種攤位 {#vendors}
```

### 活動結束之後

1. 把首頁橫幅拿掉：刪掉 `src/_body.html` 裡 `<!-- ══ EVENT BAR ══ -->` 那整塊 `<a class="event-bar">`，以及 `src/content_zh.py` 最前面兩條活動列的中文替換規則。
2. 導覽列拿掉：`content/_config.json` 的 `ui.en.nav` 與 `ui.zh-tw.nav` 各刪掉 `Lantern Night` 那一項；`src/_body.html` 的桌機與手機選單也各刪一行。
3. **資料夾不要刪。** 活動頁留著，舊連結才不會壞；明年的活動開一個新資料夾就好。

---

## 附錄：內容原則

這幾條是網站一路以來的編輯底線，發文章時請一起帶著：

- **不要編造數字。** 沒有查證過的統計，寧可把句子改寫成不需要數字也成立。
- **不要把進行中的專案寫成已完成。** 不寫營收、不寫已簽租約、不寫店數、不寫投資金額。
- **不具名客戶**，除非客戶明確同意。
- **法律、稅務、移民、證照、不動產** —— 一律加 `:::advisory` 提醒。
- **中文是原生文案，不是翻譯。** 寫給台灣的企業主看，不是把英文轉過來。
- **照片要誠實。** 不把 A 地的照片標成 B 地。

---

## 快速範本

複製這一段，改成你要的內容就能用。

**`content/news/你的資料夾名/meta.json`**

```json
{
  "type": "article",
  "category": "news",
  "hero": "封面照檔名.jpg",
  "published": "2026-09-15",
  "updated": "2026-09-15",
  "order": 0,
  "related": []
}
```

**`content/news/你的資料夾名/zh-tw.md`**

```markdown
---
title: 你的文章標題
standfirst: 大標下方的引言，兩三句話。
description: 給搜尋引擎和社群分享看的描述。
cardBlurb: 列表卡片上的一句話。
crumb: 短標題
heroAlt: 封面照片的文字描述
readingTime: 5 分鐘閱讀
dateLabel: 2026 年 9 月
---

## 第一個小標

第一段內文。

第二段內文。

> 一句值得放大的話。

## 第二個小標

繼續。

:::image 你的照片.jpg
Alt: 照片描述
Caption: 圖說
Size: wide
:::

:::advisory
相關規定會因城市、郡、物件與業態而不同，也會隨時間調整。這裡的內容是幫助你建立方向感，不是專業建議——實際做決定前，請與具備資格的美國專業人士確認細節。
:::
```
