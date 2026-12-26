from base64 import b64encode
from collections import Counter
from datetime import date, timedelta
from hashlib import sha256
import json
import re
from html import escape as h
from pathlib import Path
from string import Template

from bs4 import BeautifulSoup

from sources import SOURCES, allowed_url

LABELS = {"base": "", "new": "新增", "changed": "有修改", "same": "", "missing": "已離開清單"}


def link(url, text):
    if not allowed_url(url):
        return "請核對網址"
    return f'<a href="{h(url)}" target="_blank" rel="noopener noreferrer">{h(text)} ↗</a>'


# Only use manually checked supplements while the source text and URL still match.
# A changed notice falls back to its own dates, never a previous year's deadline.
SUPPLEMENTS = {
    "efc660f2424c1694": ("縣市政府須以公文送達。網頁與計畫所列 115/10/15 早於網頁發布日，實際日期依教育部公文通知。尚未查得該公文，請勿套用到下一年度。", []),
    "d5dd6ce4c4c94d3c": ("計畫第四點、青年署問答與教育部新聞稿寫「未逾 22 歲」，本公告寫「未滿 22 歲」。116/7/31 滿 22 歲但未滿 23 歲者，請先向青年署確認。", []),
    "7095188bcf0d77d8": ("請依官方平臺確認各梯截止時刻。", [
        ("2027-02-01", "", "申請及補件截止", "116 年 1 月受理，限 3 至 8 月辦理之活動。"),
        ("2027-08-02", "17:00", "申請及補件截止", "116 年 7 月受理，限 9 月至次年 2 月辦理之活動。")]),
    "b5b5b978cfe30a38": ("", [("2024-09-30", "", "同學年學校送件期限", "以郵戳為憑。學生依原校規定提前送件。")]),
    "5f387d214a7038f1": ("", [("2025-09-30", "", "同學年學校送件期限", "以郵戳為憑。學生依原校規定提前送件。")]),
    "43b2f5beecdf4628": ("", [("2025-09-30", "", "同學年學校送件期限", "以郵戳為憑。學生依原校規定提前送件。")]),
    "318d013ee27b2c7e": ("", [("2026-09-30", "", "同學年學校送件期限", "以郵戳為憑。學生依原校規定提前送件。")]),
    "cd3e38f2e81e6fc2": ("", [
        ("2027-01-19", "19:00", "歐方預提案截止（臺灣時間）", "原訂中歐時間 12:00 CET。完整提案限受邀者。")]),
    "346d2c3de93a34f6": ("線上系統延後至 2026-12-24 開放，清單所列 12 月 2 日為徵求起日。", []),
    "fa861cdc9e962b86": ("國內申請與法方報名須分別完成。法方按法國時間受理，推薦機構須於 2027-02-01 前函送國科會。", []),
    "a7c7bc718551104b": ("標題是主題式跨層次系統整合教學聯盟，附件的徵件須知、計畫附件及申請書卻都屬於垂直應用示範基地暨跨校推廣計畫。未確認本案期限，請洽教育部資科司。", []),
    "417482ac39d36494": ("受理立案法人團體、學術研究機構。PDF、ODT 及 Word 計畫伍、二均列 116 年。3 至 8 月活動於 1/29 截止，9 月至次年 2 月活動於 7/30 截止，申請與補件均至下午 5 時。網頁截止欄卻列 115 年，請向教育部確認。", []),
    "8d1b3bbdc1342078": ("", [
        ("2027-01-18", "12:00", "教育部計畫網站", "每校限一案，線上申請並上傳用印計畫書。")]),
    "ba4ccfe8ffb29dd4": ("", [
        ("2026-12-18", "", "業務獎勵第一階段", "地方政府及社區大學確認申請意向，社大須預留地方政府審核時間。"),
        ("2027-01-29", "", "社區大學經費補助", "地方政府彙整送部。"),
        ("2027-02-19", "", "業務獎勵第二階段", "上傳資料並函報，第一階段申請意向不能再修改。"),
        ("2027-03-05", "", "公共參與特色議題", "地方政府送件。各案請分別查閱教育部附件。")]),
    "c3c6938553ca437f": ("請核對函送及系統上傳要求。", [
        ("2027-05-31", "", "下半年活動", "依年度規定，當年 5 月 1 日至 31 日受理，請核對系統開放時間。")]),
    "446cc5e8a5d64418": ("地方政府所屬機關及單位依教育部公告期程。其所屬非營利機構及團體、其他終身學習機構為前一年 11 月 1–30 日。", []),
    "f3e0aba040d09196": ("第 1 至 6 期雙週誌原提醒為 11/3（二）前補填，未列年份。當月 7 日前仍未補填將判定未通過，並未公告展延。115 年首次檢核及複核結果已於 11/23、12/14 公布。", []),
    "ef90dd895f0b8550": ("", [
        ("2027-05-31", "", "下半年活動", "依年度規定，當年 5 月 1 日至 31 日受理，請核對系統開放時間。")]),
    "a1958eb48567390d": ("不含社會童軍教育。", [
        ("2027-05-31", "", "下半年活動", "依年度規定，當年 5 月 1 日至 31 日受理，請核對系統開放時間。")]),
    "82c6a773de32a7de": ("依實施要點第六點，地方政府依教育部另定期程。教育部所屬機構及民間團體每年一次，為前一年 11/1 至 11/30，申請表也列前一年。本頁卻寫當年 11 月，請向教育部確認適用年度。", []),
    "f5d19c4c9e319c9d": ("", [
        ("2027-03-02", "12:00", "計畫附件第六點", "線上申請自 2026-12-01 中午 12 時開始。")]),
    "23fd47c4a48795b7": ("", [
        ("2027-01-08", "17:00", "健康照護領域", "以數位產業署指定線上系統紀錄為準。"),
        ("2027-01-20", "17:00", "智慧製造、智慧商業服務領域", "各依所屬主辦單位線上系統的收件時間。")]),
}

