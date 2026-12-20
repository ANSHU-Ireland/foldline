"""Rebuild Foldline's buyer deck and its PDF. Run python scripts/pitch.py after npm ci.
Uses python-pptx, PyMuPDF, fontTools with brotli, ImageMagick and headless LibreOffice.
Build files stay in scratch/pitch. No client data or external services are used.
"""
from pathlib import Path
import json
import os
import subprocess
import sys
import xml.sax.saxutils as xml
import fitz
from pptx import Presentation
from pptx.util import Pt
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.dml.color import RGBColor

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'scratch/pitch'
FONTS = OUT/'fonts'
FONTS.mkdir(exist_ok=True,parents=True)
os.chdir(ROOT)

# Use the same licensed fonts as the site. No global installation is needed.
font_setup = """
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
for weight, style in [(415, 'Regular'), (635, 'Bold')]:
    font=TTFont('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')
    instantiateVariableFont(font,{'wght':weight},inplace=True)
    bold=style=='Bold'
    font.flavor=None
    for name in font['name'].names:
        value={1:'Inter',2:style,4:'Inter '+style,6:'Inter-'+style}.get(name.nameID)
        if value:
            name.string=value.encode(name.getEncoding())
    font['OS/2'].usWeightClass=700 if bold else 400
    font['OS/2'].fsSelection=(font['OS/2'].fsSelection & ~96) | (32 if bold else 64)
    font['head'].macStyle=1 if bold else 0
    font.save('scratch/pitch/fonts/Inter-'+style+'.ttf')
mono=TTFont('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff')
mono.flavor=None
mono.save('scratch/pitch/fonts/IBM-Plex-Mono.ttf')
"""
try:
    import brotli
    font_python=sys.executable
except ImportError:
    font_python='/usr/bin/python3'
subprocess.run([font_python, '-c', font_setup],check=True)
fonts_config=OUT/'fonts.conf'
fonts_config.write_text('<fontconfig><include>/etc/fonts/fonts.conf</include><dir>'+
    xml.escape(str(FONTS))+'</dir><cachedir>'+xml.escape(str(OUT/'fontcache'))+'</cachedir></fontconfig>')
env={**os.environ,'FONTCONFIG_FILE':str(fonts_config)}
for art in ('scanner','clipboard','inbox','emblem'):
    # PowerPoint requires a PNG fallback for WebP.
    subprocess.run(['convert','public/art/'+art+'.webp',str(OUT/(art+'.png'))],check=True)
cfg=json.loads((ROOT/'settings.json').read_text())
review, auto, build = ['€'+format(int(cfg[k]),',') for k in ('reviewPrice','automationPrice','softwarePrice')]
core=int(subprocess.check_output(['node','--input-type=module','-e',
    "import {rates} from './src/sales-plan.js'; console.log(rates.Core)"], text=True).strip())
p=Presentation()
p.slide_width=Pt(960)
p.slide_height=Pt(540)
p.core_properties.title='Foldline | From delivery docket to draft invoice'
p.core_properties.subject='A worked example for Irish distribution teams'
p.core_properties.author='Foldline'
p.core_properties.last_modified_by='Foldline'
p.core_properties.comments=''
INK='171814'
PAPER='F8F8F6'
ORANGE='FF5617'
FADED='565752'
PALE='DDDCD6'
OFF='EBEBE7'
ASH='B4B5AF'
GRAPHITE='42433F'
RUST='B93606'
WHITE='FFFFFF'
FONT='Inter'
MONO='IBM Plex Mono'
rgb=RGBColor.from_string
def rect(s, x,y,w,h, fill, name='Rule'):
    obj=s.shapes.add_shape(MSO_SHAPE.RECTANGLE,Pt(x),Pt(y),Pt(w),Pt(h))
    obj.name=name
    obj.fill.solid()
    obj.fill.fore_color.rgb=rgb(fill)
    obj.line.fill.background()
    obj.shadow.inherit=False
    return obj

