"""Extract explicit deadlines from Taiwan notices, retaining the original evidence."""

import re
from datetime import date


_WIDE = str.maketrans("０１２３４５６７８９：／．－", "0123456789:/.-")
_STAMP = re.compile(
    r"(?<!\d)(?:(?P<year>\d{3,4})\s*(?:年|[./-])\s*)?"
    r"(?P<month>\d{1,2})\s*(?:月|[./-])\s*(?P<day>\d{1,2})(?!\d)\s*[日號]?"
    r"\s*(?:[（(]\s*(?:星期|週|禮拜)?[一二三四五六日天]\s*[）)])?\s*"
    r"(?:(?P<period>上午|下午|凌晨|晚上|中午)?\s*(?P<hour>\d{1,2})\s*"
    r"(?::\s*(?P<minutes>\d{2})|[時點]\s*(?P<mins>\d{1,2}|半)\s*分?|[時點]))?"
)
_RANGE = re.compile(r"\s*起?\s*(?:至|到|~|～|–|—|-)\s*(?:同年|民國)?\s*")
_ACTION = re.compile(
    r"申請|報名|報到|報考|受理|註冊|選課|登記|繳交|繳費|繳款|繳回|填報|填寫|填表|"
    r"送件|收件|交件|投件|徵件|徵求|投稿|補件|補正|寄送|送達|檢送|提交|提送|函送|上傳|回覆|回傳"
)
_DEADLINE = re.compile(
    r"(?:截止(?:日(?:期)?|時間|期限)?|期限|限期|延長至|延後至|延期至|延至|最遲)"
    r"[\s:為至到於是]*(?:中華民國|民國)?\s*$"
)
_EVENT = re.compile(
    r"(?:公告|發布|活動|說明會|講座|會議|考試|上課|研習|舉辦|辦理|出生|聘期|執行)"
    r"(?:日期|時間|期間|日)?[\s:為自從]*(?:延後至|延期至|延長至|延至)?$"
)


def _clock(match):
    if not match["hour"]:
        return ""
    hour, period = int(match["hour"]), match["period"]
    minute = match["minutes"] or match["mins"] or "0"
    minute = 30 if minute == "半" else int(minute)
    if period:
        if not 1 <= hour <= 12 or (period == "中午" and hour != 12):
            return ""
        hour = hour % 12 + (12 if period in ("下午", "晚上", "中午") else 0)
    if hour > 23 or minute > 59:
        return ""
    return f"{hour:02}:{minute:02}"


def _is_deadline(left, right, paired):
    if _RANGE.match(right) or re.match(r"起|開放|開始", right) or _EVENT.search(left):
        return False
    if _DEADLINE.search(left) or re.match(r"(?:為|前)?截止(?!日期|時間|期限)", right):
        return True
    action = _ACTION.search(re.sub(r"，自?$", "", left).rsplit("，", 1)[-1])
    until = paired or re.search(r"(?:至|到)\s*(?:民國)?\s*$", left)
    if action and until:
        return True
    limit = re.match(r"(?:[（(]含[）)])?(?:以?前(?!往|後|夕|述)|為?止)", right)
    # A filing instruction can name the destination before the actual submission verb.
    upload = re.match(r"前，於[^，。]{1,30}，(?:上傳|提交|繳交)", right)
    return limit and (action or _ACTION.search(right.split("，")[0]) or upload)


def find_deadlines(text: str) -> list[dict]:
    """Only borrow a year from the start of an explicit date range."""
    found = {}
    for original in re.split(r"[。；;！？!?\r\n]", text):
        line = original.translate(_WIDE)
        previous = None
        for stamp in _STAMP.finditer(line):
            start, end = stamp.span()
            paired = previous and _RANGE.fullmatch(line[previous.end():start])
            first = previous if paired else stamp
            previous = stamp
            year = stamp["year"] or first["year"]
            if not year or int(year) == 0:
                continue
            try:
                value = date(int(year) + (1911 if len(year) == 3 else 0),
                             int(stamp["month"]), int(stamp["day"]))
                if not stamp["year"] and value < date(value.year, int(first["month"]), int(first["day"])):
                    continue  # A cross-year range needs both years.
            except ValueError:
                continue

            left = line[max(0, first.start() - 48):first.start()].rstrip()
            right = line[end:end + 36].lstrip()
            if not _is_deadline(left, right, paired):
                continue
            clock = _clock(stamp)
            quote = original[max(0, first.start() - 48):end + 36].strip()
            found.setdefault((value, clock), {"date": value.isoformat(), "time": clock, "quote": quote})
    return list(found.values())
