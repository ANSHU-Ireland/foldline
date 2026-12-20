"""Generate the private A4 seller handbook with python scripts/field-guide.py.
Requires npm ci and Python with reportlab, pillow, fonttools and brotli.
"""
import os, re, subprocess, sys
from pathlib import Path
from html import escape
from reportlab.lib import colors
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph, Table, TableStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from PIL import Image

os.chdir(Path(__file__).resolve().parents[1])
temp = Path('scratch/field')
temp.mkdir(parents=True,exist_ok=True)
try:
    import brotli
    font_python=sys.executable
except ImportError:
    font_python='/usr/bin/python3'
subprocess.run([font_python, '-c', """
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
for tag,weight in [('Text',410),('Strong',650),('Mono',0)]:
    if weight:
        f=TTFont('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')
        instantiateVariableFont(f,{'wght':weight},inplace=True)
    else:
        f=TTFont('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff')
    if weight:
        for record in f['name'].names:
            if record.nameID == 6:
                record.string=('Inter-'+tag).encode(record.getEncoding())
    f.flavor=None
    f.save('scratch/field/'+tag+'.ttf')
"""],check=True)
for font in ['Text','Strong','Mono']:
    pdfmetrics.registerFont(TTFont(font,str(temp/(font+'.ttf'))))
    pdfmetrics.registerFontFamily(font,normal=font,bold='Strong')
W,H=A4
M=41
A=W-2*M
c=Canvas('Foldline-Field-Guide.pdf', pagesize=A4)
c.setTitle('Foldline  /  Freelance sales field guide')
c.setAuthor('Foldline')
ink,grey,rule,orange,rust,white,tint=map(colors.HexColor,
     ['#171814','#565752','#D6D6D0','#FF5617','#AF3508','#FFFFFF','#F4F4F1'])

def read(file):
    sections=re.split('^#{1,3} ',Path(file).read_text(),flags=re.M)[1:]
    return [s.partition('\n')[2].strip() for s in sections]
f=read('FREELANCE-SALES.md')
r=read('COMPETITIVE-RESEARCH.md')
assert len(f)==13 and len(r)==6
intro=f[0].split('\n\n',1)[1]
call='Buyer conversations'
team='Sales operations'
manage='Managing the team'
intel='Competitor research'
pages=[
('Republic of Ireland','Freelance sales field guide',intro),
(call,'The first conversation',f[1]),
(call,'A half-hour discovery call',f[2]),
(call,'Choose the smallest useful offer',f[3]),
(call,'Responding to objections',f[4]),
(call,'A fair test for each supplier',f[5]),
(team,'Build the pipeline',f[6]+'\n\n'+f[7]),
(team,'Your account and sales stages',f[8]),
(manage,'The 2027 acquisition plan',f[9]),
(manage,'Recruit, coach and offboard',f[10]),
(manage,'Attribution and payment',f[11]),
(team,'Contact and data rules',f[12]+'\n\n### Using competitive research\n\n'+r[5]),
(intel,'When buyers mention Consulting.ie',r[0]+'\n\n'+r[1]),
(intel,'When buyers mention Accenture',r[2]),
(intel,'When price is the objection',r[3]),
(intel,'Compare proposals on evidence',r[4])]
def link(m):
    title,url=m.groups()
    if url.startswith('https://'):
        return '<a color="#AE3304" href="'+url+'"><u>'+title+'</u></a>'
    if url=='COMPETITIVE-RESEARCH.md':
        return '<a color="#AE3304" href="#p13"><u>'+title+'</u></a>'
    return title
def para(text,size=10,font='Text',colour=ink,align=0):
    text=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',link,escape(text))
    text=re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',text)
    text=re.sub(r'`(.+?)`',r'<font face="Mono">\1</font>',text)
    return Paragraph(text,ParagraphStyle('copy',fontName=font,fontSize=size,
                leading=size*1.38,textColor=colour,alignment=align,splitLongWords=False))
def table(rows,widths,size,pad,grid=True):
    ws=[A*x/100 for x in widths]
    spec=[('VALIGN',(0,0),(-1,-1),'TOP')]
    for side in ['LEFT','RIGHT','TOP','BOTTOM']:
        spec.append((side+'PADDING',(0,0),(-1,-1),pad if side in ['TOP','BOTTOM'] else 8))
    if grid:
        spec+=[('BACKGROUND',(0,0),(-1,0),ink),('ROWBACKGROUNDS',(0,1),(-1,-1),[white,tint]),
               ('LINEBELOW',(0,1),(-1,-1),0.45,rule)]
    else:
        spec+=[('BACKGROUND',(0,0),(-1,-1),tint),('LINEBEFORE',(0,0),(0,-1),2.5,orange)]
    cells=[]
    for i,row in enumerate(rows):
        line=[]
        for j,s in enumerate(row):
            h=grid and i==0
            line.append(para(s,size*(.95 if h else 1),'Strong' if h or (grid and j==0) else 'Text',
                             white if h else ink,2 if j and len(widths)==5 else 0))
        cells.append(line)
    return Table(cells,colWidths=ws,style=TableStyle(spec))
