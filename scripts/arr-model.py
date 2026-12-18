"""Build the Foldline 2027 planning model. Requires XlsxWriter and openpyxl.
Run on a copy of the release. A rebuild replaces the workbook and weekly entries.
"""
import math
from pathlib import Path
from datetime import datetime
import xlsxwriter
from openpyxl import load_workbook

root = Path(__file__).resolve().parents[1]
file = root/'Foldline-ARR.xlsx'
book = xlsxwriter.Workbook(str(file))
book.set_properties({'title':'Foldline | 2027 recurring revenue plan','subject':'Ireland • growth scenarios','author':'Foldline'})
names=['Overview','Assumptions','Clients','Economics','Funnel','Weekly']
overview,terms,clients,costs,funnel,weekly=[book.add_worksheet(n) for n in names]
INK='#171814'; PAPER='#F4F4EF'; ORANGE='#FF5617'; ASH='#52554F'; BLUE='#095F95'; PALE='#EDF7FC'
EUR='"€"#,##0;[Red]("€"#,##0);"€"0'
NUM='#,##0;[Red](#,##0);0'
PCT='0.0%;[Red](0.0%);0.0%'
DEC='#,##0.0;[Red](#,##0.0);0.0'
def fmt(**kw):
    return book.add_format({'font_name':'Calibri','font_size':11,'valign':'vcenter','font_color':INK,**kw})
def cell(kind='std',number=None,**kw):
    style={'std':{'bottom':1,'bottom_color':'#E3E4DF'},
           'key':{'bg_color':PAPER,'bold':True},
           'edit':{'font_color':BLUE,'bg_color':PALE,'bottom':1,'bottom_color':'#C9DEE7'},
           'dark':{'bg_color':INK,'font_color':'white','bold':True},
           'accent':{'bg_color':'#FFE8DD','bold':True}}
    return fmt(**{**style[kind],**({'num_format':number} if number else {}),**kw})
mark=fmt(font_name='Consolas',font_size=10,bg_color=ORANGE,bold=True,indent=1)
title=fmt(font_size=22,bg_color=INK,font_color='white',bold=True,indent=1)
subtitle=fmt(text_wrap=True,indent=1,font_color=ASH,bg_color=PAPER)
label=fmt(bg_color=INK,font_color='white',bold=True,indent=1,font_size=11)
head=fmt(bg_color='#E3E4DE',bold=True,align='center',font_size=10,text_wrap=True)
danger=fmt(bg_color='#FDE5E1',font_color='#982900',bold=True)
note=fmt(font_color=ASH,font_size=10,indent=1,text_wrap=True)
link=fmt(font_color=BLUE,underline=1,bold=True,align='center',bg_color=PALE)
def setup(ws,heading,sub,nrows,widths):
    end=chr(64+len(widths)); ws.endcol=end
    ws.hide_gridlines(2); ws.set_zoom(85); ws.set_landscape(); ws.set_paper(9)
    ws.fit_to_pages(1,1);ws.center_horizontally();ws.set_margins(.26,.26,.45,.5)
    ws.set_footer('&LFoldline     /     Ireland 2027     /     Planning assumptions&C&A&R&P     /     &N',{'margin':.22})
    ws.print_area('A1:'+end+str(nrows));ws.set_default_row(21)
    for i,w in enumerate(widths):ws.set_column(i,i,w)
    ws.set_tab_color(ORANGE if ws==overview else BLUE if ws in (terms,clients,funnel,weekly) else INK)
    ws.merge_range('A1:'+end+'1',f'FOLDLINE    /    IRELAND    /    2027                                      {names.index(ws.name)+1:02}   {ws.name.upper()}',mark)
    ws.merge_range('A2:'+end+'2',heading,title);ws.set_row(1,38)
    ws.merge_range('A3:'+end+'3',sub,subtitle);ws.set_row(2,34);ws.set_row(3,8)
    ws.freeze_panes(6,1)
def band(ws,r,s):ws.merge_range(f'A{r}:{ws.endcol}{r}',s,label)
def caption(ws,r,s,ht=25):
    ws.merge_range(f'A{r}:{ws.endcol}{r}',s,note);ws.set_row(r-1,ht)
def headers(ws,r,values,height=28):
    ws.write_row(r-1,0,values,head);ws.set_row(r-1,height)
def text(ws,r,name,k='std'):
    ws.write('A'+str(r),name,cell(k,indent=1))
def formula(ws,addr,expr,result,num=NUM,kind='std'):
    ws.write_formula(addr,'='+expr,cell(kind,num),result)
def validate(ws,area,minimum=0,maximum=1000000,t='integer'):
    ws.data_validation(area,{'validate':t,'criteria':'between','minimum':minimum,'maximum':maximum,'error_title':'Check the input','error_message':f'Use a value between {minimum} and {maximum}.'})
def inputval(ws,addr,value,num=NUM,minimum=0,maximum=1000000,t='integer'):
    ws.write(addr,value,cell('edit',num))
    validate(ws,addr,minimum,maximum,t)
def warn(ws,addr):
    ws.conditional_format(addr,{'type':'cell','criteria':'<','value':0,'format':danger})
