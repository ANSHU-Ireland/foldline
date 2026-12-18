"""Generate the release report for the December 2026 issue from its local evidence."""
import json,re,base64,shutil
from html import escape as h
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
def data(path):return base64.b64encode((root/path).read_bytes()).decode()
proof=root/'evidence'
web=json.loads((proof/'public.json').read_text())
cases=web['cases']
node=(proof/'node.txt').read_text()
sysnames=re.findall(r'^✔ (.+?) \([\d.]+ms\)$',node,re.M)
assert len(sysnames)==42 and web['summary']=={'total':196,'passed':196,'failed':0}
assert 'ℹ fail 0' in node and (proof/'portal.txt').read_text().strip().endswith('tests passed.')
assert 'delivery docket' in cases[101]['task'] and 'charges' in cases[86]['task']
pages=[]
def screen(num,caption):
 path=next((proof/'screens').glob('%02d-*.png'%num))
 return '<figure><img alt="'+h(caption)+'" src="data:image/png;base64,'+data(path)+'"><figcaption>'+h(caption)+'</figcaption></figure>'
def page(section,title,body):
 pages.append((section,title,body))
def line(title,body,tests):
 return '<div class="line"><div><strong>'+title+'</strong><small>'+tests+'</small></div><div>'+body+'</div></div>'
def link(url, label):
 return '<a href="'+h(url)+'">'+label+'</a>'
