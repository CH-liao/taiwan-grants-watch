"""Fetch official public announcements, compare locally and write a static report."""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from difflib import ndiff
from pathlib import Path

HERE = Path(__file__).resolve().parent


def prepare_pdf_reader():
    """Use a verified wheel for this run only, without replacing installed packages."""
    from importlib.metadata import version

    if tuple(map(int, version("pypdf").split(".")[:2])) >= (7, 2):
        return

    import os
    import subprocess
    from hashlib import sha256
    from tempfile import TemporaryDirectory

    lock = (HERE / "requirements.lock").read_text(encoding="utf-8").replace("\\\n", "")
    entry = next(line for line in lock.splitlines() if line.startswith("pypdf=="))
    pin, *hashes = entry.split()
    wheel = HERE / "__pycache__" / f"pypdf-{pin.removeprefix('pypdf==')}-py3-none-any.whl"

    def verified(path):
        return path.is_file() and "--hash=sha256:" + sha256(path.read_bytes()).hexdigest() in hashes

    if not verified(wheel):
        print("正在準備安全版 PDF 讀取套件，僅首次需下載。", flush=True)
        wheel.parent.mkdir(exist_ok=True)
        with TemporaryDirectory(dir=wheel.parent) as folder:
            spec = Path(folder) / "pdf.txt"
            spec.write_text(entry, encoding="utf-8")
            subprocess.run([
                sys.executable, "-I", "-m", "pip", "--isolated", "--disable-pip-version-check",
                "download", "--quiet", "--no-input", "--no-cache-dir", "--no-deps", "--only-binary=:all:",
                "--index-url", "https://pypi.org/simple", "--require-hashes", "-r", spec,
                "--dest", folder, "--retries", "1",
            ], env=dict(os.environ, PIP_CONFIG_FILE=os.devnull), check=True, timeout=45)
            candidate = Path(folder) / wheel.name
            if not verified(candidate):
                raise ValueError("PDF 套件雜湊不符")
            candidate.replace(wheel)
    sys.path.insert(0, str(wheel))


# report imports sources, which loads pypdf at import time.
if __name__ == "__main__":
    try:
        prepare_pdf_reader()
    except Exception:
        print("無法準備安全版 PDF 讀取套件，請依 README 更新套件。仍會核對其他公告。", file=sys.stderr)

from deadlines import find_deadlines
from report import render
from sources import SOURCES, collect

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
