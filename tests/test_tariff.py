from pathlib import Path
import json, sys, tempfile, unittest
from xml.etree import ElementTree
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from collect import load, source_meta, reconcile
from publish_data import publish

class TariffTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tariff=load()
    def test_edition_and_parent_rates(self):
        x=self.tariff
        rows={r["code"]:r for chapter in x["chapters"].values() for r in chapter}
        status=x["status"]
        self.assertEqual(status["row_count"],len(rows))
        self.assertEqual(status["item_count"],sum("rates" in r for r in rows.values()))
        self.assertEqual(status["suffix_count"],sum(len(k.replace(".",""))==10 for k in rows))
        self.assertEqual(status["edition"],"T2026-3");self.assertEqual(status["effective_date"],"2026-12-01")
        self.assertEqual(rows["6401.10.11.00"]["unit"],"PAR");self.assertNotIn("rates",rows["6401.10.11.00"])
        rates=x["schedules"][rows["6401.10.11"]["rates"]]
        self.assertEqual((rates["MFN"],rates["GT"],rates["UST"]),("20%","35%","Free"));self.assertNotIn("CCCT",rates)
        self.assertEqual(" ".join(x["schedules"][rows["0406.10.20"]["rates"]]["MFN"].split()),"245.5% but not less than $4.52/kg")
        self.assertEqual(len(status["verified_examples"]),3)
    def test_unknown_edition_and_inconsistent_official_chapter_are_rejected(self):
        config=self.tariff["status"]
        with self.assertRaises(ValueError):source_meta(config,"<section>No dated workbook</section>","")
        with self.assertRaises(ValueError):reconcile("<table></table>",self.tariff["chapters"],self.tariff["schedules"],["6401.10.11.00"])
    def test_published_pages_and_counts_match_workbook(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp);(path/"index.html").write_text("<!-- edition -->")
            publish(path,self.tariff,{"url":"/dutycheck/"})
            status=json.loads((path/"data/status.json").read_text())
            self.assertEqual(status["checked_at"],self.tariff["status"]["checked_at"])
            self.assertEqual(len(json.loads((path/"data/search.json").read_text())),status["row_count"])
            self.assertIn("35%",(path/"footwear-6401101100/index.html").read_text())
            self.assertEqual(len(ElementTree.parse(path/"sitemap.xml").findall(".//{*}loc")),3)

    def test_optional_empty_cad_and_unreviewed_columns(self):
        from unittest.mock import patch
        from collect import parse, COLUMNS
        labels = ["TARIFF","DESC1","DESC2","DESC3","FOOTNOTE","UOM","SUB_CHAP","row_id",*COLUMNS]
        def sample(columns, value=""):
            header = {str(i): name for i,name in enumerate(columns)}
            example = dict(TARIFF="0101.20.00", DESC1="Example", MFN="Free", CAD=value)
            row = {k:example.get(name, "") for k,name in header.items()}
            with patch("collect.values", return_value=[header,row]):
                return parse(b"")
        self.assertEqual(sample(labels), sample(labels+["CAD"]))
        with self.assertRaisesRegex(ValueError, "empty CAD"):
            sample(labels+["CAD"], "unexpected")
        for cols in [labels+["new_field"], labels+["MFN"], [x for x in labels if x!="MFN"]]:
            with self.assertRaisesRegex(ValueError, "workbook columns"):
                sample(cols)
