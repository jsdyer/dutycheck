"""Collect one named English CBSA tariff edition; standard-library XLSX reader."""
from collections import Counter
from datetime import datetime, timezone
from html import unescape
from io import BytesIO
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import gzip
import hashlib
import json
import re
import tempfile

ROOT = Path(__file__).resolve().parents[1]
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
COLUMNS = "MFN GT AUT NZT CCCT LDCT GPT UST MXT CIAT CT CRT IT NT SLT PT COLT JT PAT HNT KRT CEUT UAT CPTPT UKT CPUKT IDT".split()
SOURCE = ROOT / "edition"


def fetch(url, max_bytes):
    with urlopen(Request(url, headers={"User-Agent":"CoolCode-DutyCheck/1.0 (https://coolcode.ca/dutycheck/)"}), timeout=90) as response:
        data = response.read(max_bytes + 1)
        if len(data) > max_bytes or (response.headers.get("Content-Length") and len(data) != int(response.headers["Content-Length"])):
            raise ValueError("Incomplete or oversized CBSA resource")
        return data


def values(payload):
    with ZipFile(BytesIO(payload)) as workbook:
        shared = ["".join(t.text or "" for t in si.iter(NS + "t")) for si in ET.fromstring(workbook.read("xl/sharedStrings.xml"))]
        with workbook.open("xl/worksheets/sheet1.xml") as sheet:
            for _, row in ET.iterparse(sheet, events=("end",)):
                if row.tag != NS + "row":
                    continue
                record = {}
                for cell in row.findall(NS + "c"):
                    column = re.match(r"[A-Z]+", cell.get("r")).group()
                    val = cell.findtext(NS + "v", "")
                    record[column] = shared[int(val)] if cell.get("t") == "s" else val
                yield record
                row.clear()


def parse(payload):
    source = iter(values(payload))
    header = next(source, {})
    cols = {label: col for col, label in header.items()}
    expected = {"TARIFF","DESC1","DESC2","DESC3","FOOTNOTE","UOM","SUB_CHAP","row_id",*COLUMNS}
    # CBSA removed the unused CAD column from a revision of T2026-3.
    optional = {"CAD","EFF_DATE_DESC","CHANGE_DESC","EFF_DATE_RATE","CHANGE_RATE"}
    if len(header) != len(cols) or not expected <= set(cols) or set(cols) - expected - optional:
        raise ValueError("Unexpected workbook columns; review new treatment fields")
    chapters, treatments, rate_id = {}, [], {}
    seen = set()
    for row in source:
        def field(name):
            return row.get(cols[name], "").strip()
        code = field("TARIFF")
        digits = code.replace(".", "")
        if not re.fullmatch(r"[0-9.]+", code) or not 4 <= len(digits) <= 10 or digits in seen:
            raise ValueError(f"Missing or duplicate tariff code: {code}")
        seen.add(digits)
        if "CAD" in cols and field("CAD"):
            raise ValueError("Previously empty CAD field has changed; inspect its meaning")
        description = "\n".join(filter(None, [field(k) for k in ("DESC1","DESC2","DESC3")]))
        if not description:
            raise ValueError(f"Missing description: {code}")
        rates = tuple(field(k) for k in COLUMNS)
        if any(rates) != (len(digits) == 8):
            raise ValueError(f"Unexpected rate-bearing hierarchy at {code}")
        idx = None
        if any(rates):
            if rates not in rate_id:
                rate_id[rates] = len(treatments)
                treatments.append(dict((k,v) for k,v in zip(COLUMNS,rates) if v))
            idx = rate_id[rates]
        item = {"code":code,"description":description}
        for key, val in (("unit",field("UOM")),("note",field("FOOTNOTE")),("subchapter",field("SUB_CHAP"))):
            if val: item[key] = val
        if idx is not None: item["rates"] = idx
        chapters.setdefault(digits[:2],[]).append(item)
    for code in seen:
        if len(code) == 10 and code[:8] not in seen:
            raise ValueError(f"No exact eight-digit parent for {code}")
    return chapters, treatments


def visible(html):
    return " ".join(unescape(re.sub(r"<[^>]+>"," ",html)).split())


