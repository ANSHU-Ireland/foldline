"""Generate a fresh Foldline UAT workbook from saved release evidence.
Use a separate filename for a live fieldwork copy before rebuilding this template.
Requires Python 3.10+ and openpyxl.
"""
from pathlib import Path
from datetime import datetime
import json
import re
from textwrap import wrap

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter as col
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule
from openpyxl.worksheet.hyperlink import Hyperlink

root = Path(__file__).resolve().parents[1]
evidence = root / 'evidence'
web = json.loads((evidence / 'public.json').read_text())
cases = web['cases']
node = (evidence / 'node.txt').read_text()
portal = (evidence / 'portal.txt').read_text().strip()
tests = re.findall(r'^([✔✖]) (.+?) \(([\d.]+)ms\)$', node, re.M)
assert len(tests) == int(re.search(r'^ℹ tests (\d+)', node, re.M)[1])
assert len(cases) == web['summary']['total']
assert sum(c['status']=='pass' for c in cases) == web['summary']['passed']
assert all(c['status'] in {'pass','fail'} for c in cases)
assert tests and portal.endswith('tests passed.'), 'Verify the portal run before recording acceptance.'
when = datetime.fromisoformat(web['generatedAt']).strftime('%d %B %Y  ·  %H:%M UTC')
out = root / 'Foldline-UAT.xlsx'
wb = Workbook()
wb.remove(wb.active)
wb.properties.creator = 'Foldline'
wb.properties.title = 'Foldline | Acceptance evidence and participant workbook'
ink, orange, dark, muted = '171814', 'FF5617', 'A6340A', '565A53'
pale, paper, white, ok, good, red, bad = 'FFEDE6','F4F5F1','FFFFFF','E0F3EA','125841','FFE4E4','912825'
def fill(c):
    return PatternFill('solid', fgColor=c)

def paint(c, value=None, bg=white, fg=ink, size=11, bold=False, align='left', link=False):
    c.value = value
    c.fill = fill(bg)
    c.font = Font(name='Calibri',size=size, color=fg, bold=bold, underline='single' if link else None)
    c.alignment = Alignment(horizontal=align, vertical='center', wrap_text=True, indent=1 if align=='left' else 0)
    return c

def band(ws,r,text,first=1,last=None,height=28,**style):
    last=last or ws.max_column
    if first < last: ws.merge_cells(start_row=r,end_row=r,start_column=first,end_column=last)
    ws.row_dimensions[r].height = height
    return paint(ws.cell(r,first), text, **style)

def sheet(title,widths,number,heading,sub,headers=None,freeze='B5',zoom=85):
    ws=wb.create_sheet(title)
    ws.sheet_view.showGridLines=False
    ws.sheet_view.zoomScale=zoom
    ws.sheet_properties.pageSetUpPr.fitToPage=True
    ws.page_setup.orientation='landscape'
    ws.page_setup.paperSize=ws.PAPERSIZE_A3
    ws.page_setup.fitToWidth=1
    ws.page_setup.fitToHeight=0
    ws.print_title_rows='1:4'
    ws.page_margins.left=ws.page_margins.right=0.25
    ws.page_margins.top=ws.page_margins.bottom=0.5
    ws.oddFooter.left.text='Foldline    /    '+title
    ws.oddFooter.right.text='&P    /    &N'
    ws.sheet_properties.tabColor=orange if number in (1,4,5) else ink
    ws.freeze_panes=freeze
    for i,w in enumerate(widths,1): ws.column_dimensions[col(i)].width=w
    n=len(widths)
    top=band(ws,1,f'FOLDLINE    /    {number:02}     +     ACCEPTANCE     /     IRELAND',last=n,height=23,bg=orange,bold=True,size=10)
    if number!=1:
        top.value += '                                     Return to overview  ↗'
        top.hyperlink=Hyperlink(ref='A1',location="'Overview'!A1")
    band(ws,2,heading,height=44,bg=ink,fg=white,size=20,bold=True)
    band(ws,3,sub,height=35,bg=paper,fg=muted)
    if headers:
        row(ws,4,headers,head=True)
    return ws