page('01  /  Release decision','Ready for customer trials', '''
<p class="intro">Irish business owners can check a delivery, see the cost of automating the work and arrange a call. The private site passed its automated checks. Customer sign-off and production setup are still open.</p>
<div class="metrics"><div><b>196</b>Public site checks</div><div><b>42</b>System tests</div><div><b>1</b>Client and team journey</div></div>
'''+screen(4,'The revised homepage • Irish English, a worked example and a free call')+'''
<h3>What the results establish</h3>
<p>All 239 automated checks passed with test data. They cover 19 public pages, five viewport widths, the customer portal and the team dashboard. The forms and booking system write to SQLite. The paperwork demo uses fictional records and fixed choices.</p>
<p>The research draws on published evidence. No customer interviews, conversion experiment, production deployment or independent accessibility assessment has taken place.</p>''')
page('02  /  Customer evidence','A job people recognise', '''
<p class="intro">Start with the handover from dispatch to accounts. A missing pack is easier to explain than the technology used to spot it.</p>'''+
line('2,883 firms','The CSO counted 1,107 transport and storage firms and 1,776 wholesalers outside motor vehicles and motorcycles with 10–49 people engaged in 2024. Use this group for recruitment. Its size says nothing about willingness to pay.',link('https://data.cso.ie/table/BRA31','CSO · BRA31'))+
line('17.2% used AI','The CSO 2025 ICT survey found AI use in 17.2% of small enterprises. Among all firms covered, 7.8% used AI for administration. The survey covers selected industries with at least ten people. Lead with the office task and show the handover.',link('https://www.cso.ie/en/releasesandpublications/ep/p-isse/informationsocietystatistics-enterprises2025/artificialintelligence/','CSO · ICT survey'))+
line('Test before paying','Chambers Ireland called for practical testing and advice for firms with limited time or expertise. Foldline lets people try the work without signing up. The form only asks for a phone number when they want a call.',link('https://chambers.ie/press-releases/ai-investment-and-adoption-must-deliver-productivity-gains-across-the-irish-economy-says-chambers-ireland/','Chambers Ireland'))+
'''<h3>How the offer compares</h3>
<p>Consulting.ie offers a free first call and scopes a fixed quote. Published automation starting prices included €1,200 at Waterford AI and €2,500 at Wisdom Engineers and Tús AI. Scope differs. Foldline’s proposed €1,950 starting fee covers one task across two tools. The €490 written review is optional. Custom work starts at €5,900. Prices exclude VAT where applicable.</p>
<div class="twocol"><div><h3>Lower the effort</h3><p>Following Sweller’s work on cognitive load, the form reveals optional fields on request. Test whether a first-time visitor can ask a question without a prompt.</p></div><div><h3>Make people curious</h3><p>Loewenstein’s information-gap theory informed the question about 12 ordered and 10 delivered. Test whether people can explain who approves a draft.</p></div></div>
<div class="note">Gollwitzer’s research on specific plans informed the choice of time, calendar download and return link. Check whether people can come back and change a call. These design hypotheses still need testing with customers.</div>
<p class="fine">Full sources, study limits and supplier comparisons are in CUSTOMER-RESEARCH.md and RESEARCH.md in the release pack.</p>''')
page('03  /  Design changes','From first look to first question', '''
<div class="twocol">'''+screen(1,'Before · booking was the first invitation')+screen(4,'After · visitors can check a job first')+'''</div>'''+
line('Make the offer clear','The homepage now names dockets and invoices. Menus open by keyboard and Escape restores focus. All 46 destinations and anchors resolved.','WEB-059–079')+
line('Show the full price','“Task automation” replaces “Automation sprint”. Visitors can compare the free call, paid review, build fees, VAT and running costs. Fee edits update the calculator.','WEB-080–100 · 195')+
'''<div class="phones"><div class="twocol">'''+screen(2,'Before · contact')+screen(7,'After · contact')+'''</div><div>
<h3>Ask for less up front</h3>
<p>Previously, optional fields pushed the question down the page. A written enquiry now leads with name, email and the question. It explains how the reply arrives.</p>
<p>The first error receives focus. Switching to a call preserves typed details. Reloading clears an unfinished form on a shared device.</p>
<small>WEB-159–169 · PORTAL-001</small>
<h3>Let people verify the business</h3>
<p>The footer and privacy notice were tested with sample details. Add your own in Website.</p><small>WEB-187–195</small></div></div>''')
page('04  /  Demonstration and editorial','Can a visitor check the figures?', '''
<div class="twocol">'''+screen(5,'A fictional Cork delivery docket')+screen(10,'An estimate with editable assumptions')+'''</div>'''+
line('Delivery docket','Twelve packs at €45 were ordered. Ten were delivered. The visitor can prepare a €450 draft, keeping €90 open, or hold the entire €540. Both paths allow a change of decision.','WEB-101–107')+
line('Service visit','An €80 call-out was already paid. Deducting it from €235 leaves €155 before VAT. A visitor can also ask accounts to check.','WEB-108–113')+
line('Coffee order','The customer asks for six units. Boxes would cost €108 and cases €432. The demo can draft a question or set the order aside for a call. Nothing is sent.','WEB-114–121')+
'''<h3>Worked example for the owner</h3>
<p>Sixty jobs a week × four minutes × 46 weeks gives <b>184 hours a year</b>. At €30 an hour that time is worth €5,520. Deducting €720 in annual software fees leaves €4,800. Dividing the €1,950 setup fee by €400 per month gives <b>4.9 months</b> to recover the fee, only if those hours can be put to productive use.</p>
<p>The calculator shows no payback when running costs absorb the benefit. It flags invalid values. The test did not detect a request sending the input figures to the server.</p><small>WEB-122–135 · SYS-021–025</small>'''+
line('A reason to return','Five articles cover document checks, mailbox permissions, adoption in Ireland, AI booking errors and staff time. Readers can inspect sources, try an exercise, share a link or follow the feed. Tests covered search, empty results and clipboard failure.','WEB-136–158'))
page('05  /  Operations','One enquiry, two views', '''
<p class="intro">A connected browser test followed a customer and a team member through a booking, replies, schedule changes and access revocation.</p>
<div class="twocol">'''+screen(14,'Team inbox · fictional enquiries')+screen(16,'Client area · the same test conversation')+'''</div>'''+
line('A fair booking','Irish local time, public holidays and clock changes are handled in the diary. Simultaneous bookings compete for one slot. A stale change cannot free someone else’s call. The client can reschedule or cancel an upcoming phone booking.','WEB-170–182<br>SYS-004–012 · 031 · 037–041')+
line('A lost response','The test discarded the reply after the server saved an enquiry. Retrying unchanged details recovered the same receipt. A changed form, revoked link or deleted enquiry cannot recover that earlier access.','WEB-183–186<br>SYS-033–036')+
line('Private replies','Clients use a private link. Anyone with it can read that thread and manage its booking. Only staff see internal notes and owner assignments. Replacing the link revokes the old one. Exports omit the link and private messages.','SYS-026–032<br>PORTAL-001')+
line('Website and blog','The team changed a fee and public copy, then saved, previewed, published and withdrew an article. Drafts stayed private across a restart. Public pages, the RSS feed and sitemap followed the published version.','SYS-013–020 · 029 · 042<br>PORTAL-001')+
line('Who gets notified','Optional team alerts were tested with a simulated provider. Real delivery remains off. Customers receive a link on screen and must keep it. Assign a staff member to check the inbox and ring clients at the time booked.','SYS-001–003'))
page('06  /  Sign-off plan','Before taking real enquiries', '''
<p class="intro">Use the workbook to run two rounds of six sessions. Recruit owners and office staff from six transport firms and six wholesalers. Include people who use assistive technology or rarely work with software.</p>'''+
line('01  Understand','Ask about the last invoice that was delayed. Show the homepage for ten seconds. Ask what Foldline does, who would use it and what they would try first.','T1 · T2')+
line('02  Decide','Ask participants to check one job and explain what was sent. Ask them to estimate the fee, say whether they need a paid review and identify when the work would be poor value.','T3 · T4')+
line('03  Return','With fictional details, ask each person to arrange a call, retrieve a reply and change their plans. Ask them to find one useful AI finding, check its source and say what they would share.','T5 · T6')+
'''<div class="note"><b>Proposed acceptance rule</b><br>In round two, aim for five of six people completing each core journey unaided. Stop for accidental bookings, exposed client data, an inaccessible essential task or anyone believing the demo sent an invoice. Fix and retest. Record participant codes and first wrong turns with permission.</div>
<h3>Owner decisions still open</h3>
<ul><li>Clear the brand and domain. Publish verified business details, confirm pricing and VAT, approve the privacy notice and set a retention routine.</li>
<li>Deploy with HTTPS, a managed secret, persistent encrypted storage, individual staff access controls and a tested backup. The app has one team credential.</li>
<li>Check a real phone, screen reader, keyboard, zoom, printed estimate and the production contact journey. Confirm staff cover for the diary and inbox.</li></ul>
<h3>How to read the evidence</h3>
<p class="fine">The public checks ran in Chromium at widths of 320, 390, 768, 1024 and 1440 pixels with reduced motion and a Los Angeles browser clock. The release includes the full scripts, a searchable HTML report, the acceptance workbook and screenshots. Customer observation, security assurance and live business results require separate reviews.</p>
<p class="fine">Monitor response times, attended calls and paid pilots by channel. An increase in enquiries alone cannot establish that the design caused a lift in conversions.</p>''')
style="""
@font-face{font-family:Inter;src:url(data:font/woff2;base64,FONT) format('woff2');font-weight:100 900}
@font-face{font-family:Plex;src:url(data:font/woff2;base64,MONO) format('woff2')}
@page{size:A4;margin:0}
*{box-sizing:border-box}body{margin:0;color:#171814;font:15px/1.49 Inter,Arial,sans-serif;letter-spacing:-.02em;background:#ecece8}
main,aside{width:min(100%,1040px);background:white;margin:20px auto;padding:52px 7%;position:relative}
header,footer,.metrics,nav,.tools{display:flex;align-items:center;justify-content:space-between;gap:14px}
header{border-bottom:1px solid #ccc;padding-bottom:15px;margin-bottom:32px}
header b,nav b{display:flex;gap:6px;align-items:center;font-size:23px;letter-spacing:-.055em;font-weight:650}
header img,nav img{width:26px}small,header span,.section,footer,figcaption{font:12px/1.5 Plex,monospace;letter-spacing:0}
small,figcaption,footer,header span{color:#54554e}small{display:block;margin-top:5px;font-size:11px}
p{margin:10px 0 14px;color:#43443f}li{margin:6px 0}ul{padding-left:19px}
.intro{font-size:19px;line-height:1.42;letter-spacing:-.028em;max-width:39em;margin-bottom:25px}
.section{color:#a9350b;text-transform:uppercase;letter-spacing:.03em}
h1,h2,h3{line-height:1.08;letter-spacing:-.052em;font-weight:570;margin:10px 0 15px}
h1{font-size:clamp(34px,4.6vw,51px)}h1 span{color:#ff5617}
h3{font-size:22px;letter-spacing:-.037em;margin:21px 0 11px}a{color:inherit;text-underline-offset:3px}
.metrics{border-block:1px solid #cdcec5;margin-bottom:23px;padding:17px 0 21px;align-items:start}
.metrics div{flex:1;font-size:14px}.metrics b{display:block;font-size:42px;letter-spacing:-.05em;line-height:1.2;font-weight:550}
figure{margin:15px 0 12px}figure img{display:block;width:100%;border:1px solid #e4e4dd}
figcaption{font-size:11px;margin-top:7px;line-height:1.3}
.twocol,.phones{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.phones{grid-template-columns:46% 1fr;gap:24px;border-top:1px solid #ddd;padding-top:10px}
.line{display:grid;grid-template-columns:28% 1fr;gap:12px;padding:15px 0;border-top:1px solid #ddd}
strong,.line strong{font-size:16px;letter-spacing:-.025em;font-weight:630;line-height:1.3}
.fine{font-size:13px;line-height:1.45}
.note{padding:15px 20px;background:#f4f4ef;border-left:3px solid #ff5617;margin:15px 0}
footer{padding-top:12px;border-top:1px solid #ccc;margin-top:24px;text-transform:uppercase;font-size:11px}
nav{top:0;background:#171814;color:white;padding:14px 5%;position:sticky;z-index:5}
button,input,select{font:inherit;padding:10px 14px;border:1px solid #bbb;background:#fff;border-radius:4px;max-width:100%}button{cursor:pointer}nav a{margin-left:auto}nav button{background:#ff632d;border-color:#ff632d;color:black}
aside{scroll-margin:80px}aside h2{font-size:38px}.tools{flex-wrap:wrap;margin:20px 0}input{flex:1;min-width:100px}
.case{padding:17px 0;border-top:1px solid #bbb;overflow-wrap:anywhere}.case b{font-weight:570}.case p{margin:4px 0;font-size:14px}.case small{color:#026149;margin:0 0 6px}
@media screen and (max-width:740px){main,aside{padding:28px 5%}header span{max-width:42%}nav b{font-size:18px}nav button{display:none}.line,.phones,.twocol{grid-template-columns:1fr;gap:5px}.phones .twocol{grid-template-columns:1fr 1fr}.metrics b{font-size:34px}.metrics div{font-size:12px}.intro{font-size:17px}.tools>*{width:100%}}
@media print{body{background:white;-webkit-print-color-adjust:exact;font-size:14.5px}main{width:210mm;height:296.8mm;margin:0;padding:13mm 15mm;break-after:page}main:last-of-type{break-after:auto}nav,aside{display:none}header{margin-bottom:26px}footer{position:absolute;bottom:10mm;left:15mm;right:15mm}h1{font-size:42px}.intro{font-size:18px}.metrics{margin-bottom:17px;padding:12px 0}.metrics b{font-size:36px}.line{padding:14px 0}.note{margin:14px 0}main:not(:first-of-type){font-size:14px;line-height:1.415}
main:not(:first-of-type) .line{padding:12px 0}
main:not(:first-of-type) h3{margin:17px 0 9px}
main:not(:first-of-type) p{margin:9px 0 12px}
main:nth-of-type(3) .phones p{font-size:13.6px}
main:nth-of-type(3) .phones{grid-template-columns:41% 1fr}
main:nth-of-type(3) figure{margin-block:7px 10px}
main:nth-of-type(3) .phones h3{font-size:19px;margin-top:12px}
main:nth-of-type(6) .fine{font-size:12.5px}
main:nth-of-type(2) .note,main:nth-of-type(6) .note{padding:12px 16px}
main:nth-of-type(1) figure{max-width:92%;margin-inline:auto}}
""".replace('FONT',data('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).replace('MONO',data('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2'))
brand='<b><img alt="" src="data:image/svg+xml;base64,'+data('public/mark.svg')+'">Foldline</b>'
doc='<!doctype html><html lang="en-IE"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Foldline | Acceptance report</title><style>'+style+'</style><body><nav>'+brand+'<a href="#checks">Search 239 checks</a><button onclick="window.print()">Print summary</button></nav>'
for i,(section,title,body) in enumerate(pages,1):
 doc+='<main><header>'+brand+'<span>USER ACCEPTANCE TESTING &nbsp; / &nbsp; IRELAND</span></header><div class="section">'+section+'</div><h1>'+title+'<span>.</span></h1><article>'+body+'</article><footer>Private release &nbsp; / &nbsp; 17 Dec 2026<span>0'+str(i)+' &nbsp; / &nbsp; 06</span></footer></main>'
for n,name in enumerate(sysnames,1):
 cases.append(dict(id='SYS-%03d'%n,area='System',task=name,expected='',observed='All assertions passed in the Node test suite.'))
cases.append(dict(id='PORTAL-001',area='Client and team',task='Book a call, exchange replies, change the booking, publish settings and a blog article, replace the private link and recover a lost receipt.',expected='',observed=(proof/'portal.txt').read_text()))
doc+='<aside id="checks"><h2>Acceptance evidence</h2><p>Search by case number, feature or task. The workbook contains the observation sheets for customer trials.</p><div class="tools"><input type="search" id="query" aria-label="Search checks" placeholder="Search checks"><select aria-label="Area" id="areas"><option value="">All areas</option>'+''.join('<option>'+h(a)+'</option>' for a in sorted(set(c['area'] for c in cases)))+'</select><button id="clear">Reset</button></div><p role="status" id="count">239 checks passed</p>'
for c in cases:
 doc+='<div class="case" data-area="'+h(c['area'])+'"><small>'+h(c['id'])+' &nbsp; / &nbsp; '+h(c['area'])+' &nbsp; / &nbsp; PASS</small><b>'+h(c['task'])+'</b>'+('<p>Expected &nbsp; '+h(c['expected'])+'</p>' if c['expected'] else '')+'<p>Observed &nbsp; '+h(c['observed'])+'</p></div>'
doc+='''</aside><script>
const q=document.querySelector('#query'),area=document.querySelector('#areas'),results=document.querySelectorAll('.case');
function filter(){let n=0;for(const row of results){row.hidden=!!(area.value && area.value!==row.dataset.area) || !row.textContent.toLowerCase().includes(q.value.toLowerCase().trim());if(!row.hidden)n++}document.querySelector('#count').textContent=n+' of 239 checks shown'}
area.onchange=q.oninput=filter;document.querySelector('#clear').onclick=()=>{q.value='';area.value='';filter();q.focus()};
</script></body></html>'''
out=root/'Foldline-UAT.html'
out.write_text(doc,encoding='utf-8')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page()
 p.set_content(out.read_text(encoding="utf-8"))
 p.evaluate("document.fonts.ready")
 p.locator('#query').fill('WEB-122')
 assert p.locator('.case:visible').count()==1
 p.click('#clear')
 assert p.locator('.case:visible').count()==239
 p.emulate_media(media='print')
 space=p.locator('main').evaluate_all("pages=>pages.map(el=>Math.round(el.querySelector('footer').getBoundingClientRect().top-el.querySelector('article').getBoundingClientRect().bottom))")
 print('Space above page footers:',space)
 p.pdf(path=str(root/'Foldline-UAT.pdf'),format='A4',print_background=True,prefer_css_page_size=True,tagged=True)
 b.close()
 assert min(space)>5,'Check the page spacing'