def ratio(a,b):return a/b if b else 0
plans=['Core','Scale','Partner']
price=[4000,8000,14000];hours=[20,40,70];start_hours=[40,80,140]
starts=[[0,0,0],[1,0,0],[1,1,0],[2,1,0],[2,2,0],[2,1,1],[2,2,0],[2,1,1],[2,2,1],[2,2,1],[2,2,1],[1,2,0]]
exits=[[int(i==8),int(i==10),0] for i in range(12)]
months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
cols='BCDEFGHIJKLM'
rates=[.20,.80,2/3,.625,.40];weak=[.10,.75,.60,.50,1/3]
sales=[10000,18000,25000,32000]
target=3000000;weeks=40;productive=100;loaded=65;overhead=.05;fixed=4000;opening=0;quote=130

setup(terms,'Edit the commercial assumptions','Blue cells are inputs. Start with the price, delivery cap and commercial costs. Enter activation and exit timing on Clients, then test conversion assumptions on Funnel.',31,[28,16,16,17,17,16,17,19])
band(terms,5,'01    Monthly service contracts    /    12 months, excluding VAT and external licences')
headers(terms,6,['Service','Monthly fee','Monthly hours','Setup hours','Annual fee','Direct costs / mo','Gross margin','Setup quote floor'])
for i,n in enumerate(plans):
    r=i+7; text(terms,r,n)
    for col,val,num in [('B',price[i],EUR),('C',hours[i],NUM),('D',start_hours[i],NUM)]:inputval(terms,col+str(r),val,num,1)
    formula(terms,f'E{r}',f'B{r}*12',price[i]*12,EUR)
    c=hours[i]*loaded+price[i]*overhead
    formula(terms,f'F{r}',f'C{r}*$B$16+B{r}*$B$17',c,EUR)
    formula(terms,f'G{r}',f'IFERROR(1-F{r}/B{r},0)',1-c/price[i],PCT)
    formula(terms,f'H{r}',f'D{r}*$B$18',start_hours[i]*quote,EUR)
caption(terms,10,'Setup has its own quote. The quote floor is for scope planning only. No setup revenue is included in ARR or the monthly contribution calculation.')
band(terms,12,'02    Operating assumptions    /    replace planning estimates with signed terms and real costs')
inputs=[
('Exit ARR threshold',target,EUR,'Aim to exceed this annual run rate by 31 December 2027. The plan begins with zero clients.'),
('Selling weeks',weeks,NUM,'Effective prospecting weeks. Bookings and starts may fall in different periods.'),
('Useful hours per FTE',productive,NUM,'Productive service hours per person per month after leave, coordination and training.'),
('Loaded cost per hour',loaded,EUR,'Includes engineering, technical oversight and delivery quality checks.'),
('Other direct costs',overhead,PCT,'Internal service overhead as a percentage of monthly recurring fees.'),
('Setup price per hour',quote,EUR,'Separate minimum quoting rate for onboarding. Confirm scope and collect a deposit.'),
('Fixed admin per month',fixed,EUR,'Administrative, insurance and legal allowance. Validate actual quotes before hiring.')]
for i,(name,v,unit,desc) in enumerate(inputs):
    r=13+i;text(terms,r,name);inputval(terms,f'B{r}',v,unit,0 if r in [17,19] else 1,1 if r==17 else 52 if r==14 else 100000000,'decimal' if r==17 else 'integer')
    terms.merge_range(f'C{r}:H{r}',desc,note);terms.set_row(r-1,25)
band(terms,21,'03    Acquisition budget    /    monthly spend, including sales time, adviser fees, channels and tools')
headers(terms,22,['Selling period','Monthly','Quarterly','Share of year','','','',''],22)
for i,v in enumerate(sales):
    r=23+i;text(terms,r,'Q'+str(i+1));inputval(terms,'B'+str(r),v,EUR)
    formula(terms,'C'+str(r),f'B{r}*3',v*3,EUR)
    formula(terms,'D'+str(r),f'IFERROR(C{r}/$C$27,0)',v/sum(sales),PCT)
terms.merge_range('E23:H26','Budget gates\n\nValidate one paid pilot and the delivery cost before increasing spend. Review sales capacity and gross margin each quarter. Freeze expansion if the pipeline or delivery model falls short.',subtitle)
text(terms,27,'2027 budget','key')
formula(terms,'B27','AVERAGE(B23:B26)',sum(sales)/4,EUR,'key')
formula(terms,'C27','SUM(C23:C26)',sum(sales)*3,EUR,'key')
formula(terms,'D27','SUM(D23:D26)',1,PCT,'key')
caption(terms,29,'ARR = 12 × recurring monthly fees from active contracts. Exclude one-off work, unstarted contracts, pilots, taxes, licence pass-through and quoted opportunities.')
caption(terms,30,'Pricing and conversion rates are management assumptions. The examples below use full monthly billing from the month of activation and no fee in the month of exit.')