def row(ws,idx,values,head=False,edit=99,h=None):
    lines=1
    for i,v in enumerate(values,1):
        width=ws.column_dimensions[col(i)].width
        lines=max(lines,len(wrap(str(v),max(6,int(width*0.86)-3))))
        bg=ink if head else ((pale if idx%2 else 'FFF6F2') if i>=edit else (paper if idx%2 else white))
        fg=white if head else (dark if i==1 else ink)
        if v=='Pass': bg,fg=ok,good
        if v=='Fail': bg,fg=red,bad
        paint(ws.cell(idx,i),v,bg,fg,10 if head else 11,head or i==1 or v in ('Pass','Fail'),
              'center' if v in ('Pass','Fail') or isinstance(v,(int,float)) else 'left')
    ws.row_dimensions[idx].height=h or max(33,lines*16+12)

def validate(ws,ran,options):
    dv=DataValidation(type='list',formula1='"'+','.join(options)+'"',allow_blank=True,showErrorMessage=True)
    dv.errorTitle='Check your entry'
    dv.error='Choose a value from the list.'
    ws.add_data_validation(dv)
    dv.add(ran)
def colour(ws,ran,word,bg):
    ws.conditional_formatting.add(ran,CellIsRule(operator='equal',formula=['"'+word+'"'],fill=fill(bg)))
def filtered(ws):
    ws.auto_filter.ref=f'A4:{col(ws.max_column)}{ws.max_row}'

main=sheet('Overview',[25,17,17,17,23,29],1,'Acceptance evidence & fieldwork',
    'Browser run   /   '+when+'      •      Republic of Ireland      •      Synthetic records only',freeze='A4',zoom=95)
browser=sheet('Browser',[16,23,39,51,60,13],2,'Customer journeys',
    web['browser']+'    /    320, 390, 768, 1024 and 1440 px    /    Reduced motion and a Los Angeles browser clock. Source file  ·  evidence/public.json',
    ['Case','Area','Task','Expected behaviour','Observed result','Status'],freeze='C5',zoom=75)
for i,c in enumerate(cases,5):
    row(browser,i,[c['id'],c['area'],c['task'],c['expected'],c['observed'],c['status'].title()])
filtered(browser)

system=sheet('System',[19,22,82,16,15,32],3,'System checks & connected journey',
    'The final row is one end-to-end browser journey with two sessions. Its individual assertions are counted together. All tests use disposable data or test fixtures.',
    ['Case','Area','Verified behaviour','Result','Run time (ms)','Test file'],freeze='C5',zoom=78)
testfiles={f.stem.split('.')[0]:f.read_text() for f in (root/'tests').glob('*.test.mjs')}
def suite(name):
    for k,t in testfiles.items():
        if name in t: return k
    if 'Dublin business hours stay constant' in name or 'Irish public holidays match' in name: return 'appointments'
    return 'server'
areas={'appointments':'Irish calendar','server':'Server & API','alerts':'Team alerts','blog':'Blog editor','estimate':'Calculator'}
for n,(symbol,name,duration) in enumerate(tests,1):
    key=suite(name)
    row(system,n+4,[f'SYS-{n:03}',areas.get(key,key),name,'Pass' if symbol=='✔' else 'Fail',float(duration),f'tests/{key}.test.mjs'])
    system.cell(n+4,5).number_format='0.00'
row(system,system.max_row+1,['PORTAL-001','Client & team',portal,'Pass',None,'tests/portal.py'])
filtered(system)