def layouts(source,pt,pad):
    result=[]
    for block in source.split('\n\n'):
        if block.startswith('|'):
            rows=[[part.strip() for part in v.strip('|').split('|')] for v in block.splitlines()]
            del rows[1]
            widths={'Who is listening':[20,34,46],'Minutes':[13,46,41],'Buyer need':[23,42,35],
                    'Buyer says':[29,71],'Option':[20,42,38],'Provider':[20,43,37],
                    'What to check':[18,42,40],'Requirement':[24,76]}.get(rows[0][0],
                    [27,17,17,21,18] if len(rows[0])==5 else [19,81])
            result.append(table(rows,widths,pt*.925,pad))
        elif block.startswith('>'):
            rows=[[s[2:]] for s in block.splitlines() if s.startswith('> ')]
            result.append(table(rows,[100],pt*1.03,pad,False))
        elif re.match(r'^(-|1\.) ',block):
            for ix,l in enumerate(block.splitlines()):
                obj=Table([[para(f'{ix+1:02}',pt,'Mono',rust),para(l.partition(' ')[2],pt)]],
                      colWidths=[35,A-35],style=TableStyle([
                      ('VALIGN',(0,0),(-1,-1),'TOP'),
                      ('LEFTPADDING',(0,0),(-1,-1),0),
                      ('RIGHTPADDING',(0,0),(-1,-1),0),
                      ('TOPPADDING',(0,0),(-1,-1),0),
                      ('BOTTOMPADDING',(0,0),(-1,-1),2),
                      ('LINEBELOW',(0,0),(-1,-1),.45,rule)]))
                result.append(obj)
        elif block.startswith('### '):
            result.append(para(block[4:],pt*1.35,'Strong'))
        else:
            result.append(para(block,pt))
    return [(v,v.wrap(A,1000)[1]) for v in result]
def text(x,y,s,pt=10,font='Text',colour=ink):
    c.setFillColor(colour)
    c.setFont(font,pt)
    c.drawString(x,H-y,s)
def art(name,x,top,width):
    im=Image.open('public/art/'+name+'.webp').convert('RGBA')
    c.drawImage(ImageReader(im),x,H-top-width,width,width,mask='auto')
def line(y):
    c.setStrokeColor(rule)
    c.setLineWidth(.6)
    c.line(M,H-y,W-M,H-y)
def decorate(n,group,title):
    c.bookmarkPage('p'+str(n))
    c.addOutlineEntry(title,'p'+str(n))
    c.setFillColor(orange)
    for coords in [[(0,37),(15,1),(41,1),(36.9,10.8),(21.2,10.8),(10.3,37)],
                   [(17.3,26),(21.3,16.2),(34.8,16.2),(30.7,26)]]:
        p=c.beginPath()
        for ix,(x,y) in enumerate(coords):
            (p.moveTo if ix==0 else p.lineTo)(M+x*.52,H-28-y*.52)
        p.close()
        c.drawPath(p,fill=1,stroke=0)
    text(M+27,44,'Foldline',17,'Strong')
    text(M+155,42,'SALES   /   INTERNAL ONLY',9,'Mono',rust)
    text(W-M-98,42,'20 DECEMBER 2026',10,'Mono',grey)
    line(60)
    line(H-54)
    text(M,H-33,'FOLDLINE    /    IRELAND',9,'Mono',grey)
    text(W-M-45,H-33,f'{n:02} / {len(pages):02}',10,'Mono')
    if n>1:
        text(M+210,H-33,'BACK TO CONTENTS',9,'Mono',rust)
        c.linkRect('', 'p1',(M+205,22,M+308,47),thickness=0)
    text(M,90,group.upper(),10,'Mono',rust)
    size=26
    while pdfmetrics.stringWidth(title,'Strong',size)>A:
        size-=.5
    text(M,124,title,size,'Strong')
for n,(group,title,source) in enumerate(pages,1):
    decorate(n,group,title)
    for step in range(38):
        pt=12.1-step*.1
        pad=max(4,10-step*.28)
        gap=max(8,15-step*.33)
        blocks=layouts(source,pt,pad)
        hh=sum(h for _,h in blocks)+gap*(len(blocks)-1)
        if hh<623: break
    print(n,round(pt,2),round(hh,1))
    assert hh<623
    y=145
    for v,h in (blocks if n>1 else []):
        y+=h
        v.drawOn(c,M,H-y)
        y+=gap
    if n==1:
        y=146
        for txt in intro.split('\n\n'):
            v=para(txt,10.8)
            y+=v.wrap(313,500)[1]
            v.drawOn(c,M,H-y)
            y+=12
        art('clipboard',M+319,141,191)
        y=max(363,y+11)
        text(M,y,'CONTENTS',10,'Mono',rust)
        for k,(_,h1,_) in enumerate(pages[1:],2):
            line(y+9)
            y+=25
            text(M,y,f'{k:02}',10,'Mono',rust)
            text(M+33,y,h1,10.8,'Strong')
            text(M+371,y,pages[k-1][0].upper(),8.2,'Mono',grey)
            c.linkRect('', 'p'+str(k),(M,H-y-5,W-M,H-y+14),thickness=0)
        assert y<774
    if n==6:
        text(M,y+12,'TRIAL NOTES    /    FICTIONAL DATA ONLY',9,'Mono',rust)
        while y<728:
            y+=31
            line(y)
    if n==14:
        text(M,y+12,'WHICH PART OF THE BRIEF IS STILL OPEN?',9,'Mono',rust)
        while y<728:
            y+=31
            line(y)
    if n==16:
        text(M,y+12,'AGREED NEXT STEP    /    OWNER    /    DATE',9,'Mono',rust)
        while y<728:
            y+=31
            line(y)
    c.showPage()
c.save()