def txt(s,value,x,y,w,fs,colour=INK,bold=False,mono=False,align='left',leading=1.16,track=None,name=None,punct=False):
    # Explicit line breaks keep headings editable and predictable across renderers.
    lines=value.split('\n')
    h=fs*(len(lines)*leading+.2)
    obj=s.shapes.add_textbox(Pt(x),Pt(y),Pt(w),Pt(h))
    obj.name=name or lines[0][:58]
    f=obj.text_frame
    f.auto_size=MSO_AUTO_SIZE.NONE
    f.word_wrap=False
    f.vertical_anchor=MSO_ANCHOR.TOP
    f.margin_top=f.margin_left=f.margin_bottom=f.margin_right=0
    if track is None: track=.072 if mono else (-.052 if bold and fs>=30 else -.030 if bold else -.017)
    for i,ln in enumerate(lines):
        para=f.paragraphs[0] if not i else f.add_paragraph()
        para.alignment={'left':PP_ALIGN.LEFT,'right':PP_ALIGN.RIGHT,'center':PP_ALIGN.CENTER}[align]
        para.line_spacing=Pt(leading*fs)
        para.space_before=para.space_after=Pt(0)
        runs=[(ln,colour)]
        if punct and i==len(lines)-1 and ln[-1] in '?.':
            runs=[(ln[:-1],colour),(ln[-1],ORANGE)]
        for segment,paint in runs:
            r=para.add_run()
            r.text=segment
            r.font.name=MONO if mono else FONT
            r.font.size=Pt(fs)
            r.font.bold=bold
            r.font.color.rgb=rgb(paint)
            props=r._r.get_or_add_rPr()
            props.set('spc',str(round(track*fs*100)))
            props.set('lang','en-IE')
    return obj

def mono(s,text,x,y,w,col=FADED,size=10,align='left'):
    return txt(s,text.upper(),x,y,w,size,col,mono=True,align=align)

def picture(s,art,x,y,size,description):
    obj=s.shapes.add_picture(str(OUT/(art+'.png')),Pt(x),Pt(y),Pt(size),Pt(size))
    obj.name=art.capitalize()+' illustration'
    obj._element.nvPicPr.cNvPr.set('descr',description)
    return obj

def mark(s,x,y,k,col=ORANGE):
    for pts in [[(0,37),(15,1),(41,1),(36.9,10.8),(21.2,10.8),(10.3,37)],[(17.3,26),(21.3,16.2),(34.8,16.2),(30.7,26)]]:
        builder=s.shapes.build_freeform(Pt(pts[0][0]*k),Pt(pts[0][1]*k))
        builder.add_line_segments([(Pt(a*k),Pt(b*k)) for a,b in pts[1:]],close=True)
        obj=builder.convert_to_shape(Pt(x),Pt(y))
        obj.name='Foldline mark'
        obj.fill.solid()
        obj.fill.fore_color.rgb=rgb(col)
        obj.line.fill.background()
        obj.shadow.inherit=False

def slide(section,notes,colour=PAPER):
    no=len(p.slides)+1
    s=p.slides.add_slide(p.slide_layouts[6])
    s.background.fill.solid()
    s.background.fill.fore_color.rgb=rgb(colour)
    on_dark=colour==INK
    main=PAPER if on_dark else INK
    tone=INK if colour==ORANGE else ASH if on_dark else FADED
    brand=INK if colour==ORANGE else ORANGE
    mark(s,48,29,.509,brand)
    txt(s,'Foldline',74,26,130,18,main,True,track=-.051)
    mono(s,section,336,31,474,tone,10.4,'right')
    rect(s,832,32,1,13,tone)
    mono(s,f'{no:02d} / 08',848,31,64,main,10.4,'right')
    rect(s,48,68,864,.75,'BA3F13' if colour==ORANGE else GRAPHITE if on_dark else PALE)
    s.notes_slide.notes_text_frame.text=notes
    return s

def title(s,value,colour=INK,sz=42):
    txt(s,value,46,93,872,sz,colour,True,leading=1.12,punct=True,name='Slide title')

s=slide('Irish distribution teams',
    'Where does a signed docket go when the driver gets back? We build software that checks the paperwork against your order, then puts the decision in front of accounts. The scanner is an illustration of the software process. You do not need to buy a device.')
picture(s,'scanner',509,86,403,'A Foldline illustration of a short delivery and draft invoice.')
txt(s,'From delivery\ndocket to\ndraft invoice.',45,126,477,61,bold=True,leading=1.045,punct=True,name='Presentation title')
txt(s,'Foldline connects your order and accounts\nsoftware so your team can check what\narrived before sending the bill.',48,355,481,20,FADED,leading=1.33)

s=slide('Worked example  /  Cork',
    'A builders’ merchant in Cork has an order for twelve packs. The driver left ten. Ask who would check the customer’s terms. If part billing is allowed, accounts can approve €450 and leave €90 open. Otherwise, hold the invoice. The €90 belongs to a later delivery. It is not a saving.')
title(s,'12 packs ordered. 10 signed for.')
txt(s,'A sample order for insulation at €45 a pack, before VAT.',48,158,855,18,FADED)
for y,label,equation,value in [(221,'Purchase order','12 × €45','€540'),(283,'Signed docket','10 × €45','€450'),(345,'Still to deliver','2 × €45','€90')]:
    rect(s,48,y-8,483,.88,PALE)
    txt(s,label,48,y+4,200,17,INK,True)
    txt(s,equation,263,y+4,120,17,FADED)
    txt(s,value,402,y+1,126,20,INK,True,align='right')
