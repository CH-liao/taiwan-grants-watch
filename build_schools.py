"""Build the school selector from MOE data and reviewed department updates (see README)."""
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


def supplement(folder):
    """Match the additional schools in MOE's 114 directory, excluding school-wide placeholders."""
    with (folder / "ulistaddress.csv").open(encoding="utf-8-sig", newline="") as f:
        campuses = {row[1]: row for row in list(csv.reader(f))[3:] if row[3] in ("空中大學", "宗教研修學院")}
    if len(campuses) != 10:
        raise ValueError("請核對 114 學年度空中大學及宗教研修學院名錄")
    result = {}
    with (folder / "ulistdepartmentlist_college.csv").open(encoding="utf-8-sig", newline="") as f:
        for row in list(csv.reader(f))[2:]:
            code, name = row[0], row[6].strip()
            if code not in campuses or not name or row[5] == "99999007":
                continue
            campus = campuses[code]
            if campus[4] != row[3]:
                raise ValueError(f"校名不符 {code}")
            kind = {"0A01": "national", "3A01": "local"}.get(code, "private")
            school = result.setdefault("u" + code, dict(name=campus[4], city=campus[9], type=kind, majors={}))
            # Degree offerings cross-checked against the 114 humanities register and both open universities.
            if campus[3] == "空中大學":
                level = "j" if name.endswith("科") else "b"
            else:
                level = "b" if code == "1R03" else "m"
            school["majors"][name] = level
    if len(result) != len(campuses):
        raise ValueError("新增學校缺少系所資料")
    return result


def extend_majors(schools):
    """Keep existing choice IDs when the official directory uses another spelling or grouping."""
    with Path(__file__).with_name("major_updates.csv").open(encoding="utf-8-sig", newline="") as f:
        for line, row in enumerate(csv.DictReader(f), 2):
            school = schools["u" + row["校碼"]]
            name, levels = row["選單名稱"], row["新增學制"]
            alias, note = row["搜尋別名"], row["異動提示"]
            majors = school["majors"]
            if (not name or not row["依據"] or set(levels) - set("bdmej")
                    or (not levels and name not in majors) or not (alias or note or levels)):
                raise ValueError(f"請核對 major_updates.csv 第 {line} 行")
            if levels:
                majors[name] = "".join(sorted(set(majors.get(name, "") + levels)))
            if alias:
                scope = row["別名學制"]
                if not scope or not set(scope) <= set(majors[name]):
                    raise ValueError(f"別名學制不符，請核對第 {line} 行")
                school.setdefault("aliases", {}).setdefault(name, {})[alias] = scope
            if note:
                notes = school.setdefault("notes", {})
                notes[name] = "、".join(filter(None, (notes.get(name), note)))


def build(folder):
    schools = catalogue(folder, "u", "u1_new.csv", "students.csv", 4)
    schools.update(supplement(folder))
    extend_majors(schools)
    schools.update(catalogue(folder, "h", "high.csv", "base2.csv", 6))
    if schools["u0022"]["name"] != "國立臺灣科技大學":
        raise ValueError("請先核對臺科大比對規則")
    lines = [f'  "{key}":' + json.dumps(entry, ensure_ascii=False, separators=(",", ":"))
             for key, entry in schools.items()]
    script = ("// 教育部 114 學年度名錄及 115 學年度校系異動。資料來源和使用條款見 README.md\n"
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