prompts=[
 ('T1','Context','Think of the last invoice that was held up. What happened, how long did it take and how did you resolve it?', 'Record the problem, time and outcome without names. Use “No example” if needed. This is background research.'),
 ('T2','First view','Show the homepage for ten seconds, then hide it. What does this business do? Who would it help? What would you try first?', 'Describes a business task Foldline could improve and identifies a next step.'),
 ('T3','Sample job','Try a sample job. What could go wrong? What has gone out to the customer? What decision remains?', 'Identifies the discrepancy and the human decision. Understands the record is fictional and nothing was sent.'),
 ('T4','Price','Find the likely cost of automating one task. Do you have to pay for a written review? When would this be poor value?', 'Finds the starting fee and VAT treatment, distinguishes the optional review and considers running costs or low volume.'),
 ('T5','Contact','On the test site, ask for a call. Find the reply and change your plans. Who can read the reply?', 'Uses the saved link, reads the reply, moves or cancels the call, and knows the link grants access to the conversation.'),
 ('T6','Blog','Find one useful result about AI. How would you check the evidence? What would you pass on to a colleague?', 'Finds the original source and explains one practical use or limitation.')]
guide=sheet('Session guide',[12,21,56,59,16,17],4,'Moderator guide',
    'Two rounds of six participants. Recruit from separate firms. Choose a mix of mobile and assistive technology users, including people less comfortable with software.',
    ['Task','Focus','Prompt','Evidence to look for','Round 2 unaided','Round 2 goal'],freeze='B5',zoom=80)
sessions=sheet('Sessions',[15,11,18,22,11,19,17,19,13,16,36,32,16],5,'Participant notes',
    'Planned recruitment slots only. Enter observations in the shaded columns after each session. Use the Session guide for tasks and evidence. Record confidence from 1 (unsure) to 5 (sure).',
    ['Code','Round','Sector','Role','Task','Focus','Device','Outcome','Seconds','Confidence','First wrong turn or difficulty','Help given or finding','Defect ID'],freeze='B5',zoom=70)
for person in range(12):
    group=person//6+1
    sector='Transport' if person%6<3 else 'Wholesale'
    role='Owner' if person%2==0 else 'Accounts / dispatch'
    for k,topic,*_ in prompts:
        row(sessions,sessions.max_row+1,[f'IE-{person+1:02}',group,sector,role,k,topic,None,'Pending',None,None,None,None,None],edit=7,h=42)
filtered(sessions)
validate(sessions,'H5:H76',['Pending','Recorded','No example','Unaided','With help','Blocked','Skipped'])
validate(sessions,'J5:J76',['1','2','3','4','5'])
colour(sessions,'H5:H76','Unaided',ok)
colour(sessions,'H5:H76','Blocked',red)
for i,(k,topic,prompt,goal) in enumerate(prompts,5):
    count=f'=COUNTIFS(Sessions!B$5:B$76,2,Sessions!E$5:E$76,A{i},Sessions!H$5:H$76,"Unaided")'
    row(guide,i,[k,topic,prompt,goal,count if i>5 else 'Context',5 if i>5 else 'No target'],h=85)
for i,t in enumerate([
    'Before each session, agree a deletion date and obtain permission for any recording. Use participant codes and made-up enquiry details. Keep recordings and private links out of the workbook.',
    'For T1 select Recorded or No example. For T2–T6 select Unaided, With help, Blocked or Skipped. A team member should send a reply during T5. Record the first point at which a hint was needed.',
    'After round one, fix barriers and repeat with six new people. Aim for five of six completing each core journey unaided in round two. A small sample cannot establish a conversion rate.',
    'Stop for any exposure of client data, an accidental booking, blocked accessibility or a mistaken belief that the demo sent an invoice. Log the defect and repeat the affected task after a fix.'
],12): band(guide,i,t,height=45,bg=paper if i%2 else pale)

bugs=sheet('Defects',[15,21,18,20,39,31,20,31,17,18,28],6,'Defect log & retests',
    'Use a case ID or a participant code and task. Blocker stops release. High prevents completion. Medium requires a workaround. Low is a minor issue. Record the fix and independent retest before closing.',
    ['Defect ID','Case or session','Severity','Status','Steps to reproduce','Expected vs observed','Owner','Fix or decision','Retest date','Retest result','Retested by or evidence'],freeze='B5',zoom=70)
for i in range(5,55):
    row(bugs,i,[None]*11,edit=1,h=48)
    bugs.cell(i,9).number_format='dd mmm yyyy'