widths=[28]+[13.3]*12+[17]
setup(clients,'From signed starts to active subscriptions','Enter gross activations and effective exits by service in blue. A contract counts only when the paid service has started. The last column gives total flows or the December balance.',33,widths)
band(clients,5,'01    New paid service starts')
headers(clients,6,['Service']+months+['Year / exit'],21)
for r,s in [(11,'02    Effective exits, including early terminations'),(16,'03    Live accounts at month end'),(21,'04    Recurring monthly charges'),(28,'05    Delivery workload')]:band(clients,r,s)
for r,s in {7:'Core',8:'Scale',9:'Partner',10:'Gross starts',12:'Core',13:'Scale',14:'Partner',15:'Total exits',17:'Core',18:'Scale',19:'Partner',20:'Live accounts',22:'Core',23:'Scale',24:'Partner',25:'Monthly fees',26:'Annual run rate',27:'Exit ARR less hurdle',29:'Service hours',30:'Setup hours',31:'Capacity needed (FTE)'}.items():text(clients,r,s,'key' if r in [10,15,20,25,26,31] else 'std')
schedules=[];live=[0,0,0]
for m,c in enumerate(cols):
    live=[n+x-y for n,x,y in zip(live,starts[m],exits[m])]
    d={}
    for i in range(3):
        inputval(clients,c+str(7+i),starts[m][i],NUM,0,9999)
        inputval(clients,c+str(12+i),exits[m][i],NUM,0,9999)
        bal=17+i
        d[bal]=live[i]
        expr=(f'{cols[m-1]}{bal}+' if m else '')+f'{c}{7+i}-{c}{12+i}'
        formula(clients,c+str(bal),expr,d[bal])
        d[22+i]=live[i]*price[i]
        formula(clients,c+str(22+i),f'{c}{bal}*Assumptions!$B${7+i}',d[22+i],EUR)
    for r,a,b,v in [(10,7,9,sum(starts[m])),(15,12,14,sum(exits[m])),(20,17,19,sum(live)),(25,22,24,sum(d[i] for i in [22,23,24]))]:
        d[r]=v;formula(clients,c+str(r),f'SUM({c}{a}:{c}{b})',v,EUR if r==25 else NUM,'key')
    d[26]=d[25]*12;d[27]=d[26]-target
    d[29]=sum(x*y for x,y in zip(live,hours));d[30]=sum(x*y for x,y in zip(starts[m],start_hours))
    d[31]=(d[29]+d[30])/productive
    for r,e,u in [(26,f'{c}25*12',EUR),(27,f'{c}26-Assumptions!$B$13',EUR),(29,f'SUMPRODUCT({c}17:{c}19,Assumptions!$C$7:$C$9)',NUM),(30,f'SUMPRODUCT({c}7:{c}9,Assumptions!$D$7:$D$9)',NUM),(31,f'IFERROR(({c}29+{c}30)/Assumptions!$B$15,0)',DEC)]:
        formula(clients,c+str(r),e,d[r],u,'key' if r in [26,31] else 'std')
    schedules.append(d)
for r in range(7,32):
    if r in [11,16,21,28]:continue
    values=[x[r-7] for x in starts] if 7<=r<=9 else [x[r-12] for x in exits] if 12<=r<=14 else [x[r] for x in schedules]
    total=r<=15 or r in [29,30]
    formula(clients,'N'+str(r),f'SUM(B{r}:M{r})' if total else f'M{r}',sum(values) if total else values[-1],EUR if 22<=r<=27 else DEC if r==31 else NUM,'key')
