"""Public listings only. Never follow an arbitrary host from an announcement."""
import re
import unicodedata
from datetime import date
from io import BytesIO
from time import sleep
from urllib.parse import parse_qs, urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from bs4 import BeautifulSoup
from pypdf import PdfReader, __version__ as pypdf_version

SOURCES = {
    "fund": ("教育部接受捐助獎學基金會", "https://www.edu.tw/scholarshipinfo/Default.aspx"),
    "study": ("教育部留學獎學金", "https://depart.moe.edu.tw/ED2500/News.aspx?n=C4199356E3388C7E&sms=3565DBA474509F79"),
    "moe": ("教育部各司處補助", "https://www.edu.tw/News22.aspx?n=8DA931302D1852A3&sms=F87394FD43CD901F"),
    "yda": ("青年署補助", "https://www.yda.gov.tw/docList.aspx?uid=30327&pid=58"),
    "youth": ("青年生涯領航計畫", "https://ycnp.yda.gov.tw/default/index/announcement.list"),
    "nstc": ("國科會計畫徵求", "https://www.nstc.gov.tw/folksonomy/rfpList?l=ch"),
}
HOSTS = {urlsplit(url).hostname for _, url in SOURCES.values()} | {"ws.moe.edu.tw"}


def allowed_url(url):
    try:
        parts = urlsplit(url)
        return (parts.scheme == "https" and parts.netloc.lower() in HOSTS
                and not any(c in url for c in "\r\n\t\\"))
    except (ValueError, TypeError):
        return False


class OfficialRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not allowed_url(newurl):
            raise ValueError("重新導向至非預期網站")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url, limit=4_000_000):
    if not allowed_url(url):
        raise ValueError("來源網址不符")
    req = Request(url, headers={"User-Agent": "NoticeWatch/1.0 (public education notices)"})
    with build_opener(OfficialRedirect).open(req, timeout=15) as result:
        data = result.read(limit + 1)
        if len(data) > limit:
            raise ValueError("檔案超過讀取上限")
        return data, result.url


def page(url):
    data, _ = download(url)
    return BeautifulSoup(data.decode("utf-8-sig"), "html.parser")


def clean(s):
    return " ".join(s.split())


def content(node):
    if node is None:
        raise ValueError("找不到公告內文")
    for tag in node.select("script, style, noscript"):
        tag.decompose()
    for tag in node.select("p, br, li, tr, div"):
        tag.insert_after("\n")
    return "\n".join(filter(None, map(clean, node.get_text().splitlines())))


def iso(s):
    year, month, day = map(int, re.search(r"(\d{3,4})[-/](\d{1,2})[-/](\d{1,2})", s).groups())
    return date(year + 1911 if year < 1000 else year, month, day).isoformat()


def record(key, url, title, published, body):
    if not key or not allowed_url(url) or not title or not body:
        raise ValueError("公告欄位不完整")
    return dict(id=key, url=url, title=clean(title), published=published, body=body)


def schedule(data):
    if not data.startswith(b"%PDF-"):
        raise ValueError("簡章未傳回 PDF")
    if tuple(map(int, pypdf_version.split(".")[:2])) < (7, 2):
        raise ValueError("請依 README 更新 pypdf 至 7.2.0 以上，再解析簡章")
    pdf = PdfReader(BytesIO(data))
    for i, sheet in enumerate(pdf.pages[:5], 1):
        raw = unicodedata.normalize("NFKC", sheet.extract_text() or "")
        if "重要事項日程表" not in raw or "【" not in raw or "截止" not in raw:
            continue
        windows = re.findall(r"【[^】]{1,30}】[^【】]{1,140}?截止", raw)
        if windows:
            return i, "\n".join(re.sub(r"\s+", "", s) for s in windows)
    raise ValueError("簡章日程表格式不同，請核對原文")


def study_rows(root, url):
    for tr in root.select("#ContentPlaceHolder1_gvIndex tr"):
        cells = tr.select("td")
        if not cells:
            continue
        title = clean(cells[1].get_text(" ", strip=True)).removesuffix(".pdf").strip()
        if "留學獎學金" not in title or "簡章" not in title:
            continue
        link = cells[1].select_one("a[href]")
        pdf, actual = download(urljoin(url, link["href"]), 12_000_000)
        number, body = schedule(pdf)
        year = re.search(r"\d{3,4}年", title)[0]
        yield record(year, actual + f"#page={number}", title, iso(cells[0].text), body)


def research_rows(root, url):
    for a in root.select('tr td a.show_detail[href*="/rfpDetail/"]'):
        row = a.find_parent("tr")
        period = clean(row.select_one('td[headers="activityStartDate"]').get_text())
        summary = clean(row.select_one('td[headers="highlight"]').get_text())
        target = urljoin(url, a["href"])
        yield record(urlsplit(target).path, target, a.text, "", f"徵求期間：{period}\n{summary}")


def news_rows(root, url, source):
    selector, field = {
        "fund": ('a[href*="News_Content.aspx"]', "s"),
        "moe": ("#ContentPlaceHolder1_gvIndex tr td:nth-child(2) a[href]", "s"),
        "yda": (".news-box a.title[href]", "docid"),
        "youth": ("a.news-link[href]", "sn"),
    }[source]
    for anchor in root.select(selector):
        title = clean(anchor.text)
        link = urljoin(url, anchor["href"])
        params = parse_qs(urlsplit(link).query)
        if source == "fund":
            published = iso(anchor.parent.select_one("b").text)
        elif source == "moe":
            tr = anchor.find_parent("tr")
            published = iso(tr.select_one("td").text)
            if "News_Content" not in link:
                title = clean(tr.select("td")[1].get_text(" ", strip=True))
                yield record(link, url, title, published, "請至原公告清單查看附件。")
                continue
        elif source == "yda":
            published = iso(anchor.find_parent(class_="news-box").select_one(".date").text)
        else:
            title = clean(anchor.select_one(".news-item-title").text)
            if anchor.select_one(".category").get_text(strip=True) not in {"系統公告", "申請", "配套"}:
                continue
            year, month, day = [int(re.search(r"\d+", anchor.select_one("."+c).text)[0])
                                for c in ("year", "month", "day")]
            published = date(year, month, day).isoformat()

        key = params[field][0]
        sleep(0.2)
        details = page(link)
        if source in ("fund", "moe"):
            body = content(details.select_one("#ContentPlaceHolder1_divcontent"))
            files = details.select_one("#RelData1_divRelData")
            if files:
                body = (body + "\n" + content(files)).strip()
        elif source == "yda":
            body = content(details.select_one(".page-article .article"))
        else:
            body = content(details.select_one(".article-body"))
        yield record(key, link, title, published, body)


def collect(source):
    url = SOURCES[source][1]
    root = page(url)
    if source == "nstc":
        rows = list(research_rows(root, url))
    elif source == "study":
        rows = list(study_rows(root, url))
    else:
        rows = list(news_rows(root, url, source))
    if not rows or len({r["id"] for r in rows}) != len(rows):
        raise ValueError("清單為空或公告編號重複")
    return rows
