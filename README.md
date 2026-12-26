# 獎助指南｜個人化獎學金媒合

**[開啟獎助指南](https://ch-liao.github.io/taiwan-grants-watch/)**　·　免安裝，手機及電腦皆可使用

選填學制、年級、成績、戶籍和經濟條件，找出值得優先查看的臺灣獎學金及補助。每項結果列出符合與尚缺的條件、期限、文件清單和官方原文。不用帳號或 API 金鑰。**公告僅手動更新，沒有每日排程。**

## 立即試用

1. [直接使用線上版](https://ch-liao.github.io/taiwan-grants-watch/)。若要離線媒合，可[下載 ZIP](https://github.com/CH-liao/taiwan-grants-watch/archive/refs/heads/main.zip)，完整解壓縮後開啟 `matcher.html`，並保留同一目錄的 `schools.js`、`grants.js`、`resources.js`、`matching.js` 和 `app.js`。
2. 展開「更多條件」，按「試填範例」載入虛構的臺中市私校大二學生。將上學期平均從 85 改為 79，觀察[臺中市勤學優秀學生獎學金](https://law.taichung.gov.tw/LawContent.aspx?id=GL000891)如何從「初步相符」變成「條件不符」，並顯示 80 分門檻。
3. 可直接搜尋獎學金，或選擇學校、系所、學制和年級。成績、戶籍及身分在「更多條件」內，不確定的欄位可留白。用「收藏」留下候選方案。原有勾選會保留，當申請文件要求有變動時請重新核對。展開「資格與文件」查看比對結果、逐項勾選文件，或按「補填條件」跳到相關欄位。
4. 申請前開啟「官方原文」，核對本期資格、兼領限制及學校收件日。多項減免同時相符時，請先確認能否併領。

### 媒合怎麼判斷

程式逐條比對，分列「已符合」「未達條件」與「待確認」。遇到替代資格，只要有一條成立就採用。資料不足且仍有可能符合時保留為「待確認」。先列初步相符的方案，再列待確認、條件不符及已截止的方案。結果不代表錄取機率或正在受理。

**共 765 項方案**，含 308 項校級、445 項院系及 12 項政府與其他獎助。[教育部 114 學年度大專校院一覽表](https://udb.moe.edu.tw/ulist/Resource)的 149 所學校都有校級資料。院系方案直接對應 87 所、337 個校系組合，另列跨校推薦提醒。這些數字包含歷年梯次及未確認續辦的辦法，不能當成正在受理的件數。

選校系後，可另查系網。名錄中有 5,160 個大專校系組合附系所網站，其中 2,082 個另有獎助相關連結。這些連結依系網標題整理，去重後共 2,484 個，可能包含轉貼、舊公告或獎助專區，未逐一核對資格或有效期限，均不列入媒合數。聯大建築系兩個失效網址改連歷年彙整表與系辦，南應大室設系改連保留原公告標題及期限的清單。網址見 [resources.js](resources.js)。

選校時可查看各校收錄數，包含待洽核的跨校推薦。跨校方案須另向就讀學校核對資格與校內收件期限。選定學校後預設隱藏其他校系，仍保留政府方案。未選系所時會列出全校院系的方案。要跨校查詢，可取消「隱藏其他校系」後搜尋校名或關鍵字。收藏也會套用目前的篩選條件。

例如選「學士班 → 東吳大學 → 歷史學系」，將方案來源切到「院系獎助」。填入上學期平均 75 分、操行 80 分，可看到[何江玉瑕紀念獎助學金](https://web-ch.scu.edu.tw/history/web_page/7675)的初篩結果。需要推薦、作品、特定證明或其他無法比對的條件會列為「待確認」。

資料於 2026-12-26 整理。青領計畫的報名公告與計畫、問答對 22 歲界線的用語有別，平臺對邊界個案保留待確認。751 項校級和院系方案及校方或主辦單位原文見 [grants.js](grants.js)，原有方案與共用比對規則見 [matching.js](matching.js)。多項獎助可能同列於一份校方清單。收錄一項獎助只計一次，跨系適用不會重複計數。

| 類別 | 收錄範圍 |
| --- | --- |
| 教育部 | [勵學獎學金](https://edu.law.moe.gov.tw/LawContent.aspx?id=GL002414)、[私校差額減免](https://www.edu.tw/helpdreams/cp.aspx?Create=1&n=12DCCAD47B49E27F)、[低收及中低收](https://edu.law.moe.gov.tw/LawContent.aspx?id=GL000545)、[特殊境遇家庭](https://edu.law.moe.gov.tw/LawContent.aspx?id=GL001194)、[身心障礙就學費用減免](https://edu.law.moe.gov.tw/LawContent.aspx?id=FL009158) |
| 原民會 | [原住民學生獎學金與助學金](https://law.cip.gov.tw/LawContent.aspx?id=FL029068&media=print)分別比對 |
| 地方政府 | [臺中市](https://law.taichung.gov.tw/LawContent.aspx?id=GL000891)、[臺南市](https://law01.tainan.gov.tw/glrsnewsout/LawContent.aspx?id=FL061007&media=print)、[南投縣大專以上組](https://glrs.nantou.gov.tw/LawContent.aspx?id=GL000436&media=print) |
| 校內舉例 | [東吳大學歷史學系](https://web-ch.scu.edu.tw/history/web_page/7675)、[中央大學校內獎學金](https://english.ncu.edu.tw/undergraduate/scholarships/)、臺科大[電機系所陳朝旺先生獎學金](https://sa.ntust.edu.tw/Scholarship_doc/A106-02Method.pdf)、[115 學年度不利處境助學金](https://student.ntust.edu.tw/p/405-1053-82565,c8425.php?Lang=zh-tw) |
| 其他 | [116 年教育部留學獎學金](https://ws.moe.edu.tw/001/Upload/7/relfile/10012/108485/0f85cc5b-af23-487c-a423-0ba49a17be20.pdf#page=3)、[116 年青年生涯領航計畫](https://ycnp.yda.gov.tw/default/index/announcement.detail?sn=51) |

目前以高中職至研究所為範圍。依學校名錄比對公私立、校碼與適用系所。私立高中職的主管機關需另行核對。百分制成績不會自動換算 GPA。部分方案須另查資產、學歷、名額或校內審核條件，文件清單供準備時參考。

### 如何選校系

先選學制，再按「國內學校」搜尋校名、簡稱或縣市。搜尋「台科大」可找到國立臺灣科技大學，選校後用「資工」可找到資訊工程系。簡稱依文字順序比對，請確認正式名稱與縣市。換校時會清空舊系所，換學制時只保留仍適用的校系。若找不到選項，可改選校別、其他系所或留白。

選單含 **149 所大專校院、6,485 個大專校系組合**，另有 505 所高中職、2,692 個校科組合，共 9,177 筆。同校同名跨學制只計一次。選校後可用學門名錄的名稱、舊名或招生分組查詢，請依學籍選擇對應項目。如臺科大「設計系工業設計組」會找到「設計系」，原有收藏和系所比對沿用該系的名稱。

校系以教育部 114 學年度六份資料為底，依校碼及校名比對，排除附設國中部。另將 [校系增補表](major_updates.csv) 一併編入選單。114 學年度系所彙整表含 148 校，扣除「市立空大」全校項目並合併同校同名後共 3,765 筆。原本有 96 個名稱未直接對上。依學制補入獨立選項，合併列示的系所、班別與異體字則對應現有選項。學生數統計另有細分班組，兩份資料的筆數不能直接相加。

115 學年度補充資料涵蓋以下來源。停招或裁撤的歷年選項保留供查詢，只有能對應具體班別的異動才標示。未標示的班別仍需查當期招生簡章。更名或整併後的學生若查到舊名獎助，須向校系確認適用資格。新增選項不會自動產生獎助方案。七年制與 4+X 可先將學制留白查詢。

| 增補表依據 | 查核方法 |
| --- | --- |
| 114 學門 | [教育部大專校院一覽表](https://udb.moe.edu.tw/ulist/Resource)的系所代碼與[學門查詢](https://udb.moe.edu.tw/ulist/ISCED/061?index=1)的班別，末欄列出學門代碼及頁次。建國科大二專另核對[招生簡章第 4 頁](https://recruit.ctu.edu.tw/var/file/44/1044/img/1423/1150210.pdf#page=4)，文藻參照[校方停招申請公告](https://a001.wzu.edu.tw/article/516333)。 |
| 115 核定表 | [教育部一般大學院系所及學位學程增設及調整核定一覽表](https://ws.moe.edu.tw/001/Upload/4/relfile/7840/102847/02c74e15-6c91-43ad-a38b-27c6bbb81c2e.ods)，依工作表列號查閱。 |
| 115 分發 | [大學分發入學新增、更名及調整分組表](https://www.uac.edu.tw/115data/115dept_upd.pdf)，依頁碼查閱。 |
| 115 四技二專 | [日間部聯合登記分發實際招生名額](https://www.jctv.ntut.edu.tw/downloads/115/union42/115_u42_student.pdf)，依志願代碼查閱。 |

增補表的學制代碼沿用程式設定，b 為學士、m 為碩士、d 為博士、j 為二專或五專後二年、e 為五專前三年。只填搜尋別名時，選單名稱必須已經存在。別名學制限於該選項已有的班別。下表為重建基礎名錄使用的六份資料。

| 資料來源 | 原始 CSV |
| --- | --- |
| [大專校院名錄](https://data.gov.tw/dataset/6091) | [u1_new.csv](https://stats.moe.gov.tw/files/opendata/u1_new.csv) |
| [大專院校各校科系別學生數](https://data.gov.tw/dataset/9622) | [students.csv](https://stats.moe.gov.tw/files/opendata/students.csv) |
| [大專校院一覽表・學校通訊錄](https://udb.moe.edu.tw/ulist/Resource) | [ulistaddress.csv](https://udb.moe.edu.tw/ulist/Resource/download/ulistaddress?extension=csv) |
| [大專校院一覽表・系所資料](https://udb.moe.edu.tw/ulist/Resource) | [ulistdepartmentlist_college.csv](https://udb.moe.edu.tw/ulist/Resource/download/ulistdepartmentlist_college?extension=csv) |
| [一般高級中等學校名錄](https://data.gov.tw/dataset/6089) | [high.csv](https://stats.moe.gov.tw/files/school/114/high.csv) |
| [高級中等學校科別資料](https://data.gov.tw/dataset/9617) | [base2.csv](https://stats.moe.gov.tw/files/opendata/base2.csv) |

空中大學與宗教研修學院另參照[國立空中大學](https://www2.nou.edu.tw/hualien/Document/DownloadFile?id=48570#page=29)、[高雄市立空中大學](https://www.ouk.edu.tw/AboutUs/oukjianjie/oukjianjie02.htm)及[教育部學門查詢](https://udb.moe.edu.tw/ulist/ISCED/022?index=5)核對學制。

政府資料開放平臺列出的資料依[政府資料開放授權條款第 1 版](https://data.gov.tw/license)進行公眾釋出，使用者於遵守條款各項規定之前提下，得利用之。維護者可將六份 CSV 置於同一目錄，手動執行 `python build_schools.py <CSV資料夾>` 重建 `schools.js`。不需上傳原始 CSV。手動更新公告不會修改校系名錄或校系獎助。維護校系方案時請保留既有 ID 與文件順序，以免影響本機收藏和勾選紀錄，並逐筆核對原文、適用學制及校系。

### 隱私

條件只在瀏覽器內比對，預設不寫入儲存區。在「更多條件」勾選「記住條件、收藏與勾選進度」才會寫入目前瀏覽器的 `localStorage`，資料未加密，請勿在共用電腦使用。取消勾選可刪除該頁儲存的資料，「全部清除」會一併清空畫面。不同檔案、瀏覽器或隱私模式可能無法共用或保留進度。Python 公告更新程式不讀取個人條件。

點選「用 Google 搜尋校網」才會將校網域名、所選系所名稱和獎學金關鍵字交給 Google 搜尋。搜尋字串不含成績、戶籍或家庭條件。點選原文或系網連結會前往對應網站。

線上版使用 `ch-liao.github.io` 的瀏覽器儲存區。[同源網頁](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy#cross-origin_data_storage_access)可能存取已儲存的資料。若條件敏感，建議維持預設的不儲存模式。

## 手動更新公告

1. 訪客可直接查看[線上版](https://ch-liao.github.io/taiwan-grants-watch/)的公告與資料時間。如要自行更新本機報表，先依下方指令安裝 Python 套件。Windows 使用者連網後雙擊 `更新公告.cmd`，完成後會開啟 `index.html`。這份單檔報表同時包含個人媒合和公告，可離線重開。
2. 切換到「公告追蹤」，按「獎學金與青領」或篩選特定來源，再搜尋標題、機關或期限原句。篩選按鈕顯示全站統計，清單上方顯示實際符合的則數。
3. 按「新增與修改」查看本次異動。綠色加號和紅色減號分別標示新、舊文字。下次更新後仍可在該則公告展開最近一次修改紀錄。

「獎助查詢」頁首的最後更新日期對應校系與獎助資料版本。發布新資料時，請一併更新 matcher.html 頁首 time 元素的日期與 datetime 屬性。「公告追蹤」顯示手動擷取的臺灣時間，若所有來源均讀取失敗，會標為「最後檢查」。開啟或重新整理頁面不會改變日期。

**公告與媒合規則分開維護。** 更新公告不會把新公告自動轉成媒合項目，也不會改寫資格、金額或期限規則。完整報表另對照 116 年留學獎學金與青年生涯領航計畫的收件期限。若追蹤資料曾異動、來源失敗或期限無法核對，會提醒查閱原文，暫停顯示該項「初步相符」。

同一份 `state.json` 是下一次比對的基準，請與程式放在一起。首次執行若沒有紀錄，會建立基準。來源抓取失敗時會標出上次讀取時間，保留該來源上一次成功資料。離開首頁的公告列入「舊資料」，不再更新其內文，也不能據此認定已撤回。

## 讀懂期限

媒合頁以裝置時間換算臺灣時間，於開啟或重算時判斷已知截止日。公告清單的剩餘天數以頁首的資料時間為準。「期限未過」表示有至少一個辨識出的期限尚未過去，可能尚未開放，也可能只剩補件或學校送件。若沒有具體時刻，系統不會推定當日幾點截止。發布日不作為截止日。缺少年份、文字難以判定或日期早於發布日的公告，請到「需核對」和原文確認。網站若同時公布多個批次或曾展延，仍以承辦單位最新規定為準。

## 資料來源與限制

僅追蹤下列清單首頁，每次執行重新取得。內文經文字與空白整理後比對，日期旁保留相關原句。未追蹤圖片、影片、樣式及一般附件內容，也不會自行登入或代填表單。

| 官方清單 | 比對範圍 |
| --- | --- |
| [教育部接受捐助獎學基金會](https://www.edu.tw/scholarshipinfo/Default.aspx) | 最新消息、公告正文和相關附件名稱 |
| [教育部留學獎學金](https://depart.moe.edu.tw/ED2500/News.aspx?n=C4199356E3388C7E&sms=3565DBA474509F79) | 116 年以後，僅同頁「留學獎學金」簡章前五頁可選取文字的日程表截止欄。以年度識別，保留 PDF 頁碼 |
| [教育部各司處補助公告](https://www.edu.tw/News22.aspx?n=8DA931302D1852A3&sms=F87394FD43CD901F) | 標題、正文及相關附件名稱，僅列檔案的項目請自行查閱 |
| [教育部青年發展署補助公告](https://www.yda.gov.tw/docList.aspx?uid=30327&pid=58) | 標題與正文 |
| [青年生涯領航計畫](https://ycnp.yda.gov.tw/default/index/announcement.list) | 系統公告、申請、配套類的標題與正文 |
| [國科會計畫徵求](https://www.nstc.gov.tw/folksonomy/rfpList?l=ch) | 列表標題、計畫重點和徵求期間，期限只取徵求期間欄位 |

[圓夢助學網政府機關獎助學金](https://www.edu.tw/helpdreams/Grants.aspx?n=11EFF33070D6DF4B&sms=931FF851D2FB2128) 另供手動查詢，未納入統計。

## 手動發布到 GitHub Pages

原始碼在 `main`，網站從 [`gh-pages` 分支](https://github.com/CH-liao/taiwan-grants-watch/tree/gh-pages)根目錄發布。沒有排程。更新本機報表或推送 `main` 都不會改動線上資料。

維護者要發布新版時，先檢查本機 `index.html` 的公告時間、來源、異動文字與個資，再將該檔複製到另一份已簽出 `gh-pages` 的工作目錄。只提交 `index.html`，保留 `.nojekyll`，推送該分支後到 Pages 網址確認版本。請勿上傳 `state.json`。

## 從原始碼執行

公告更新需要 Python 3.10 以上。建議在獨立的 Python 3.11.5 以上環境中使用下列已鎖定版本與雜湊的套件。既有環境也需更新，才能使用含安全修補的 PDF 解析器及其加密文件讀取套件。第二行會連網讀取公告並更新本機報表。

```sh
python -m pip install -r requirements.lock
python -B watch.py
```

若仍使用 Python 3.10 至 3.11.4，可用 `python -m pip install -r requirements.txt` 保留相容性。這些版本無法使用含完整安全修補的 Soup Sieve 4，請優先升級 Python。

離線測試分別使用 Python 和 Node.js 的內建測試工具。

```sh
python -B -m unittest -v
node --test test_matching.js
```

公告更新只會向列出的官方網域及教育部附件網域發出 HTTPS 讀取請求。回傳碼 0 表示成功，1 表示有來源讀取失敗，2 表示本機處理未完成。避免同時啟動兩份更新。

原始碼分支的 `.gitignore` 已排除本機報表、公告紀錄與寫入中間檔。原始資料權利歸各公告單位所有。
