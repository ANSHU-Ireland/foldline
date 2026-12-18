"""Generate the dated internal sales plan from SALES-STRATEGY.md with Pandoc and Playwright."""
from pathlib import Path
from base64 import b64encode
import re,subprocess,shutil
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
def uri(filename,kind='font/woff2'):
    return 'data:'+kind+';base64,'+b64encode((base/filename).read_bytes()).decode()
source=(base/'SALES-STRATEGY.md').read_text().splitlines()
def fragment(start,end):
    md='\n'.join(source[start-1:end])
    md=re.sub(r'\[([^]]+)\]\([A-Z-]+\.md\)',r'\1 in the release pack',md)
    return subprocess.check_output(['pandoc','-f','gfm','-t','html5'],text=True,input=md)
pages=[
 ('Decision','Selling managed automation in Ireland',5,7),
 ('Irish market','Which businesses to approach',11,26),
 ('Commercial offer','What customers buy each month',30,43),
 ('Acquisition','Work back from 40 new starts',47,59),
 ('First meetings','Where 300 bookings could come from',73,81),
 ('Sales operations','Manage the account in Foldline',63,69),
 ('Financial plan','Monthly checkpoints',85,104),
 ('Sales conversations','The first 30 minutes',108,122),
 ('Sales conversations','How to handle objections',125,132),
 ('Sales psychology','What to test with buyers',135,144),
 ('Buyer trust','Permission, delivery and retention',147,155),
 ('Team design','Who owns the work?',159,163),
 ('Unit economics','Staffing and cash exposure',166,177),
 ('Decision dates','When to invest or pause',180,189)]