rect(s,48,399,483,.88,PALE)
rect(s,573,206,339,260,WHITE,'Draft invoice paper')
rect(s,573,206,339,5,ORANGE)
mono(s,'Draft for accounts',596,232,288)
txt(s,'€450',593,252,297,57,INK,True)
txt(s,'Bill the ten packs only if the\ncustomer accepts part deliveries.\nOtherwise, hold the invoice until\ndispatch confirms the balance.',596,340,297,16,FADED,leading=1.34)
mono(s,'Sample figures  /  PO–4826',48,441,480)

s=slide('How the software works',
    'Start with example records. A simple rule may be enough for the calculation. AI can help read an unfamiliar note, but the original document stays available for inspection. Which person in your business should make the call on a short delivery?',INK)
title(s,'Who decides what gets billed?',PAPER)
txt(s,'Your accounts team does. The software prepares the evidence.',48,160,844,19,ASH)
for i,(label,heading,detail) in enumerate([
    ('01  /  Inbox','Match the order','Use the order reference to\nfind the right job. Keep the\nsigned docket alongside it.'),
    ('02  /  Dispatch','Check the delivery','Compare quantities. Send\nshort deliveries and missing\nsignatures to dispatch.'),
    ('03  /  Accounts','Approve the bill','Review the draft and the\ncustomer’s terms. Record\nwho approved the invoice.')]):
    x=48+294*i
    rect(s,x,241,269,1,GRAPHITE)
    mono(s,label,x,262,269,ORANGE,11)
    txt(s,heading,x,299,276,24,PAPER,True)
    txt(s,detail,x,346,275,17,PALE,leading=1.36)
txt(s,'If AI reads a handwritten note, staff can check the original before acting.',48,473,866,14,ASH)

s=slide('A practical trial',
    'Use a made-up batch, never private files, for this exercise. Agree a pass condition for each test in advance. If an unclear order turns into an invoice or a retry produces a duplicate, correct it and repeat the trial before considering live use.')
title(s,'Try four dockets before you buy.')
txt(s,'Give every supplier the same test. Ask to see the result on screen.',48,158,851,18,FADED)
picture(s,'clipboard',39,196,289,'A field service job sheet showing costs and a highlighted call-out.')
for y,head,body in [(212,'Everything matches','Prepare a draft for accounts to check.'),(281,'Two packs are missing','Flag the difference and keep the balance open.'),(350,'The order number is missing','Ask dispatch to identify the job. Leave it unbilled.'),(419,'The same file arrives twice','Keep one draft and show the duplicate.')]:
    rect(s,368,y-8,544,.85,PALE)
    txt(s,head,368,y,532,18,INK,True)
    txt(s,body,368,y+26,542,15.8,FADED)

s=slide('Illustrative costs  /  Your figures will differ',
    'Ask for the monthly volume, time spent and realistic hourly cost. Time a sample of ten jobs twice, including exceptions and review. Count only minutes the team can genuinely reuse. Compare all setup and running costs. Do not equate time freed with payroll savings.')
title(s,'What would one minute be worth?')
txt(s,'Suppose your team checks 500 dockets a month at €30 per staff hour.',48,158,861,18,FADED)
for i,(minutes,hours,amount) in enumerate([('1 minute','8 hours 20 minutes','€250'),('4 minutes','33 hours 20 minutes','€1,000')]):
    x=48+i*449
    rect(s,x,219,413,3,ORANGE if i else INK)
    mono(s,minutes+' saved per docket',x,239,416,FADED,10.4)
    txt(s,amount,x-2,263,410,53,INK,True)
    txt(s,hours+' freed each month',x,341,422,17,INK,True)
txt(s,'This is the value of staff time. Cash savings depend on what actually changes,\nsuch as lower overtime. Count time spent checking drafts and fixing mistakes.',48,413,866,17,FADED,leading=1.4)

s=slide('Fees  /  Euro excluding VAT',
    f'The review is optional. We can quote directly for a clear scope. The {auto} starting price assumes the two systems can already exchange data. Agree scope, ownership and any setup or running costs before commitment. The example on the previous page frees up at most €12,000 worth of time per year. That would not justify a managed service starting at €{core*12:,} per year. Only consider that offer when you have measured a much larger recurring need.')