WITHHELD = {
    "f3e0aba040d09196", "446cc5e8a5d64418", "82c6a773de32a7de",
    "a7c7bc718551104b", "417482ac39d36494",
}

# These are fixed references, never URLs taken from an incoming announcement.
REFERENCES = {
    "d5dd6ce4c4c94d3c": [("教育部新聞稿", "https://www.moe.gov.tw/News_Content.aspx?n=9E7AC85F1954DDA8&s=B95AA0796C21905F"), ("青年署問答", "https://ycnp.yda.gov.tw/default/index/faq.basic")],
    "f3e0aba040d09196": [("115 年首次檢核結果", "https://ycnp.yda.gov.tw/default/index/announcement.detail?sn=49"), ("複核結果", "https://ycnp.yda.gov.tw/default/index/announcement.detail?sn=54")],
    "82c6a773de32a7de": [("教育部實施要點", "https://edu.law.moe.gov.tw/LawContent.aspx?id=FL041432")],
    "b5b5b978cfe30a38": [("同學年收件公告", "https://www.edu.tw/scholarshipinfo/News_Content.aspx?n=92595E79F6691A2F&s=00A8DE2D5DE10339")],
    "5f387d214a7038f1": [("同學年收件公告", "https://www.edu.tw/scholarshipinfo/News_Content.aspx?n=92595E79F6691A2F&s=A672F9DBEACF986F")],
    "43b2f5beecdf4628": [("同學年收件公告", "https://www.edu.tw/scholarshipinfo/News_Content.aspx?n=92595E79F6691A2F&s=A672F9DBEACF986F")],
    "318d013ee27b2c7e": [("同學年收件公告", "https://www.edu.tw/scholarshipinfo/News_Content.aspx?n=92595E79F6691A2F&s=5906A0432F689FB4")],
    "cd3e38f2e81e6fc2": [("歐方日程", "https://era4health.eu/calls/NanoDiagNCD2027.php")],
    "8d1b3bbdc1342078": [("教育部徵件公告", "https://proj.moe.edu.tw/GE/News_Content.aspx?n=6987&s=24815&sms=14744")],
    "23fd47c4a48795b7": [("數位產業署", "https://moda.gov.tw/ADI/news/events/21748"),
             ("中小及新創企業署", "https://www.sme.gov.tw/article-tw-2275-15380"),
             ("商業發展署", "https://www.aoc.gov.tw/showPublic/833")],
}


def notice_kind(title):
    if re.search(r"檢核(?:複核)?結果公告|獎學金(?:得獎|正取)名單", title):
        return "結果公告，請查看名單與後續通知"
    if title.endswith("人數統計"):
        return "統計資料，非申請公告"
    if title.endswith(("修正公告", "修訂公告")) and re.search(r"計畫|作業須知", title):
        return "辦法修訂通知，申請期程另依計畫規定"
    return ""