style="""@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#191a16;font-family:Inter,Arial,sans-serif;letter-spacing:-.014em}
section{position:relative;width:210mm;height:296.8mm;break-after:page;padding:13mm 15mm}
section:last-child{break-after:auto}header,footer,.metrics{display:flex;align-items:center;justify-content:space-between}
header{border-bottom:1px solid #ccc;padding-bottom:15px;margin-bottom:27px}
header b{font-size:24px;letter-spacing:-.055em;font-weight:650;display:flex;gap:7px;align-items:center}
header img{width:26px}header span,footer,.section{font:11.5px Plex;letter-spacing:.028em;text-transform:uppercase}
footer{position:absolute;bottom:10mm;left:15mm;right:15mm;color:#595952;border-top:1px solid #ccc;padding-top:12px}
.section{color:#a63608}main{font-size:16.5px;line-height:1.48}
h1{font-size:2.44em;font-weight:570;letter-spacing:-.059em;line-height:1.06;margin:12px 0 .58em}
h1 span{color:#ff5617}h3{font-size:1.32em;letter-spacing:-.04em;font-weight:590;margin:1.1em 0 .55em}
p{margin:.89em 0}strong{font-weight:620}a{color:#7b310c;text-decoration-color:#ec6329;text-underline-offset:2px}
table{width:100%;border:0;border-collapse:collapse;font-size:.885em;line-height:1.42;margin:1.28em 0}
th,td{padding:.68em .69em;text-align:left;vertical-align:top}
th{background:#20211b;color:white;font-weight:550;letter-spacing:-.02em}td{border-bottom:1px solid #d6d6ce}
td:first-child{font-weight:560}colgroup{display:none}
tr:nth-child(even) td{background:#f8f8f4}
.p2 td:first-child{width:26%}.p2 td:last-child{width:35%}
.p3 table{font-size:.77em}.p3 td,.p3 th{padding:.85em .46em}
.p2 tr:last-child td,.p3 tr:last-child td,.p4 tr:last-child td,.p7 tr:last-child td{background:#ffe9de}
.p4 td:last-child{width:36%}.p5 td:first-child{width:23%}
.p7 td,.p7 th{padding:.46em .83em}
.p7 td:last-child{width:20%}.p7 td:nth-child(6){color:#95320e;font-weight:600}
.p9 td:first-child{width:23%}.p9 td:last-child{width:28%}
.p10 td:last-child{width:25%}.p14 td:first-child{width:16%}
ol,ul{padding:0 0 0 22px;margin-top:1em}
li{margin:0 0 1.15em;padding-left:4px}li::marker{font-weight:600;color:#aa350c}
.p1 h1{font-size:3.3em;width:94%;margin-bottom:.32em}
.hero{display:flex;align-items:center;justify-content:space-between;border-block:1px solid #ccc;margin:1.5em 0}
.hero img{height:240px;width:50%;object-fit:contain}
.hero b{display:block;font-weight:530;font-size:3.2em;line-height:1.1;letter-spacing:-.063em}
.hero small{display:block;margin:10px 0;color:#55554d}
.metrics{text-align:left;align-items:start;margin:1em 0 1.6em}
.metrics b{display:block;font-weight:560;letter-spacing:-.04em;font-size:1.8em}
.metrics small{font-size:.83em;color:#54564e}
.note{border-left:3px solid #ff5617;padding:15px 20px;background:#f4f4ef;margin-top:1.5em}
"""
style+='@font-face{font-family:Inter;src:url('+uri('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')+');font-weight:100 900}@font-face{font-family:Plex;src:url('+uri('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2')+')}'
doc='<!doctype html><html lang="en-IE"><meta charset="utf-8"><title>Foldline | 2027 Irish sales plan</title><style>'+style+'</style><body>'
for i,(section,title,a,b) in enumerate(pages,1):
    lead,tail='',''
    if i==1:
        lead='<div class="hero"><div><b>€3.144M</b><small>Stretch ARR at 31 December 2027</small></div><img src="'+uri('public/art/18.webp','image/webp')+'"/></div><div class="metrics"><div><b>38</b><small>Active contracts</small></div><div><b>€262k</b><small>Monthly fees at exit</small></div><div><b>€1.334M</b><small>Illustrative 2027 service billings</small></div></div>'
        tail='<div class="note"><strong>First decision</strong> &nbsp; Test the offer with 12 operators and owners. Seek one paying customer by day 60 before committing to more delivery capacity.</div>'
    if i==5:tail='<div class="note"><strong>Try a partner clinic</strong><br>Let an accountant bring a delivery issue to a short workshop. Ask the room what they would bill for ten packs against an order for twelve. Show the check, then offer a private meeting to those who want one.</div>'
    if i==12:tail='<div class="note"><strong>Release condition</strong><br>Before assigning a contractor, confirm availability, the named reviewer, data access, escalation cover and the maximum hours the customer has approved. Rehearse a handover with fictional data.</div>'
    doc+=f'<section class="p{i}"><header><b><img src="{uri("public/mark.svg","image/svg+xml")}">Foldline</b><span>Sales strategy &nbsp; / &nbsp; Ireland 2027</span></header><main><div class="section">{i:02} &nbsp; / &nbsp; {section}</div><h1>{title}<span>.</span></h1>{lead}{fragment(a,b)}{tail}</main><footer><span>Internal planning &nbsp; / &nbsp; 18 Dec 2026</span><span>{i:02} &nbsp; / &nbsp; {len(pages)}</span></footer></section>'
doc+='</body></html>'
with sync_playwright() as pw:
    chrome=pw.chromium.launch(executable_path=shutil.which('chromium'))
    p=chrome.new_page()
    p.set_content(doc)
    p.emulate_media(media='print')
    p.evaluate('document.fonts.ready')
    measurements=p.evaluate("""() => [...document.querySelectorAll('section')].map(e=>{
      const main=e.querySelector('main'),foot=e.querySelector('footer')
      let size=16.5
      const gap=()=>foot.getBoundingClientRect().top-main.getBoundingClientRect().bottom
      while((gap()<16||main.scrollWidth>main.clientWidth+1)&&size>11){size-=.1;main.style.fontSize=size+'px'}
      return [Math.round(size*10)/10,Math.round(gap()),main.scrollWidth-main.clientWidth]
    })""")
    print(measurements)
    assert all(gap>=10 and overflow<2 and size>=12 for size,gap,overflow in measurements)
    p.pdf(path=str(base/'Foldline-Sales-Strategy.pdf'),print_background=True,prefer_css_page_size=True,tagged=True)
    chrome.close()
