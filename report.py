from base64 import b64encode
from collections import Counter
from datetime import date, timedelta
from hashlib import sha256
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


def flags(quote, key):
    if key == "fund" and "請學校" in quote:
        return "學校送件，學生請另查校內期限"
    if key == "study" and "補件" in quote:
        return "限入學許可補件"
    if key == "study" and "報名" in quote:
        return "網路報名"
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
    deadlines = sorted(row["deadlines"], key=lambda d: (d["date"], d["time"] or "23:59"))
    today = now[:10]
    dates, active = [], []
    for d in deadlines:
        day, clock = d["date"], d["time"]
        remaining = (date.fromisoformat(day) - date.fromisoformat(today)).days
        expired = day < today or (day == today and clock and clock <= now[11:])
        warning = row["published"] and day < row["published"]
        if not expired and not missing and not stale and not warning:
            active.append(day)
        tag = "早於發布日，請核對" if warning else "日期已過" if expired else (
            "今天" if not remaining else f"還有 {remaining} 天")
        if stale or missing:
            tag = "舊資料"
        tone = "past" if expired or stale or missing else "soon" if remaining <= 14 else "live"
        dates.append(f'<div class="deadline {tone}"><div><b>{h(day)} {h(clock)}</b> '
                     f'<span>{tag}</span></div><div><strong>{flags(d["quote"],key)}</strong> '
                     f'{h(d["quote"])}</div></div>')
    if active:
        groups.append("open")
        if active[0] <= (date.fromisoformat(today) + timedelta(days=30)).isoformat():
            groups.append("soon")
    elif not (missing or stale):
        groups.append("expired" if deadlines and not any(x["date"] < row["published"] for x in deadlines) else "verify")
    if not deadlines:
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
        n = sum(row["status"] != "missing" for row in rows)
        options.append(f'<option value="{key}">{name}</option>')
        stamp = h(src["checked"]) or "尚無成功紀錄"
        if error:
            errors.append(f"{name}　{h(error)}。最近成功時間　{stamp}")
        sources.append(f'<li>{link(url, name)} <span>{"未更新" if error else str(n)+" 則"}　{stamp}</span></li>')
        items += [show_notice(row, key, now, bool(error), counts) for row in rows]
    warn = f'<div class="issue" role="alert">{"<br>".join(errors)}</div>' if errors else ""
    filters = [("all", "全部"), ("student", "獎學金與青領"), ("updated", "新增與修改"),
               ("soon", "30 天內到期"), ("open", "期限未過"), ("verify", "需核對"),
               ("expired", "期限已過"), ("stale", "舊資料")]
    chips = "".join(f'<button data-tab="{key}" aria-pressed="{str(key=="all").lower()}">'
                    f'{name} <b>{counts[key]}</b></button>' for key, name in filters)
    initial = all(row["status"] == "base" for s in state["sources"].values() for row in s["items"].values())
    note = "初次收錄，不計為新增" if items and initial else "與各來源上次成功讀取的內容比對"
    reviews = []
    for key, ident, deadline in (("study", "116年", "2027-02-03 12:00"), ("youth", "51", "2027-03-02 12:00")):
        src = state["sources"].get(key, {})
        item = src.get("items", {}).get(ident)
        if (not item or src["error"] or item["status"] == "missing" or item.get("edited")
                or not any(d["date"] + " " + d["time"] == deadline for d in item["deadlines"])):
            reviews.append(f'<p class="issue" data-review="{key}">{SOURCES[key][0]}的公告有異動或未能核對，請查最新原文。</p>')
    base = Path(__file__).parent
    template = (base / "view.html").read_text(encoding="utf-8")
    board = Template(template).substitute(
        checked=h(now), count=len(items), ok=len(sources)-len(errors), total=len(sources),
        note=note, warn=warn, reviews="".join(reviews), sources="".join(sources), options="".join(options), filters=chips,
        records="".join(item for _, item in sorted(items, key=lambda x: x[0])))
    shell = (base / "matcher.html").read_text(encoding="utf-8")
    for filename in ("schools.js", "grants.js", "resources.js", "matching.js", "app.js"):
        script = (base / filename).read_text(encoding="utf-8")
        shell = shell.replace(f'<script src="{filename}"></script>', f"<script>\n{script}\n</script>")
    # Only trust scripts from the bundled files, never from announcement data.
    trusted = BeautifulSoup(template + shell, "html.parser").find_all("script", src=False)
    hashes = " ".join("'sha256-" + b64encode(sha256(s.string.encode()).digest()).decode() + "'" for s in trusted)
    shell = shell.replace("script-src 'self' file:", "script-src " + hashes)
    return shell.split("<!--BOARD-->")[0] + board + shell.split("<!--END-BOARD-->")[1]