def flags(quote, key):
    if key == "fund" and "請學校" in quote:
        return "學校送件，學生請另查校內期限"
    if key == "study" and "補件" in quote:
        return "限入學許可補件"
    if key == "study" and "報名" in quote:
        return "網路報名"
    if "提送成果報告" in quote:
        return "成果報告，非新案申請"
    if key == "nstc":
        return "徵求截止"
    return "期限"


def show_notice(row, key, now, stale, counts):
    status = row["status"]
    groups = ["all", key]
    missing = status == "missing"
    if key in ("fund", "study", "youth"):
        groups.append("student")
    if not stale and status in ("new", "changed"):
        groups.append("updated")
    if missing or stale:
        groups.append("stale")
    signature = sha256("\n".join(row[f] for f in ("url", "title", "published", "body")).encode()).hexdigest()[:16]
    note, checked = SUPPLEMENTS.get(signature, ("", []))
    deadlines = [dict(date=d, time=t, label=label, quote=q) for d, t, label, q in checked]
    deadlines = deadlines or sorted(row["deadlines"], key=lambda d: (d["date"], d["time"] or "23:59"))
    info = notice_kind(row["title"]) if not deadlines else ""
    today = now[:10]
    # Omit concluded rounds and notices with contradictory dates or attachments.
    if signature in WITHHELD or (info and re.match(r"11[34]學年", row["title"])):
        return None
    dates, active = [], []
    accepting = False
    if note or info:
        dates.append(f'<p class="check">{h(note or info)}</p>')
    for label, url in REFERENCES.get(signature, []):
        dates.append(f'<a href="{h(url)}" target="_blank" rel="noopener noreferrer">{h(label)} ↗</a> ')
    for d in deadlines:
        day, clock = d["date"], d["time"]
        remaining = (date.fromisoformat(day) - date.fromisoformat(today)).days
        expired = day < today or (day == today and clock and clock <= now[11:])
        if expired:
            continue
        label = d.get("label") or flags(d["quote"], key)
        followup = label.startswith(("限入學許可補件", "成果報告")) or bool(
            re.match(r"^(?:補件|補正|繳交成果報告)", d["quote"].strip()))
        if not followup:
            accepting = True
        warning = row["published"] and day < row["published"]
        if not followup and not missing and not stale and not warning:
            active.append(day)
        tag = "早於發布日，請核對" if warning else (
            "今天" if not remaining else f"還有 {remaining} 天")
        if followup and "補件" in d["quote"]:
            tag += "（僅補件）"
        if stale or missing:
            tag = "舊資料"
        tone = "past" if stale or missing else "soon" if remaining <= 14 else "live"
        until = day + (" " + clock if clock else "")
        extra = ' data-followup' if followup else ''
        dates.append(f'<div class="deadline {tone}" data-until="{h(until)}"{extra}><div><b>{h(day)} {h(clock)}</b> '
                     f'<span>{tag}</span></div><div><strong>{h(label)}</strong> '
                     f'{h(d["quote"])}</div></div>')
    if deadlines and not accepting:
        return None
    if active:
        groups.append("open")
        if active[0] <= (date.fromisoformat(today) + timedelta(days=30)).isoformat():
            groups.append("soon")
    elif info and not (missing or stale):
        groups.append("info")
    elif not (missing or stale):
        groups.append("verify")
    if not deadlines and not (info or note):
        note = "未能確認截止日，請查看原文及附件"
        excerpt = re.search(r"[^。\n]{0,14}截止日期分別為[^。\n，]{1,78}", row["body"])
        if excerpt:
            note = "有多個日期，請核對年份與適用項目。原文節錄「" + h(excerpt[0]) + "」"
        dates.append(f'<p class="check">{note}</p>')
    counts.update(groups)
    label = "上次資料" if stale else LABELS[status]
    tag = f'<em>{label}</em>' if label else ""
    meta = "　發布 " + h(row["published"]) if row["published"] else "　依官網徵求期間"
    changes = ""
    if row["diff"]:
        parts = "".join(f'<p class="{"old" if s.startswith("-") else "add"}">{h(s)}</p>'
                        for s in row["diff"].splitlines() if s)
        changes = (f'<details {"open" if status=="changed" else ""}><summary>最近一次修改 '
                   f'{h(row["edited"])}　− 舊文 / ＋ 新文</summary>{parts}</details>')
    target = link(row["url"], "簡章日程表" if key == "study" else "官方原文")
    item = f"""<article data-groups="{' '.join(groups)}" data-source="{key}">
      <div class="top"><div>{tag}{h(SOURCES[key][0])}{meta}</div>{target}</div>
      <h2>{h(row['title'])}</h2>{''.join(dates)}{changes}</article>"""
    priority = 0 if "updated" in groups else 4 if stale or missing else (
        1 if active else 2 if "verify" in groups else 3)
    rank = active[0] if active else -int((row["published"] or "0000-00-00").replace("-", ""))
    return (priority, str(rank) if priority == 0 else rank), item