def source_meta(config, menu, index):
    panels = re.findall(r'<section\b[^>]*>(.*?)</section>',menu,re.S | re.I)
    panel = next((p for p in panels if config["workbook"].split("/")[-1] in p), "")
    text = visible(panel)
    if config["edition"] not in text or "Effective date: " + config["effective_date"] not in text:
        raise ValueError("Edition and effective date do not match the official workbook panel")
    chapters = {}
    for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>",index,re.S | re.I):
        match = re.search(r'href="([^"]*/ch(\d{2})-eng\.html)"',row)
        if match:
            cells = re.findall(r"<t[hd]\b[^>]*>(.*?)</t[hd]>",row,re.S | re.I)
            chapters[match[2]] = {"url":urljoin(config["chapter_index"],match[1]),
                                   "title":re.sub(r"^Chapter \d+\s*[-–]\s*", "", visible(cells[0])) if cells else ""}
    if "64" not in chapters or not chapters["64"]["title"]:
        raise ValueError("Official chapter index structure changed")
    return chapters


def reconcile(html, chapters, schedules, suffixes):
    """Cross-check the public HTML item, suffix, unit and MFN against the workbook."""
    records = {row["code"]:row for chapter in chapters.values() for row in chapter}
    table = {}
    for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>",html,re.S | re.I):
        cells = [visible(cell) for cell in re.findall(r"<td\b[^>]*>(.*?)</td>",row,re.S | re.I)]
        if len(cells) == 6 and cells[1]:
            table[cells[0] + "." + cells[1]] = cells
    for suffix in suffixes:
        item = records[suffix.rsplit(".",1)[0]]
        cells = table.get(suffix)
        target = schedules[item["rates"]]["MFN"]
        if not cells or cells[3] != records[suffix].get("unit") or cells[4] != " ".join(target.split()):
            raise ValueError(f"Official chapter and workbook differ for {suffix}")
        if suffix == "6401.10.11.00":
            free = {key for key in cells[5].split(":")[0].split(", ") if key}
            source = {key for key,value in schedules[item["rates"]].items() if value == "Free" and key not in {"MFN","GT"}}
            if not cells[5].endswith(": Free") or free != source:
                raise ValueError("Official footwear preferences need review")


def save(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(data); name = Path(tmp.name)
    name.replace(path)


def collect():
    config = json.loads((SOURCE / "config.json").read_text())
    menu = fetch(config["menu"],4_000_000).decode("utf-8-sig")
    index = fetch(config["chapter_index"],4_000_000).decode("utf-8-sig")
    chapter_info = source_meta(config,menu,index)
    workbook = fetch(config["workbook"],25_000_000)
    chapters, schedules = parse(workbook)
    if set(chapters) - set(chapter_info):
        raise ValueError("Missing official chapter links")
    checked_examples = {"64":["6401.10.11.00"],"04":["0406.10.10.10","0406.10.20.00"]}
    for chapter, suffixes in checked_examples.items():
        reconcile(fetch(chapter_info[chapter]["url"],5_000_000).decode("utf-8-sig"),chapters,schedules,suffixes)
    rows = [row for values in chapters.values() for row in values]
    sizes = Counter(len(r["code"].replace(".", "")) for r in rows)
    chapter_info = {n:{**chapter_info[n], "row_count":len(rows)} for n, rows in chapters.items()}
    output = {"status":{**config,"checked_at":datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00","Z"),
                        "verified_examples":[c for group in checked_examples.values() for c in group],
                        "workbook_sha256":hashlib.sha256(workbook).hexdigest(),"row_count":len(rows),"item_count":sizes[8],
                        "suffix_count":sizes[10],"chapter_count":len(chapters),"treatments":COLUMNS,"chapters":chapter_info},
              "chapters":chapters,"schedules":schedules}
    save(SOURCE / "snapshot.json.gz", gzip.compress(json.dumps(output,ensure_ascii=False,separators=(",",":")).encode(),9,mtime=0))
    print(f"Verified {len(rows)} workbook rows, {sizes[8]} tariff items, {sizes[10]} statistical suffixes in {len(chapters)} chapters")


def load(root=ROOT):
    with gzip.open(root / "edition/snapshot.json.gz","rt",encoding="utf-8") as stream:
        return json.load(stream)

if __name__ == "__main__":
    collect()
