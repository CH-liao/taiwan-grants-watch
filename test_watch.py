import unittest
from base64 import b64encode
from hashlib import sha256
from copy import deepcopy
from unittest.mock import Mock, patch

from bs4 import BeautifulSoup

from watch import compare, render
from sources import allowed_url, news_rows, schedule


URL = "https://www.edu.tw/scholarshipinfo/Default.aspx"
FIRST = "2026-12-26 12:30"
NEXT = "2026-12-26 13:30"


class WatchTests(unittest.TestCase):
    def setUp(self):
        self.notice = {
            "id": "test", "title": "測試獎學金", "url": URL, "published": "2026-12-24",
            "body": "申請截止：116年1月8日下午5時",
        }
        self.base = compare({}, {"fund": [self.notice.copy()]}, FIRST)

    def test_first_read_sets_baseline(self):
        source = self.base["sources"]["fund"]
        self.assertEqual(source["checked"], FIRST)
        self.assertFalse(source["error"])
        item = source["items"]["test"]
        self.assertEqual(item["status"], "base")
        self.assertEqual(item["deadlines"], [
            {"date": "2027-01-08", "time": "17:00", "quote": self.notice["body"]},
        ])

    def test_new_and_unchanged(self):
        added = dict(self.notice, id="second", title="第二筆測試獎學金")
        state = compare(self.base, {"fund": [added, self.notice]}, NEXT)
        items = state["sources"]["fund"]["items"]
        self.assertEqual(items["second"]["status"], "new")
        self.assertEqual(items["test"]["status"], "same")

    def test_changed_deadline_replaces_old_date_and_keeps_evidence(self):
        updated = dict(self.notice, body="申請截止：116年1月15日下午5時")
        state = compare(self.base, {"fund": [updated]}, NEXT)
        item = state["sources"]["fund"]["items"]["test"]
        self.assertEqual(item["status"], "changed")
        self.assertEqual(item["deadlines"], [
            {"date": "2027-01-15", "time": "17:00", "quote": updated["body"]},
        ])
        self.assertIn("1月8日", item["diff"])
        self.assertIn("1月15日", item["diff"])

    def test_failed_read_keeps_last_success(self):
        previous = deepcopy(self.base["sources"]["fund"]["items"])
        state = compare(self.base, {"fund": "測試讀取失敗"}, NEXT)
        source = state["sources"]["fund"]
        self.assertIn("測試讀取失敗", source["error"])
        self.assertEqual(source["checked"], FIRST)
        self.assertEqual(source["items"], previous)

    def test_missing_from_list_retains_notice(self):
        other = dict(self.notice, id="other", title="另一筆測試獎學金")
        state = compare(self.base, {"fund": [other]}, NEXT)
        item = state["sources"]["fund"]["items"]["test"]
        self.assertEqual(item["status"], "missing")
        self.assertEqual(item["title"], self.notice["title"])
        self.assertEqual(item["body"], self.notice["body"])

    def test_untrusted_title_cannot_insert_html(self):
        title = "測試獎學金<script>untrustedTitle()</script>"
        state = compare({}, {"fund": [dict(self.notice, title=title)]}, FIRST)
        page = render(state)
        self.assertIn("測試獎學金", page)
        self.assertNotIn("<script>untrustedTitle()</script>", page)

    def test_matcher_date_is_independent_of_notice_check_time(self):
        updated = compare(self.base, {"fund": [self.notice]}, "2027-01-03 09:15")
        page = BeautifulSoup(render(updated), "html.parser")
        edition = page.select_one("#matches .intro .updated time")
        self.assertEqual(edition.text, edition["datetime"].replace("-", "/"))
        stamp = page.select_one("#notices .updated")
        self.assertEqual(stamp.span.text, "最後更新")
        self.assertEqual(stamp.time.text, updated["time"])
        self.assertEqual(stamp.time["datetime"], "2027-01-03 09:15+08:00")
        failed = compare(updated, {"fund": "無法連線"}, "2027-01-04 10:00")
        report = BeautifulSoup(render(failed), "html.parser")
        self.assertEqual(report.select_one("#notices .updated span").text, "最後檢查")
        self.assertEqual(report.select_one("#matches .updated time").text, edition.text)
        self.assertIn(updated["time"], report.select_one("#notices .issue").text)

    def test_offline_scripts_match_policy(self):
        title = "<ScRiPt>unexpected()</ScRiPt>"
        state = compare({}, {"fund": [dict(self.notice, title=title)]}, FIRST)
        page = BeautifulSoup(render(state), "html.parser")
        self.assertEqual(page.select_one("article h2").get_text(), title)
        policy = page.find("meta", attrs={"http-equiv": "Content-Security-Policy"})["content"]
        allowed = policy.split("script-src ", 1)[1].split(";")[0].split()
        scripts = page.find_all("script")
        self.assertEqual(len(scripts), 7)
        self.assertIn("const campusGrants =", scripts[2].string)
        self.assertIn("const campusSites =", scripts[3].string)
        self.assertNotIn("const departmentNotices =", scripts[3].string)
        self.assertIn("const intakes =", scripts[4].string)
        self.assertNotIn("nchu-math-jen", scripts[2].string)
        self.assertNotIn("scu-h-ho", scripts[2].string)
        self.assertNotIn('id:"ntust"', scripts[5].string)
        self.assertIn("ntust-me-emi-115-1", scripts[2].string)
        self.assertIn("const schools =", scripts[1].string)
        self.assertIn("國立臺灣科技大學", scripts[1].string)
        self.assertCountEqual(allowed, [
            "'sha256-" + b64encode(sha256(script.string.encode()).digest()).decode() + "'"
            for script in scripts
        ])

    def test_offline_report_flags_edited_or_unavailable_linked_notices(self):
        row = dict(self.notice, id="51", body="申請截止：116年3月2日中午12時")
        state = compare({}, {"youth": [row]}, FIRST)
        page = BeautifulSoup(render(state), "html.parser")
        self.assertTrue(page.select_one("form#profile"))
        self.assertTrue(page.select_one("dialog#picker"))
        self.assertFalse(page.select("script[src], #offline"))
        self.assertEqual(len(page.select("#notices article")), 1)
        self.assertTrue(page.select_one('[data-review="study"]'))
        self.assertFalse(page.select_one('[data-review="youth"]'))
        for update in ("測試連線失敗", [dict(row, title="變更資格")], [dict(row, id="52")]):
            updated = compare(state, {"youth": update}, NEXT)
            self.assertIn('data-review="youth"', render(updated))

    def test_source_urls(self):
        self.assertTrue(allowed_url(URL))
        for url in (
            "https://www.edu.tw.example.org/",
            "https://www.edu.tw@example.org/",
            "https://user:pass@www.edu.tw/",
            "https://www.edu.tw:8443/",
            "https://www.edu.tw:invalid/",
        ):
            with self.subTest(url=url):
                self.assertFalse(allowed_url(url))

    def test_closed_at_noon_and_missing_time_are_distinct(self):
        row = dict(self.notice, body="報名截止：115年12月26日中午12時。補件截止：115年12月26日")
        state = compare({}, {"fund": [row]}, NEXT)
        page = BeautifulSoup(render(state), "html.parser")
        self.assertIsNone(page.article)
        self.assertFalse(page.select('[data-tab="expired"]'))

    def test_keep_only_remaining_application_round(self):
        row = dict(self.notice, body="第一梯報名截止：115年12月26日中午12時。第二梯報名截止：115年12月26日")
        page = BeautifulSoup(render(compare({}, {"fund": [row]}, NEXT)), "html.parser")
        self.assertFalse(page.select(".deadline.past"))
        self.assertEqual(page.select_one('[data-tab="all"] b').text, "1")
        self.assertEqual(len(page.select(".deadline.soon")), 1)
        self.assertIn("open", page.article["data-groups"])

    def test_result_and_statistics_are_not_missing_application_dates(self):
        for title in ["第1次定期檢核複核結果公告", "獎學金得獎名單", "留學研習人數統計"]:
            state = compare({}, {"fund": [dict(self.notice, title=title, body="詳附件")]}, FIRST)
            page = BeautifulSoup(render(state), "html.parser")
            self.assertIn("info", page.article["data-groups"].split())
            self.assertNotIn("未能確認截止日", page.article.text)

    def test_reviewed_deadline_does_not_survive_source_changes(self):
        row = dict(self.notice, body="詳附件")
        key = sha256("\n".join(row[f] for f in ("url", "title", "published", "body")).encode()).hexdigest()[:16]
        with patch.dict("report.SUPPLEMENTS", {key: ("", [("2026-12-26", "12:30", "測試", "說明")])}):
            state = compare({}, {"fund": [row]}, FIRST)
            page = BeautifulSoup(render(state), "html.parser")
            self.assertIsNone(page.article)
            state = compare(state, {"fund": [dict(row, body="已延期，另行通知")]}, NEXT)
            self.assertNotIn("2026-12-26 12:30", render(state))

    def test_conflict_references_apply_only_to_the_reviewed_notice(self):
        row = dict(self.notice, body="詳附件")
        key = sha256("\n".join(row[f] for f in ("url", "title", "published", "body")).encode()).hexdigest()[:16]
        with patch.dict("report.SUPPLEMENTS", {key: ("兩份文件的年度不同", [])}), \
                patch.dict("report.REFERENCES", {key: [("查核時的要點", URL)]}):
            page = BeautifulSoup(render(compare({}, {"fund": [row]}, FIRST)), "html.parser")
            self.assertIn("verify", page.article["data-groups"].split())
            self.assertIn("兩份文件的年度不同", page.article.text)
            self.assertIn("查核時的要點", page.article.text)
            revised = compare({}, {"fund": [dict(row, body="期限另行通知")]}, NEXT)
            self.assertNotIn("查核時的要點", render(revised))

    def test_last_edit_survives_unmodified_refresh(self):
        updated = dict(self.notice, body="申請截止：116年1月22日")
        state = compare(self.base, {"fund": [updated]}, NEXT)
        item = compare(state, {"fund": [updated]}, NEXT)["sources"]["fund"]["items"]["test"]
        self.assertEqual(item["status"], "same")
        self.assertIn("1月8日", item["diff"])

    def test_both_fund_list_layouts(self):
        root = BeautifulSoup("""
        <dl><div><a href="News_Content.aspx?s=1">A</a><b>115-12-01</b></div></dl>
        <li><div><b>115-12-02</b><a href="News_Content.aspx?s=2">B</a></div></li>
        """, "html.parser")
        detail = BeautifulSoup('<div id="ContentPlaceHolder1_divcontent">請查閱附件</div>', "html.parser")
        with patch("sources.page", return_value=detail), patch("sources.sleep"):
            result = list(news_rows(root, URL, "fund"))
        self.assertEqual([row["published"] for row in result], ["2026-12-01", "2026-12-02"])

    def test_old_pdf_reader_is_not_used(self):
        with patch("sources.pypdf_version", "6.16.2"), patch("sources.PdfReader") as reader:
            with self.assertRaisesRegex(ValueError, "pypdf"):
                schedule(b"%PDF-1.7")
            reader.assert_not_called()

    def test_pdf_schedule_excludes_dates_outside_submission_windows(self):
        sheet = Mock()
        sheet.extract_text.return_value = (
            "重要事項日程表\n【報名】116 年 1 月 3 日起至\n116 年 2 月 1 日中午12:00截止\n"
            "【補件】116年3月3日下午5時截止\n116年6月1日公布錄取名單")
        with patch("sources.PdfReader", return_value=Mock(pages=[sheet])):
            number, body = schedule(b"%PDF-1.7")
        self.assertEqual(number, 1)
        self.assertNotIn("錄取", body)
        self.assertIn("【補件】", body)


if __name__ == "__main__":
    unittest.main()