def render(state):
    now = state["time"]
    counts, items, sources, options = Counter(), [], [], []
    errors = []
    for key, src in state["sources"].items():
        name, url = SOURCES[key]
        rows = src["items"].values()
        error = src["error"]
        rendered = [entry for row in rows if (entry := show_notice(row, key, now, bool(error), counts))]
        items.extend(rendered)
        options.append(f'<option value="{key}">{name}</option>')
        stamp = h(src["checked"]) or "尚無成功紀錄"
        if error:
            errors.append(f"{name}　{h(error)}。最近成功時間　{stamp}")
        sources.append(f'<li>{link(url, name)} <span>{"未更新" if error else "已檢查"}　{stamp}</span></li>')
    warn = f'<div class="issue" role="alert">{"<br>".join(errors)}</div>' if errors else ""
    filters = [("all", "全部"), ("student", "獎學金與青領"), ("updated", "新增與修改"),
               ("soon", "30 天內到期"), ("open", "期限未過"), ("verify", "需核對"),
               ("info", "結果與資訊"), ("stale", "舊資料")]
    chips = "".join(f'<button data-tab="{key}" aria-pressed="{str(key=="all").lower()}">'
                    f'{name} <b>{counts[key]}</b></button>' for key, name in filters)
    initial = all(row["status"] == "base" for s in state["sources"].values() for row in s["items"].values())
    note = "初次收錄，不計為新增" if items and initial else "與各來源上次成功讀取的內容比對"
    reviews = []
    for key, ident, deadline in (("study", "116年", "2027-02-03 12:00"), ("youth", "51", "2027-03-02 12:00")):
        src = state["sources"].get(key, {})
        item = src.get("items", {}).get(ident)
        if now < deadline and (not item or src["error"] or item["status"] == "missing" or item.get("edited")
                or not any(d["date"] + " " + d["time"] == deadline for d in item["deadlines"])):
            reviews.append(f'<p class="issue" data-review="{key}">{SOURCES[key][0]}的公告有異動或未能核對，請查最新原文。</p>')
    base = Path(__file__).parent
    template = (base / "view.html").read_text(encoding="utf-8")
    board = Template(template).substitute(
        stamp_label="最後更新" if len(sources) > len(errors) else "最後檢查",
        checked=h(now), count=len(items), ok=len(sources)-len(errors), total=len(sources),
        note=note, warn=warn, reviews="".join(reviews), sources="".join(sources), options="".join(options), filters=chips,
        records="".join(item for _, item in sorted(items, key=lambda x: x[0])))
    shell = (base / "matcher.html").read_text(encoding="utf-8")
    # Publish only the reviewed data. Keep historical records outside the static page.
    intakes = (base / "intakes.js").read_text(encoding="utf-8")
    approved, _ = json.JSONDecoder().raw_decode(intakes.split("const intakes = ", 1)[1])
    for filename in ("schools.js", "grants.js", "resources.js", "intakes.js", "matching.js", "app.js"):
        script = (base / filename).read_text(encoding="utf-8")
        if filename == "grants.js":
            grants, _ = json.JSONDecoder().raw_decode(script.split("const campusGrants = ", 1)[1])
            listed = [{**g, **approved[g["id"]]} for g in grants if g["id"] in approved]
            script = "const campusGrants = " + json.dumps(listed, ensure_ascii=False).replace("<", "\\u003c") + ";"
        elif filename == "resources.js":
            script = script.split("const departmentNotices =", 1)[0]
        elif filename == "matching.js":
            script = re.sub(r"    // archive:start.*?    // archive:end\n", "", script, flags=re.S)
        shell = shell.replace(f'<script src="{filename}"></script>', f"<script>\n{script}\n</script>")
    # Only trust scripts from the bundled files, never from announcement data.
    trusted = BeautifulSoup(template + shell, "html.parser").find_all("script", src=False)
    hashes = " ".join("'sha256-" + b64encode(sha256(s.string.encode()).digest()).decode() + "'" for s in trusted)
    shell = shell.replace("script-src 'self' file:", "script-src " + hashes)
    return shell.split("<!--BOARD-->")[0] + board + shell.split("<!--END-BOARD-->")[1]