warn(clients,'B17:M19')
formula(clients,'N32','IF(MIN(B17:M19)<0,"Fix exits","Balanced")','Balanced','General','accent')
clients.merge_range('A32:M32','If a live balance turns negative, fix that month’s exits before relying on any totals. FTE means full-time equivalent, including separately priced setup.',note)
assert [d[25] for d in schedules]==[0,4000,16000,32000,56000,86000,110000,140000,174000,212000,242000,262000]
setup(costs,'Can the delivery team sustain the plan?','This is a contribution model with full monthly charges. Services and setup are shown separately. The right-hand column aggregates annual flows and shows peak staffing demand.',33,widths)
band(costs,5,'01    Managed service economics    /    euro, excluding VAT')
headers(costs,6,['Recurring activity']+months+['Year / peak'],21)
for r,s in [(14,'02    Commercial and administrative allowances'),(20,'03    Separately quoted setup work    /    scope and collect separately'),(25,'04    Capacity    /    check readiness before promising a start date')]:band(costs,r,s)
econ_names={7:'Recurring fees',8:'Delivery at full cap',9:'Service overhead',10:'Gross contribution',11:'Gross margin',12:'Active subscriptions',13:'Acquisition per start',15:'Acquisition spend',16:'Admin allowance',17:'Service contribution',18:'Contribution margin',19:'Cumulative balance',21:'Setup hours',22:'Setup direct cost',23:'Quote at floor rate',24:'Setup spread',26:'Service hours',27:'FTE for service',28:'FTE for setup',29:'Combined FTE',30:'Whole seats required'}
strong=[7,10,11,17,19,24,29,30]
for r,s in econ_names.items():text(costs,r,s,'key' if r in strong else 'std')
ec=[]
for m,c in enumerate(cols):
    d=schedules[m];p=cols[m-1];q=23+m//3;v={}
    fee=d[25];wage=d[29]*loaded;direct=fee*overhead;gross=fee-wage-direct
    balance=gross-sales[m//3]-fixed
    cumulative=balance+(ec[-1][19] if ec else 0)
    def ec_item(r,expression,value):
        v[r]=value
        u=PCT if r in [11,18] else NUM if r in [12,21,26,30] else DEC if r in [27,28,29] else EUR
        formula(costs,c+str(r),expression,value,u,'key' if r in strong else 'std')
    ec_item(7,f'Clients!{c}25',fee)
    ec_item(8,f'{c}26*Assumptions!$B$16',wage)
    ec_item(9,f'{c}7*Assumptions!$B$17',direct)
    ec_item(10,f'{c}7-SUM({c}8:{c}9)',gross)
    ec_item(11,f'IFERROR({c}10/{c}7,"")',ratio(gross,fee) if fee else '')
    ec_item(12,f'Clients!{c}20',d[20])
    ec_item(13,f'IFERROR({c}15/Clients!{c}10,"")',ratio(sales[m//3],d[10]) if d[10] else '')
    ec_item(15,f'Assumptions!$B${q}',sales[m//3])
    ec_item(16,'Assumptions!$B$19',fixed)
    ec_item(17,f'{c}10-SUM({c}15:{c}16)',balance)
    ec_item(18,f'IFERROR({c}17/{c}7,"")',ratio(balance,fee) if fee else '')
    ec_item(19,f'SUM($B17:{c}17)',cumulative)
    ec_item(21,f'Clients!{c}30',d[30])
    ec_item(22,f'{c}21*Assumptions!$B$16',d[30]*loaded)
    ec_item(23,f'{c}21*Assumptions!$B$18',d[30]*quote)
    ec_item(24,f'{c}23-{c}22',d[30]*(quote-loaded))
    ec_item(26,f'Clients!{c}29',d[29])
    ec_item(27,f'IFERROR({c}26/Assumptions!$B$15,0)',ratio(d[29],productive))
    ec_item(28,f'IFERROR({c}21/Assumptions!$B$15,0)',ratio(d[30],productive))
    ec_item(29,f'SUM({c}27:{c}28)',d[31])
    ec_item(30,f'ROUNDUP(({c}26+{c}21)/Assumptions!$B$15,0)',math.ceil(d[31]))
    ec.append(v)
tot={}
for r in econ_names:
    special={11:('IFERROR(N10/N7,"")',ratio(tot.get(10,0),tot.get(7,0))),13:('IFERROR(N15/Clients!N10,"")',sum(sales)*3/40),18:('IFERROR(N17/N7,"")',ratio(tot.get(17,0),tot.get(7,0))),19:('M19',ec[-1][19])}
    if r in special:e,v=special[r]
    elif r==12 or r>=27:e,v=f'MAX(B{r}:M{r})',max(z[r] for z in ec)
    else:e,v=f'SUM(B{r}:M{r})',sum(z[r] for z in ec)
    tot[r]=v
    u=PCT if r in [11,18] else NUM if r in [12,21,26,30] else DEC if r in [27,28,29] else EUR
    formula(costs,'N'+str(r),e,v,u,'key')
warn(costs,'B17:N19');warn(costs,'B24:N24')
caption(costs,31,'Direct service labour assumes all included hours are used. FTE is workload divided by productive hours. The last row rounds up to whole seats. Peak service and peak setup can occur in different months.')
caption(costs,32,'Contribution excludes unused staff time, financing, additional founder pay, taxes, bad debt and the timing of collections. Cumulative balance assumes fees are collected immediately. Check real cash requirements separately.')
caption(costs,33,'Acquisition per start compares same-period spend and starts. Sales cycles cross months. Use annual spend per activation for planning and measure actual cohorts separately.')
assert tot[7]==1334000 and tot[11]==0.625

setup(funnel,'Work backwards from the sales target','Each volume counts a distinct business reaching a stage for the first time. Blue cells change the scenario. Each conversion step rounds to the nearest whole organisation. The monthly plan on Clients is an independent delivery schedule.',32,[28,15,14,14,15,14,14,45])
band(funnel,5,'01    Acquisition scenarios     /     columns B to D show the stretch case, E to G the downside')
headers(funnel,6,['Stage','Stretch rate','Organisations','Per week','Downside rate','Organisations','Per week','Counting rule'],29)
stretch=[1500,300,240,160,100,40]
down=[1200,120,90,54,27,9]
for i,(stage,definition) in enumerate(zip(['Researched','First booking','Call held','Qualified','Proposed','Gross starts'],['Unique firms reviewed for fit.','A time has been agreed.','A conversation actually took place.','Need, buyer, economics and timing verified.','Commercial proposal with decision date.','Paid service is live.'])):
    r=7+i;k='key' if i==5 else 'std';text(funnel,r,stage,k);funnel.write('H'+str(r),definition,note)
    for x,y,z,series,conv in [('B','C','D',stretch,rates),('E','F','G',down,weak)]:
        if i==0:inputval(funnel,y+'7',series[0])
        else:
            inputval(funnel,x+str(r),conv[i-1],PCT,0,1,'decimal')
            formula(funnel,y+str(r),f'ROUND({y}{r-1}*{x}{r},0)',series[i],NUM,k)
        formula(funnel,z+str(r),f'IFERROR({y}{r}/Assumptions!$B$14,0)',series[i]/weeks,DEC,k)
text(funnel,13,'Effective exits')
formula(funnel,'C13','Clients!N15',2)
inputval(funnel,'F13',1)
funnel.write('H13','Stretch exits come from Clients.',note)
text(funnel,14,'Active at year end','key')
for col,n in [('C',38),('F',8)]:formula(funnel,col+'14',f'{col}12-{col}13',n,NUM,'key');warn(funnel,col+'14')
funnel.write('H14','Negative active counts invalidate the model.',note)
band(funnel,16,'02    Revenue sensitivity    /    use the weight of each service in the exit mix')
headers(funnel,17,['Service','Monthly fee','Stretch mix','Stretch share','','Downside mix','Downside share','How to read these numbers'],28)
for i,n in enumerate(plans):
    r=i+18;text(funnel,r,n)
    formula(funnel,'B'+str(r),'Assumptions!B'+str(i+7),price[i],EUR)
    formula(funnel,'C'+str(r),'Clients!N'+str(i+17),[18,15,5][i])
    inputval(funnel,'F'+str(r),[5,2,1][i])
    for mix,share,num,den in [('C','D',[18,15,5][i],38),('F','G',[5,2,1][i],8)]:
        formula(funnel,share+str(r),f'IFERROR({mix}{r}/SUM({mix}$18:{mix}$20),0)',num/den,PCT)
funnel.merge_range('H18:H20','Stretch mix follows December live clients. Edit downside weights. Projected active counts are multiplied by weighted average fees, so scenarios can reflect fractional service shares.',subtitle)
for r,s in [(21,'Monthly fee per client'),(22,'Exit monthly fees'),(23,'Annual run rate'),(24,'Above / below threshold'),(25,'Minimum live clients'),(26,'Starts less delivery plan'),(27,'Bookings needed'),(28,'Firms to research')]:text(funnel,r,s,'key' if r in [22,23,24] else 'std')
for base,col,share,n,v,avg,conv,off in [('B','C','D',38,262000,262000/38,rates,2),('E','F','G',8,50000,50000/8,weak,1)]:
    formula(funnel,col+'21',f'SUMPRODUCT($B$18:$B$20,{share}18:{share}20)',avg,EUR)
    formula(funnel,col+'22',f'ROUND({col}14*{col}21,2)',v,EUR,'key')
    formula(funnel,col+'23',f'{col}22*12',v*12,EUR,'key')
    formula(funnel,col+'24',f'{col}23-Assumptions!B13',v*12-target,EUR,'key')
    need=math.floor(target/(avg*12))+1
    formula(funnel,col+'25',f'IFERROR(INT(Assumptions!B13/({col}21*12))+1,"Review mix")',need)
    formula(funnel,col+'26',f'{col}12-Clients!N10',n+off-40)
    expr=col+'25+'+col+'13'
    demand=need+off
    for step in (12,11,10,9,8):
        expr=f'ROUNDUP(({expr})/{base}{step},0)'
        demand=math.ceil(demand/conv[step-8]-1e-8)
        if step in [9,8]:
            formula(funnel,col+str(36-step),f'IFERROR({expr},"Check rates")',demand)
    warn(funnel,col+'24');warn(funnel,col+'26')
for r,msg in [(21,'Uses each scenario’s service weights.'),(22,'Full months, excluding setup and VAT.'),(23,'Exit monthly fees × 12.'),(24,'Values in red fall short.'),(25,'Whole clients needed to exceed the target.'),(26,'Negative indicates too few starts.'),(27,'Reverse calculation allows for exits.'),(28,'Each reverse step rounds up.')]:funnel.write('H'+str(r),msg,note)
caption(funnel,30,'The downside assumes one Core exit and a final mix of five Core, two Scale and one Partner contract. A lighter funnel changes projected revenue here. To change the service forecast, also edit Clients.')
caption(funnel,31,'The reverse calculation estimates the activity to clear the threshold at the modelled average fee. The stretch plan builds in additional cover. Validate each conversion rate against real cohorts.')
caption(funnel,32,'Do not equate firms listed in public data with contactable prospects. Outreach requires an appropriate documented basis. Never count duplicates, internal tests or appointment changes as additional first bookings.')
setup(weekly,'Friday review of new stage entries','Enter one row per effective selling week. Add each organisation once per stage. Include only new milestones in the week and use zeros for no activity. Record starts in the week of service activation. Exclude reschedules, duplicates and staff tests.',62,[10,18,16,16,16,16,16,15,16,17])
weekly.freeze_panes(8,2);weekly.set_zoom(80);weekly.fit_to_pages(1,2);weekly.repeat_rows(0,7);weekly.set_h_pagebreaks([34])
band(weekly,5,'01    First-time milestones     /     52 rows available, including weeks after active prospecting')
names_w=['Researched','Booked','Held','Qualified','Proposals','Live starts']
headers(weekly,6,['Week','Week ending']+names_w+['Exits¹','Current MRR²'])
weekly.merge_range('A7:B7','Plan per selling week',cell('key',indent=1))
weekly.merge_range('A8:B8','Actual to date',cell('accent',indent=1))
for i,c in enumerate('CDEFGH'):
    formula(weekly,c+'7',f'Funnel!D{i+7}',stretch[i]/weeks,DEC,'key')
    formula(weekly,c+'8',f'SUM({c}9:{c}60)',0,NUM,'accent')
formula(weekly,'I7','IFERROR(Clients!N15/Assumptions!B14,0)',2/weeks,'0.00','key')
formula(weekly,'I8','SUM(I9:I60)',0,NUM,'accent')
formula(weekly,'J7','Clients!N25',262000,EUR,'key')
formula(weekly,'J8','IFERROR(LOOKUP(2,1/(ISNUMBER(J9:J60)),J9:J60),"")','',EUR,'accent')
for r in range(9,61):
    weekly.set_row(r-1,18)
    weekly.write('A'+str(r),r-8,cell('key',align='center'))
    for c in 'BCDEFGHIJ':weekly.write_blank(c+str(r),None,cell('edit','dd mmm yyyy' if c=='B' else EUR if c=='J' else NUM))
validate(weekly,'B9:B60',datetime(2027,1,1),datetime(2027,12,31),'date')
validate(weekly,'C9:I60');validate(weekly,'J9:J60',0,100000000,'decimal')
weekly.conditional_format('B9:B60',{'type':'duplicate','format':danger})
caption(weekly,61,'¹ Enter service exits as positive counts. The first six columns show gross first entries for each stage. Do not mix activity from different weeks to infer conversion rates.')
caption(weekly,62,'² Enter total recurring monthly fees from active clients at week end. The plan in J7 is the year-end target. The latest MRR entry appears in J8. These observations do not overwrite planning assumptions.')

route=book.add_worksheet('Channels');names.append('Channels')
setup(route,'Can the channels supply enough first bookings?','This is a test of channel capacity. Enter non-overlapping account counts and estimated booking rates. A firm is attributed to the first channel only. Count each firm once, including firms with no permission for direct outreach.',32,[30,15,15,16,16,16,17,18])
band(route,5,'01    Acquisition mix    /    compare planned supply against the stretch funnel')
headers(route,6,['Acquisition channel','Partners or campaigns','Firms per unit','Unique firms','Booking rate','Bookings','Share of calls','Weekly calls'])
for idx,(name,n,k,p) in enumerate([('Adviser introductions',15,20,.50),('Events or inbound',20,15,.3),('Founder research',1,900,60/900)]):
    r=7+idx;text(route,r,name);inputval(route,f'B{r}',n);inputval(route,f'C{r}',k)
    formula(route,f'D{r}',f'B{r}*C{r}',n*k)
    inputval(route,f'E{r}',p,PCT,0,1,'decimal')
    formula(route,f'F{r}',f'ROUND(D{r}*E{r},0)',round(n*k*p))
    formula(route,f'G{r}',f'IFERROR(F{r}/F$10,0)',n*k*p/300,PCT)
    formula(route,f'H{r}',f'F{r}/Assumptions!B14',n*k*p/weeks,DEC)
text(route,10,'Total from channels','key')
for c,v,num in [('D',1500,NUM),('F',300,NUM),('G',1,PCT),('H',7.5,DEC)]:
    formula(route,c+'10',f'SUM({c}7:{c}9)',v,num,'key')
formula(route,'E10','IFERROR(F10/D10,0)',.20,PCT,'key')
text(route,11,'Above / below funnel')
formula(route,'D11','D10-Funnel!C7',0);formula(route,'F11','F10-Funnel!C8',0);warn(route,'D11:F11')
caption(route,12,'Losing a referral source reduces first calls quickly. Replace unproven assumptions with observed partner introductions. The Funnel sheet is independent so mismatches remain visible.')
band(route,14,'02    Buyer value check    /    work through one customer case with supporting evidence')
for r,(l,v,n,explain) in enumerate([
('Jobs per month',0,NUM,'Use the number of cases that can actually benefit.'),
('Minutes freed per job',0,DEC,'Allow for checking drafts, corrections and exceptions.'),
('Value of one hour',0,EUR,'Use the buyer’s own staff cost or defensible alternative value.'),
('Recoverable share',0,PCT,'The fraction of hours that can realistically be redeployed or avoided.'),
('Other benefit per year',0,EUR,'Use documented annual costs avoided. Do not count the same benefit twice.'),
('Year-one extras',0,EUR,'Additional buyer time, licences and integration expenses beyond the setup floor.')],15):
    text(route,r,l);inputval(route,f'B{r}',v,n,0,1 if r==18 else 100000000,'decimal' if r!=15 else 'integer')
    route.merge_range(f'C{r}:H{r}',explain,note)
text(route,21,'Supported annual benefit','key')
formula(route,'B21','B15*12*B16/60*B17*B18+B19',0,EUR,'key')
route.merge_range('C21:H21','No buyer information has been assumed. Enter anonymous figures in the blue cells.',subtitle)
headers(route,23,['Package','Service fee / year','Setup floor','Other extras','Year-one cost','Minimum benefit','Benefit less minimum','Decision'],30)
for i,n in enumerate(plans):
    r=24+i;annual=price[i]*12;setup_fee=start_hours[i]*quote
    text(route,r,n)
    for c,e,v in [('B',f'Assumptions!E{i+7}',annual),('C',f'Assumptions!H{i+7}',setup_fee),('D','$B$20',0),('E',f'SUM(B{r}:D{r})',annual+setup_fee),('F',f'E{r}+B{r}',annual*2+setup_fee),('G',f'$B$21-F{r}',-annual*2-setup_fee)]:
        formula(route,c+str(r),e,v,EUR)
    formula(route,f'H{r}',f'IF(B21=0,"Add evidence",IF(G{r}>=0,"Review fit","Do not pitch"))','Add evidence','General','key')
warn(route,'G24:G26')
caption(route,28,'Proposed threshold = twice the annual subscription + expected setup + other year-one expenses. Test the smallest suitable package. A positive estimate still requires a budget owner, approval route, security review and delivery capacity.',33)
caption(route,29,'This worksheet models timing and potential benefit only. A financial return depends on whether the buyer can use the time saved. The setup floor is an estimate, so add any higher quoted amount to year-one extras.')
caption(route,30,'Do not store client names, individual contact details, confidential records or credentials in this file. Keep permissions and account history in the controlled sales workspace.')


cash=book.add_worksheet('Cash');names.append('Cash')
setup(cash,'Thirteen weeks of cash cover','Enter real receipts and payments in the week cash changes hands, including VAT where applicable. Use positive amounts for outgoings. No invoices, cash balance or payment schedule have been supplied. All entries are separate from the stretch plan.',34,[20,15,16,15,16,14,14,15,16,17])
cash.freeze_panes(8,1)
band(cash,5,'01    Rolling cash forecast    /    update every Friday and keep each prior version')
text(cash,6,'Opening cash')
cash.write_blank('B6',None,cell('edit',EUR))
validate(cash,'B6',-100000000,100000000,'decimal')
cash.write('C6','First week ends',cell('std',bold=True))
cash.write_blank('D6',None,cell('edit','dd mmm yyyy'))
validate(cash,'D6',datetime(2026,1,1),datetime(2035,12,31),'date')
cash.merge_range('E6:J6','Enter available funds in B6 and a date in D6 to begin the rolling schedule.',note)
cash.set_row(6,7)
headers(cash,8,['Week ending','Setup receipts','Service receipts','Other receipts','Delivery and support','Sales and admin','Tax and VAT','Other costs','Net movement','Closing cash'],32)
for r in range(9,22):
    formula(cash,f'A{r}',f'IF(ISNUMBER($D$6),$D$6+7*{r-9},"")','','dd mmm yyyy')
    for col in 'BCDEFGH':cash.write_blank(col+str(r),None,cell('edit',EUR))
    formula(cash,f'I{r}',f'IF(COUNT(B{r}:H{r})=0,"",SUM(B{r}:D{r})-SUM(E{r}:H{r}))','',EUR)
    formula(cash,f'J{r}',f'IF(AND(ISNUMBER($B$6),ISNUMBER($D$6)),SUM($I$9:I{r})+$B$6,"")','',EUR,'key')
validate(cash,'B9:H21',0,100000000,'decimal')
text(cash,22,'Total / closing','key')
for col in 'BCDEFGHI':
    formula(cash,col+'22',f'SUM({col}9:{col}21)',0,EUR,'key')
formula(cash,'J22','IF(ISNUMBER(J21),J21,"")','',EUR,'key')
warn(cash,'J9:J22')
cash.merge_range('A23:B23','Lowest closing balance',cell('key',bold=True,indent=1))
formula(cash,'C23','IF(COUNT(J9:J21)=13,MIN(J9:J21),"")','',EUR,'accent')
cash.merge_range('D23:E23','Extra cover to stay at zero',cell('key',bold=True,indent=1))
formula(cash,'F23','IF(ISNUMBER(C23),MAX(0,-C23),"")','',EUR,'accent')
cash.merge_range('G23:J23','Before contingency and reserve requirements.',note)
caption(cash,24,'Blank payments are treated as zero. Check all commitments, salaries, deposits, client payment dates and VAT with finance. Roll the opening balance and first date forward one week, shift the blue amounts up one row and add a new week.',33)
band(cash,26,'02    One month without receipts    /    selected exposure under the service plan, excluding taxes and reserves')
headers(cash,27,['Month','Labour','Overhead','Setup labour','Sales','Admin','Total','Accounts','Hours','FTE required'])
for i,m in enumerate([2,5,8,10,11]):
    c=cols[m];r=i+28;v=ec[m];text(cash,r,months[m]+' 2027')
    for dest,source in zip('BCDEF',[8,9,22,15,16]):
        formula(cash,dest+str(r),f'Economics!{c}{source}',v[source],EUR)
    total=sum(v[k] for k in [8,9,22,15,16])
    formula(cash,'G'+str(r),f'SUM(B{r}:F{r})',total,EUR,'key')
    formula(cash,'H'+str(r),f'Clients!{c}20',v[12])
    formula(cash,'I'+str(r),f'Clients!{c}29+Clients!{c}30',v[21]+v[26])
    formula(cash,'J'+str(r),f'Economics!{c}29',v[29],DEC)
caption(cash,33,'Assume all planned hourly work is paid in the selected month, including setup, and no customer pays in time. This stress amount is separate from the 13-week forecast above. The real risk may be higher if the firm has payroll commitments or overdue supplier bills.',33)

setup(overview,'The route past €3 million in annual recurring revenue','An Irish market stretch case for 31 December 2027, starting with no active contracts. These are assumptions for a commercial test. No signed pipeline, paying clients or cash collection is assumed as evidence.',33,[18.5]*8)
overview.freeze_panes(0,0)
for i,tab in enumerate(names[1:]):
    overview.write_url(4,i,'internal:'+tab+'!A1',link,tab)
overview.write('H5','Blue = editable',subtitle)
def metric(r,start,end,name,expr,value,unit):
    overview.merge_range(f'{start}{r}:{end}{r}',name,fmt(bg_color=PAPER,font_color=ASH,bold=True,indent=1))
    vfmt=fmt(bg_color=PAPER,font_size=19,font_color=INK,bold=True,num_format=unit,align='left',indent=1)
    overview.merge_range(f'{start}{r+1}:{end}{r+1}','',vfmt)
    overview.write_formula(f'{start}{r+1}','='+expr,vfmt,value)
    overview.set_row(r,32)
overview.set_row(5,9)
for a,b,l,e,v,n in [('A','B','Exit ARR','Clients!N26',3144000,EUR),('C','D','Exit monthly fees','Clients!N25',262000,EUR),('E','F','2027 service billings','Economics!N7',1334000,EUR),('G','H','Live accounts','Clients!N20',38,NUM)]:
    metric(7,a,b,l,e,v,n)
overview.set_row(8,8)
band(overview,10,'01    Year-end hurdle    /    active monthly subscription fees × 12')
# The annual hurdle is pinned to each month so the line in the chart responds to edits.
for i,c in enumerate(cols):
    formula(clients,c+'34','Assumptions!$B$13',target,EUR)
clients.write('A34','ARR threshold',cell('key'))
clients.set_row(33,None,None,{'hidden':True})
chart=book.add_chart({'type':'line'})
for r,name,color,dash in [(26,'Annual run rate',ORANGE,'solid'),(34,'Threshold',ASH,'dash')]:
    chart.add_series({'name':name,'categories':'=Clients!$B$6:$M$6','values':f'=Clients!$B${r}:$M${r}','line':{'color':color,'width':2.8 if r==26 else 1.4,'dash_type':dash}})
chart.show_hidden_data()
chart.set_y_axis({'min':0,'num_format':'"€"0.0,,"m"','num_font':{'size':9,'color':ASH},'major_gridlines':{'visible':True,'line':{'color':'#E3E4DF'}}})
chart.set_x_axis({'num_font':{'size':9,'color':ASH},'line':{'color':'#E3E4DF'}})
chart.set_legend({'position':'bottom','font':{'size':9}})
chart.set_chartarea({'border':{'none':True}})
chart.set_size({'width':638,'height':257})
overview.insert_chart('A11',chart)
for r,l,e,v in [(11,'Above / below hurdle','Clients!N27',144000),(14,'One less Partner','Clients!N26-IF(Clients!N19>0,Assumptions!E9,0)',2976000),(17,'Downside ARR','Funnel!F23',600000)]:
    metric(r,'F','H',l,e,v,EUR)
overview.set_row(19,8)
band(overview,21,'02    Operating checks    /    recurring activity only')
headers(overview,22,['Gross starts','Exits','Gross margin','Sales budget','Cost per start','Contribution','Peak FTE','Discounted ARR¹'],26)
for c,e,v,n in zip('ABCDEFGH',['Clients!N10','Clients!N15','Economics!N11','Economics!N15','Economics!N13','Economics!N17','Economics!N29','Clients!N26*95%'],[40,2,.625,255000,6375,530750,15.9,2986800],[NUM,NUM,PCT,EUR,EUR,EUR,DEC,EUR]):
    formula(overview,c+'23',e,v,n,'key')
caption(overview,24,'¹ A 5% discount on all exit subscription fees. Contribution excludes setup fees and related delivery, unused staff time, financing and taxes. Peak FTE includes the workload for setup.')
band(overview,25,'03    Check whether the plan holds together')
for r,l,e,v,unit,desc in [
 (26,'Bookings above / below need','Channels!F11',0,NUM,'Check the channel mix against the first-booking assumption.'),
 (27,'Starts above / below schedule','Funnel!C26',0,NUM,'Negative values mean fewer starts than the delivery plan assumes.'),
 (28,'Client balances','Clients!N32','Balanced','General','Correct negative balances on Clients before using any totals.'),
 (29,'Latest measured ARR','IF(ISNUMBER(Weekly!J8),Weekly!J8*12,"No entries")','No entries',EUR,'Updates from Weekly. The stretch plan stays separate.')]:
    overview.merge_range(f'A{r}:B{r}',l,cell('std',indent=1,bold=True))
    formula(overview,'C'+str(r),e,v,unit,'accent')
    overview.merge_range(f'D{r}:H{r}',desc,note)
warn(overview,'C26:C27')
caption(overview,31,'Start in Assumptions. Adjust prices and costs, then change start dates and exits on Clients. Compare the independent acquisition model on Funnel. Use Channels to check referral capacity and buyer value. Record sales on Weekly and projected receipts and payments on Cash.',32)
caption(overview,32,'Model date 18 December 2026    /    Euro, excluding VAT    /    See SALES-STRATEGY.md for the market evidence, operating assumptions and delivery limits.')
book.close()

# Check formula counts, cached values, chart series and base-case outputs.
formulas=load_workbook(file,data_only=False)
values=load_workbook(file,data_only=True)
assert len(formulas['Overview']._charts)==1
assert len(formulas['Overview']._charts[0].series)==2
assert len(formulas.sheetnames)==8
count=0
for ws in formulas:
    for row in ws:
        for c in row:
            if c.data_type=='f':
                count+=1
                assert '#REF!' not in c.value and values[ws.title][c.coordinate].data_type!='e'
assert count>550
for sheet,points in {
    'Cash':{'G31':151450},
    'Overview':{'A8':3144000,'C8':262000,'E8':1334000,'G8':38,'F12':144000,'F15':2976000,'F18':600000,'H23':2986800},
    'Funnel':{'C7':1500,'C12':40,'C13':2,'C14':38,'F12':9,'F14':8,'F22':50000,'F23':600000,'C26':0},
    'Clients':{'N10':40,'N15':2,'N17':18,'N18':15,'N19':5,'N20':38,'N26':3144000},
    'Economics':{'N7':1334000,'N11':.625,'N15':255000,'N17':530750,'N29':15.9,'N30':16},
    'Channels':{'D10':1500,'F10':300,'D11':0,'F11':0}
}.items():
    for ref,expected in points.items():assert values[sheet][ref].value==expected,(sheet,ref,values[sheet][ref].value)
print('Verified',len(formulas.sheetnames),'worksheets and',count,'formulas with cached base-case results.')
