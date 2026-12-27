"""Produce the searchable public files and two static worked tariff examples."""
from html import escape
from pathlib import Path
import json
from urllib.parse import urlencode

ORIGIN = "https://www.cbsa-asfc.gc.ca/import/origin-origine-eng.html"


def link(url, text):
    return f'<a href="{escape(url,quote=True)}">{escape(text)}</a>'


def json_file(path, body):
    path.write_text(json.dumps(body, ensure_ascii=False,separators=(",",":")),encoding="utf-8")


def publish(stage: Path, data, tool):
    status, chapters, schedules = data["status"], data["chapters"], data["schedules"]
    output = stage/"data"
    folder=output/"chapters"
    folder.mkdir(parents=True,exist_ok=True)
    json_file(output/"status.json",status)
    json_file(output/"rates.json",schedules)
    search=[]
    for key, rows in chapters.items():
        json_file(folder/(key+".json"),rows)
        search.extend([r["code"],r["description"]] for r in rows)
    json_file(output/"search.json",search)
    ed=escape(status["edition"]);effective=escape(status["effective_date"]);checked=escape(status["checked_at"])
    stamp=(f'<p><strong>{ed}</strong> · Effective <time datetime="{effective}">{effective}</time> · '
           f'{status["item_count"]:,} tariff items · {status["suffix_count"]:,} statistical suffixes</p>')
    index=stage/"index.html"
    index.write_text(index.read_text().replace("<!-- edition -->",stamp),encoding="utf-8")
    def line(code):
        return next(r for r in chapters[code[:2]] if r["code"]==code)
    def rate(code,key):
        return escape(schedules[line(code)["rates"]].get(key,"No rate listed"))
    def example(code,label,treatment=""):
        values={"code":code}
        if treatment: values["treatment"]=treatment
        return link("../?"+urlencode(values),label)
    foot="6401.10.11"
    suffix=line(foot+".00")
    if suffix.get("rates") is not None or line(foot).get("rates") is None:
        raise ValueError("Worked footwear example no longer has its reviewed structure")
    foot_rows=[("MFN","Most-Favoured-Nation"),("GT","General Tariff"),("UST","United States Tariff"),("CCCT","Commonwealth Caribbean Countries Tariff")]
    # The chapter lists MFN and applicable preferential treatments. The workbook also supplies GT.
    first=(
        "<p>The ten-digit code identifies riding boots solely of rubber under the waterproof footwear heading for footwear incorporating a protective metal toe-cap. "
        "The descriptive path narrows the product before the duty columns enter the calculation.</p>"
        "<h2>Trace the ten-digit code</h2><ol>"
        + "".join(f"<li><strong>{c}</strong> · {escape(line(c)['description'])}</li>" for c in
                  ("64.01","6401.10","6401.10.1",foot,foot+".00"))
        + "</ol><p>The eight-digit tariff item supplies the rates. The ten-digit statistical row supplies its unit, "
        + f"<strong>{escape(suffix['unit'])}</strong> (pairs). The blank rate cells on the statistical row inherit the item’s rates.</p>"
        + '<table><caption>Selected treatment columns on item 6401.10.11</caption><thead><tr><th scope="col">Treatment</th><th scope="col">Published rate</th></tr></thead><tbody>'
        + "".join(f'<tr><th scope="row">{k} · {name}</th><td>{rate(foot,k)}</td></tr>' for k,name in foot_rows)
        + "</tbody></table><p>The MFN and UST entries can be checked in chapter 64. The workbook also includes a General Tariff column. "
        "A blank CCCT field supplies no rate under that treatment on this row. UST treatment depends on qualifying origin and the applicable requirements. Shipping the boots from the United States alone does not establish eligibility.</p>"
        + "<p>"+example(foot+".00","Open this statistical code in Duty Check","UST")+" · "+link(status["chapters"]["64"]["url"],"CBSA chapter 64")+"</p>"
        '<p>Import Trail lists <a href="https://coolcode.ca/importtrail/records/hs-640110/">Canadian importers of waterproof footwear with protective metal toe caps</a>. '
        'The six-digit group covers several types of footwear. A listing alone cannot tell you which companies imported these riding boots.</p>')
    within="0406.10.10";over="0406.10.20"
    second=(
        "<p>Fresh cheese and curd under subheading 0406.10 illustrate why the full tariff item matters. "
        "Two items within the same subheading carry different access-commitment descriptions and rates.</p>"
        '<table><caption>Published MFN entries under 0406.10</caption><thead><tr><th scope="col">Tariff item</th><th scope="col">Description</th><th scope="col">MFN</th></tr></thead><tbody>'
        + "".join(f'<tr><th scope="row">{example(c,c)}</th><td>{escape(line(c)["description"])}</td><td>{rate(c,"MFN")}</td></tr>' for c in (within,over))
        + "</tbody></table><p>On the over-access line, the expression includes both a percentage and an amount per kilogram. "
        "Keep the full minimum clause when quoting the entry. The within-access line instead uses cents per kilogram.</p>"
        "<h2>Check the conditions</h2><p>Read the official chapter and applicable import requirements before choosing either item. "
        "A product description alone cannot establish access to a quota or eligibility for preferential treatment. A blank cell differs from an explicit “Free” entry.</p><p>"
        +example(over,"Open the over-access item and its treatment columns","MFN")+" · "+link(status["chapters"]["04"]["url"],"CBSA chapter 4")+"</p>"
        '<p>Both items share the same six-digit group in Import Trail. See '
        '<a href="https://coolcode.ca/importtrail/records/hs-040610/">Canadian importers of fresh cheese and curd</a>. '
        'The list does not show which quota conditions applied to a shipment.</p>')
    pages=[("footwear-6401101100/","Which duty rates apply to footwear code 6401.10.11.00?","Follow the Canadian tariff path for a rubber riding boot and see how its statistical suffix inherits rates.",first),
           ("tariff-treatments/","Read Canadian tariff rates and quota conditions","Compare within-access and over-access MFN rates on two fresh cheese tariff items and inspect the official chapter.",second)]
    for route,title,desc,body in pages:
        directory=stage/route;directory.mkdir()
        canonical="https://coolcode.ca"+tool["url"]+route
        refs=" · ".join([link(status["workbook"],"CBSA English workbook (XLSX)"),link(status["treatments_url"],"Countries and tariff treatments"),link(ORIGIN,"CBSA origin requirements")])
        page=f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} · Duty Check</title><meta name="description" content="{desc}"><link rel="canonical" href="{canonical}"><meta name="theme-color" content="#4b182a"><link rel="icon" type="image/svg+xml" href="../mark.svg"><link rel="stylesheet" href="../style.css"></head><body><a class="skip" href="#main">Skip to worked example</a><header><a class="brand" href="../"><img src="../mark.svg" width="40" height="40" alt="">← Duty Check</a><a href="https://coolcode.ca/">CoolCode.ca</a></header><main class="guide" id="main"><p class="eyebrow">CANADIAN CUSTOMS TARIFF / WORKED EXAMPLE</p><h1>{title}</h1>{stamp}{body}<h2>Source edition</h2><p>Workbook checked {checked}. {refs}.</p></main><footer><a href="../">Look up a tariff code</a></footer></body></html>'''
        (directory/"index.html").write_text(page,encoding="utf-8")
    urls="".join(f"<url><loc>https://coolcode.ca{tool['url']}{r}</loc></url>\n" for r in ["", *sorted(p.parent.name + "/" for p in stage.glob("*/index.html"))])
    (stage/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls+'</urlset>\n')