title(s,'What would the first project cost?')
txt(s,'Choose the smallest step that answers your question. We agree a fixed quote before work begins.',48,157,877,16.3,FADED)
for y,head,scope,fee in [(220,'Workflow review','A remote session, a process map, a written plan and a quote.',review),(294,'Task automation','One job across two compatible tools, testing and training.','From '+auto),(368,'Custom software','One task for one team, secure sign-in, code and training.','From '+build)]:
    rect(s,48,y-14,864,.88,PALE)
    txt(s,head,48,y-3,576,19,INK,True)
    txt(s,scope,48,y+24,625,15.2,FADED)
    txt(s,fee,652,y+3,259,25,INK,True,align='right')
rect(s,48,429,864,.88,PALE)
txt(s,f'Skip the review if your scope is clear. Hosting, licences and AI usage cost extra.\nOptional managed service starts at €{core:,} a month for 12 months (€{core*12:,} before extras).',48,448,871,15.8,FADED,leading=1.32)

s=slide('Choosing a supplier',
    'Offer these same questions for every proposal, including ours. Ask whether the buyer needs a one-process trial, an internal configuration change or a broader programme. Agree who will sign off the trial and the evidence they need. Do not assume a competitor’s terms, price or staffing.',INK)
txt(s,'Ask every supplier\nfor the same proof.',47,111,470,43,PAPER,True,leading=1.08,punct=True)
picture(s,'emblem',78,220,265,'Foldline layered monogram.')
for y,head,description in [(117,'Show the exception','What happens when the same delivery\narrives twice or the signature is missing?'),(213,'Name the people','Who builds it, who sees our data and\nwho picks up the phone if it stops?'),(309,'Price the first year','What will we pay for the build, usage,\nlicences, changes and ongoing support?'),(405,'Explain the handover','Which code, instructions and accounts\nwill we control when the work ends?')]:
    rect(s,518,y-9,394,.85,GRAPHITE)
    txt(s,head,518,y,394,19,PAPER,True)
    txt(s,description,518,y+31,399,16.5,PALE,leading=1.3)

s=slide('Free 30-minute call',
    'Would it be useful to put one made-up docket through these checks with your accounts lead? If yes, agree a time together and confirm who should attend. If the current software can solve the problem, explain that route. Respect a decision to stop here.',ORANGE)
txt(s,'Let’s walk through\none delivery.',45,97,872,59,INK,True,leading=1.045,name='Closing invitation')
txt(s,'Bring someone from dispatch or accounts and a made-up order.\nLeave customer records and passwords out of the call.',48,254,860,19,INK,leading=1.32)
rect(s,48,337,864,.9,'AE3A0D')
for i,(when,what) in enumerate([('First 10 minutes','Trace the job from delivery\nto invoice.'),('Next 10 minutes','Check a short delivery\nand a duplicate.'),('Last 10 minutes','Decide whether a change\nwould pay for itself.')]):
    x=48+i*294
    mono(s,when,x,360,260,INK,10.7)
    txt(s,what,x,385,280,16.8,INK,True,leading=1.3)
txt(s,'Shall we pick a time? The call is free and there’s no obligation to proceed.',48,470,870,16,INK)

assert len(p.slides)==8
for page in p.slides:
    for shape in page.shapes:
        for ref in shape._element.xpath('./p:style/a:effectRef'):
            ref.set('idx','0')
pptx=ROOT/'Foldline-Pitch.pptx'
p.save(pptx)
subprocess.run(['soffice','--headless','--convert-to','pdf','--outdir',str(ROOT),str(pptx)],check=True,env=env)
doc=fitz.open(ROOT/'Foldline-Pitch.pdf')
assert len(doc)==8
fitz.TOOLS.set_small_glyph_heights(True)
for num,page in enumerate(doc,1):
    page.get_pixmap(matrix=fitz.Matrix(1.0,1.0)).save(OUT/('slide%02d.png'%num))
    fonts=set()
    lines=[]
    for block in page.get_text('dict')['blocks']:
        for line in block.get('lines',[]):
            line_text=''.join(sp['text'] for sp in line['spans'])
            for sp in line['spans']:
                fonts.add(sp['font'])
            l,t,r,b=line['bbox']
            if min(l,t)<0 or r>927 or b>526:
                print(num,'margin',line_text[:75],line['bbox'])
            for l2,t2,r2,b2,s2 in lines:
                if min(b,b2)-max(t,t2)>4 and min(r,r2)-max(l,l2)>4:
                    print(num,'overlap',line_text[:32],s2[:32])
            lines.append((l,t,r,b,line_text))
    print(num,'fonts',','.join(sorted(fonts)))
subprocess.run(['montage',*[str(OUT/('slide%02d.png'%i)) for i in range(1,9)],'-tile','2x4','-geometry','484x272+4+4','-background','#c9cbc6',str(OUT/'all.jpg')],check=True)
