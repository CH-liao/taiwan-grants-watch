"""Build the offline 114 school selector from four Ministry of Education CSVs (see README)."""
import csv
import json
from pathlib import Path
import sys

YEAR = "114"
# Seven-year and 4+X courses are shown without a level filter only.
LEVEL = {"B 學士": "b", "B 四技": "b", "C 二技": "b", "C 二年制": "b",
         "M 碩士": "m", "D 博士": "d", "2 二專": "j", "5 五專": "ej",
         "5 七年": "-", "X 4+X": "-"}


def rows(folder, filename):
    with (folder / filename).open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            if row["學年度"] == YEAR:
                yield row


def catalogue(folder, prefix, registry, departments, width):
    registered = {r["代碼"].zfill(width): r for r in rows(folder, registry)}
    result = {}
    for item in rows(folder, departments):
        code = item["學校代碼"].zfill(width)
        if code not in registered or item["等級別"] == "J":  # 附設國中部
            continue
        school = registered[code]
        name = school["學校名稱"].strip()
        major = item["科系名稱"].strip()
        if not major or not name or item["學校名稱"].strip() != name:
            raise ValueError(f"請核對校系 {code} {name}")
        city = school["縣市名稱"].split("]")[-1]
        kind = {"公立": "national" if name.startswith("國立") else "local",
                "私立": "private"}[school["公/私立"]]
        entry = result.setdefault(prefix + code, dict(name=name, city=city, type=kind, majors={}))
        levels = "h" if prefix == "h" else LEVEL[item["等級別"]]
        choices = entry["majors"]
        choices[major] = "".join(sorted(set(choices.get(major, "") + levels)))
    if not result:
        raise ValueError(f"{departments} 無可用校系，請核對學年度與欄位")
    return result


def build(folder):
    schools = catalogue(folder, "u", "u1_new.csv", "students.csv", 4)
    schools.update(catalogue(folder, "h", "high.csv", "base2.csv", 6))
    if schools["u0022"]["name"] != "國立臺灣科技大學":
        raise ValueError("請先核對臺科大比對規則")
    lines = [f'  "{key}":' + json.dumps(entry, ensure_ascii=False, separators=(",", ":"))
             for key, entry in schools.items()]
    script = ("// 教育部統計處 114 學年度校系資料，依政府資料開放授權條款第 1 版整理。來源見 README.md\n"
              "const schools = {\n" + ",\n".join(lines) + "\n};\n"
              'if (typeof module !== "undefined") module.exports = schools;\n')
    path = Path(__file__).with_name("schools.js")
    temp = path.with_suffix(".js.part")
    temp.write_text(script.replace("<", "\\u003c"), encoding="utf-8", newline="\n")
    temp.replace(path)
    print(f"{len(schools)} 所學校，{sum(len(s['majors']) for s in schools.values())} 筆校系組合")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("用法：python build_schools.py <CSV 資料夾>")
    build(Path(sys.argv[1]))