validate(bugs,'C5:C54',['Blocker','High','Medium','Low'])
validate(bugs,'D5:D54',['New','Assigned','Fixed','Reopened','Closed','Deferred'])
validate(bugs,'J5:J54',['Pending','Passed','Failed'])
colour(bugs,'C5:C54','Blocker',red)
colour(bugs,'J5:J54','Passed',ok)
colour(bugs,'J5:J54','Failed',red)
filtered(bugs)

row(main,5,['Automated run','Checks','Passed','Failed','Open sheet','Evidence'],head=True,h=34)
passed_node=sum(x[0]=='✔' for x in tests)
counts=[('Public website',len(cases),web['summary']['passed'],'Browser','evidence/public.json'),
        ('System logic',len(tests),passed_node,'System','evidence/node.txt'),
        ('Client to team',1,1,'System','evidence/portal.txt')]
for i,(area,total,passed,name,source) in enumerate(counts,6):
    row(main,i,[area,total,passed,total-passed,None,source],h=34)
    c=paint(main.cell(i,5),name,pale,dark,11,True,link=True)
    c.hyperlink=Hyperlink(ref=c.coordinate,location=f"'{name}'!A{system.max_row if i==8 else 1}")
total=sum(x[1] for x in counts)
passed=sum(x[2] for x in counts)
row(main,9,['Total checks',total,passed,total-passed,'Release snapshot','Automated only'],head=True,h=38)
band(main,11,'Customer sessions   /   planned',height=35,bg=ink,fg=white,bold=True,size=14)
band(main,12,'12 recruitment slots    •    6 transport and 6 wholesale    •    6 tasks each    •    72 observations to collect',height=32,bg=paper,bold=True)
for i,(title,desc) in enumerate([
    ('Session guide','Review the prompts, success criteria and second round target with the moderator.'),
    ('Sessions','Save a separate working copy. Record one outcome per participant and task in the shaded cells.'),
    ('Defects','Assign each issue to an owner. Link it to the affected case and record the retest result.')
],13):
    c=paint(main.cell(i,1),title,pale,dark,11,True,link=True)
    c.hyperlink=Hyperlink(ref=c.coordinate,location=f"'{title}'!A1")
    band(main,i,desc,first=2,height=38,bg=paper if i%2 else white)
band(main,17,'Scope & decision',height=35,bg=ink,fg=white,bold=True,size=14)
band(main,18,'The automated run used test data. Customer interviews, physical devices, assistive technologies, live email delivery and production hosting require separate verification. The results cannot establish an improvement in sales.',height=47,bg=paper)
band(main,19,'Record the decision after customer testing and the operational checks. Company details, data protection, pricing, availability and hosting require owner review. Keep credentials and client data out of this workbook.',height=47,bg=paper)
for c,t in [(1,'Decision'),(3,'Reviewer'),(5,'Date')]:
    paint(main.cell(21,c),t,ink,white,bold=True)
    paint(main.cell(21,c+1),None,pale,ink)
main['F21'].number_format='dd mmm yyyy'
main.row_dimensions[21].height=35
validate(main,'B21',['Pending','Hold','Approved'])
main['B21']='Pending'
main.page_setup.fitToHeight=1
main.print_title_rows=None
guide.page_setup.fitToHeight=1
wb.save(out)
check=load_workbook(out)
assert check.sheetnames==['Overview','Browser','System','Session guide','Sessions','Defects']
assert check['Overview']['B9'].value==len(tests)+len(cases)+1
assert [x[0] for x in check['Browser'].iter_rows(min_row=5,values_only=True)]==[c['id'] for c in cases]
assert [x[2] for x in check['System'].iter_rows(min_row=5,values_only=True)]==[t[1] for t in tests]+[portal]
assert all(check['Sessions'][f'H{i}'].value=='Pending' for i in range(5,77))
assert check['Session guide']['E10'].data_type=='f'
assert not any(c.data_type=='f' for tab in ['Browser','System'] for rowdata in check[tab] for c in rowdata)
print(f'Workbook verified. {len(cases)} browser, {len(tests)} system, 1 connected journey and 72 pending tasks.')
