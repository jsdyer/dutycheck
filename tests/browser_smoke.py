"""Exercise both rate examples, national text search, private lookups and narrow screens."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os,shutil,tempfile,threading
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def main():
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(ROOT/"dist",Path(tmp)/"dutycheck")
        http=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=tmp))
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"))
                page=b.new_page(viewport={"width":1240,"height":850})
                errors=[];requests=[]
                page.on("pageerror",lambda err:errors.append(str(err)));page.on("request",lambda r:requests.append(r.url))
                base=f"http://127.0.0.1:{http.server_port}/dutycheck/"
                page.goto(base)
                bill=page.locator('#invoice-answer')
                expect(bill).to_contain_text('$6.00 still unexplained')
                page.locator('#invoice-form [name=brokerage]').fill('28')
                expect(bill).to_contain_text('balance')
                page.locator('#invoice-empty').click()
                expect(bill).to_contain_text('Enter the amount')
                page.locator('#invoice-example').click()
                expect(page.locator("#selected h3")).to_have_text("6401.10.11.00")
                expect(page.locator("#schedule h3")).to_have_text("Rates from 6401.10.11")
                assert all("search.json" not in u for u in requests)
                page.locator("#treatment").select_option("CCCT");expect(page.locator(".focus-rate")).to_have_text("CCCT · No rate listed")
                page.locator("#treatment").select_option("UST");expect(page.locator(".focus-rate")).to_have_text("UST · Free")
                assert max(map(len,page.locator('#chapter option').all_text_contents()))<=54
                page.select_option('#chapter','29')
                page.locator('#full-chapter summary').click()
                assert len(page.locator('#chapter-text').inner_text())>1000
                page.select_option('#chapter','')
                page.locator('#q').fill('computer')
                page.locator('#submit').click()
                expect(page.locator('#selected h3')).to_have_text('8471.30.00')
                expect(page.locator('#results')).to_contain_text('Portable computers')
                expect(page.locator('#count')).to_contain_text('Search guide')
                page.goto(base+'?q=laptop#lookup')
                expect(page.locator('#schedule h3')).to_have_text('Rates from 8471.30.00',timeout=20000)
                page.set_viewport_size({"width":320,"height":700})
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                page.set_viewport_size({"width":1240,"height":850})
                page.locator("#q").fill("64011011");page.locator("#submit").click();expect(page.locator("#count")).to_contain_text("2 matching rows")
                page.locator("#q").fill("protective metal riding boots");page.locator("#kind").select_option("Tariff item");page.locator("#submit").click()
                expect(page.locator("#results")).to_contain_text("6401.10.11");assert any("search.json" in u for u in requests)
                page.locator("#q").fill("0000000000");page.locator("#submit").click();expect(page.locator("#count")).to_contain_text("No matches")
                page.locator("#reset").click();expect(page.locator("#q")).to_be_focused()
                page.locator("#chapter").select_option("64");page.locator("#submit").click();expect(page.locator("#count")).to_contain_text("191 matching rows")
                page.locator("#more").click();assert page.locator("#results li").count()>24
                page.get_by_role("link",name="0406.10 Compare two tariff items with different quota conditions.").click()
                expect(page.locator("table")).to_contain_text("$4.52/kg")
                page.get_by_role("link",name="Open the over-access item and its treatment columns").click()
                expect(page.locator("#selected h3")).to_have_text("0406.10.20");expect(page.locator(".focus-rate")).to_contain_text("245.5%")
                out=ROOT/"browser-checks";out.mkdir(exist_ok=True)
                page.screenshot(path=str(out/"desktop.png"));page.set_viewport_size({"width":320,"height":700})
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                page.screenshot(path=str(out/"mobile.png"));assert not errors,errors
                page.goto(base+'?code=090111&origin=Brazil&year=2025&classification=HS2022&treatment=UST')
                expect(page.locator('#origin')).to_contain_text("Brazil · 2025")
                expect(page.locator('#selected h3')).to_have_text('0901.11.00')
                expect(page.locator('#treatment')).to_have_value('')
                assert page.locator('#origin a').get_attribute('href')=='/importtrail/origin-share/?code=090111&origin=Brazil&year=2025'
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                page.fill('#q','040610')
                page.click('#submit')
                expect(page.locator('#origin')).to_be_hidden()
                expect(page.locator('#selected h3')).to_have_text('Which item applies?')
                assert not page.locator('#schedule table').count()
                page.locator('#results button[data-code="0406.10.20"]').click()
                expect(page.locator('#schedule')).to_contain_text('Rates from 0406.10.20')
                assert page.locator('#selected a[href*="origin-share"]').get_attribute('href')=='/importtrail/origin-share/?code=040610'
                assert not errors,errors
                no=b.new_context(java_script_enabled=False).new_page();no.goto(base)
                no.get_by_role("link",name="6401.10.11.00 Which row supplies the rate for these riding boots?").click()
                expect(no.locator("table")).to_contain_text("20%");expect(no.locator("table")).to_contain_text("35%")
                b.close()
        finally:http.shutdown()
    print("Passed exact and text lookup, suffix/parent rates, empty states, offline-readable guides, 320px viewport")
if __name__=="__main__":main()
