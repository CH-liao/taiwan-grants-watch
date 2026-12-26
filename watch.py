"""Fetch official public announcements, compare locally and write a static report."""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from difflib import ndiff
from pathlib import Path

from deadlines import find_deadlines
from report import render
from sources import SOURCES, collect

HERE = Path(__file__).resolve().parent
TW = timezone(timedelta(hours=8))


def text_lines(item):
    return [item["title"], item["published"], *item["body"].splitlines()]


def compare(old, batches, now):
    sources = old.get("sources", {}).copy()
    for key, rows in batches.items():
        prior = sources.get(key, {"checked": "", "items": {}})
        if isinstance(rows, str) or not rows:
            sources[key] = dict(prior, error=rows or "未取得公告，保留前次資料")
            continue
        before = prior["items"]
        items = {}
        for row in rows:
            prev = before.get(row["id"])
            delta = ""
            status = "new" if prior["checked"] else "base"
            if prev:
                left, right = text_lines(prev), text_lines(row)
                delta = "\n".join(s for s in ndiff(left, right) if s.startswith(("- ", "+ ")))
                if row["url"] != prev["url"]:
                    delta += "\n- 原文連結舊址 " + prev["url"] + "\n+ 原文連結新址 " + row["url"]
                status = "changed" if delta else "same"
            # The NSTC period field takes priority over dates inside a project description.
            evidence = row["body"].splitlines()[0] if key == "nstc" else row["body"] + "\n" + row["title"]
            items[row["id"]] = dict(row, status=status, deadlines=find_deadlines(evidence),
                                    diff=delta or (prev or {}).get("diff", ""),
                                    edited=now if delta else (prev or {}).get("edited", ""))
        for ident, prev in before.items():
            if ident not in items:
                items[ident] = dict(prev, status="missing")
        sources[key] = {"checked": now, "error": "", "items": items}
    return {"time": now, "sources": sources}


def read_source(key):
    try:
        rows = collect(key)
        print(f"{SOURCES[key][0]}　{len(rows)} 筆", flush=True)
        return rows
    except Exception as exc:
        print(f"{SOURCES[key][0]}　{type(exc).__name__} {exc}", file=sys.stderr)
        return f"讀取失敗（{type(exc).__name__}），請直接查閱官方清單"


def save(state):
    report = render(state)
    for name, data in (("index.html", report), ("state.json", json.dumps(state, ensure_ascii=False))):
        path = HERE / name
        temp = path.with_suffix(path.suffix + ".part")
        temp.write_text(data, encoding="utf-8")
        temp.replace(path)


def main():
    snapshot = HERE / "state.json"
    old = json.loads(snapshot.read_text(encoding="utf-8")) if snapshot.exists() else {}
    if snapshot.exists() and (not isinstance(old.get("sources"), dict) or not old.get("time")):
        raise ValueError("紀錄格式不符，未覆寫原檔")
    print("正在核對官方公告，請稍候…", flush=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        batches = dict(zip(SOURCES, pool.map(read_source, SOURCES)))
    state = compare(old, batches, datetime.now(TW).strftime("%Y-%m-%d %H:%M"))
    save(state)
    print(HERE / "index.html")
    return int(any(src["error"] for src in state["sources"].values()))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print(f"無法完成更新，請保留原紀錄並檢查檔案。{error}", file=sys.stderr)
        sys.exit(2)
