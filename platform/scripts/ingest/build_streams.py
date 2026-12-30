"""Builds data/streams.json (medical, and arts and science) from the official files.
usage: python -X utf8 build_streams.py <raw_dir> <data_dir>    raw_dir holds bands.json, dce_list.json, dce/*.html and nirf_*.html (see README)"""
import json,re,sys,os,html,collections
from content_streams import *
raw,out=sys.argv[1:3]
DISTRICTS="Ariyalur Chengalpattu Chennai Coimbatore Cuddalore Dharmapuri Dindigul Erode Kallakurichi Kancheepuram Kanniyakumari Karur Krishnagiri Madurai Mayiladuthurai Nagapattinam Namakkal Perambalur Pudukkottai Ramanathapuram Ranipet Salem Sivagangai Tenkasi Thanjavur Theni Thiruvallur Thiruvannamalai Thiruvarur Thoothukudi Tiruchirappalli Tirunelveli Tirupathur Tiruppur Vellore Viluppuram Virudhunagar".split()+["The Nilgiris"]
ALIAS={"thiruchirappalli":"Tiruchirappalli","trichy":"Tiruchirappalli","tiruchirapalli":"Tiruchirappalli","tiruchirapallli":"Tiruchirappalli","tiruchy":"Tiruchirappalli","kanyakumari":"Kanniyakumari","kanyakumarai":"Kanniyakumari","kaniyakumari":"Kanniyakumari","nagercoil":"Kanniyakumari","marthandam":"Kanniyakumari","tiruvannamalai":"Thiruvannamalai","thiruvanamalai":"Thiruvannamalai","tiruvallur":"Thiruvallur","villupuram":"Viluppuram","mayiladurai":"Mayiladuthurai","kancheepurm":"Kancheepuram","kanchipuram":"Kancheepuram","kanceepuram":"Kancheepuram","thenkasi":"Tenkasi","thiruppathur":"Tirupathur","tirupattur":"Tirupathur","tirupathur":"Tirupathur","thirupathur":"Tirupathur","nilgiris":"The Nilgiris","ooty":"The Nilgiris","udhagamandalam":"The Nilgiris","ootacamund":"The Nilgiris","tuticorin":"Thoothukudi","thoothukkudi":"Thoothukudi","nagappattinam":"Nagapattinam","nagapatinam":"Nagapattinam","pudukottai":"Pudukkottai","pudhukottai":"Pudukkottai","nammakkal":"Namakkal","namakal":"Namakkal","komarapalayam":"Namakkal","kumarapalayam":"Namakkal","komarapalyam":"Namakkal","tiruchengode":"Namakkal","rasipuram":"Namakkal","sivaganga":"Sivagangai","karaikudi":"Sivagangai","kumbakonam":"Thanjavur","tanjore":"Thanjavur","perundurai":"Erode","tirupur":"Tiruppur","thiruppur":"Tiruppur","tiruvarur":"Thiruvarur","chengalpet":"Chengalpattu","chengalpat":"Chengalpattu","kattankulathur":"Chengalpattu","chidambaram":"Cuddalore","annamalainagar":"Cuddalore","melmaruvathur":"Chengalpattu","madhuranthagam":"Chengalpattu","maduranthagam":"Chengalpattu","hosur":"Krishnagiri","virudhunagar":"Virudhunagar","srivilliputhur":"Virudhunagar","sivakasi":"Virudhunagar","viruthunagar":"Virudhunagar","ramanathpuram":"Ramanathapuram","ramnad":"Ramanathapuram","palayamkottai":"Tirunelveli","tirunelvelli":"Tirunelveli","pollachi":"Coimbatore","ranipettai":"Ranipet","walajapet":"Ranipet","kallakuruchi":"Kallakurichi","dharmpuri":"Dharmapuri","perumbalur":"Perambalur","pondicherry":None,"velore":"Vellore","perambalaur":"Perambalur","sivangangai":"Sivagangai","tiruchirappali":"Tiruchirappalli","tiruchirapali":"Tiruchirappalli","dharapuram":"Tiruppur","peramballur":"Perambalur","dindugul":"Dindigul","palani":"Dindigul","vilupuram":"Viluppuram","villupuam":"Viluppuram","gingee":"Viluppuram","tiruttani":"Thiruvallur","cuddlaore":"Cuddalore","krishnagirir":"Krishnagiri","pappireddipatti":"Dharmapuri","coimbatote":"Coimbatore","tiruchendur":"Thoothukudi"}
for d in DISTRICTS: ALIAS[d.lower()]=d
ALIAS["the nilgiris"]="The Nilgiris"
def district(t):
    """The place followed by 'District' wins; otherwise the last known place named in the address."""
    low=re.sub(r"[^a-z ]+"," ",re.sub(r"(road|salai|main|bye ?pass|high ?way)"," # ",t.lower())); low=re.sub(r" +"," ",low)
    raws=re.sub(r"[^a-z]+"," ",t.lower())
    m=[x for x in re.findall(r"([a-z]+) (?:dist\w*|dt)\b",raws) if x in ALIAS]
    if m: return ALIAS[m[-1]]
    toks=re.sub(r"[^a-z]+"," ",re.sub(r"[A-Za-z]+( to |\s*[-–]\s*| )?[A-Za-z]* (main )?(road|salai|rd|high ?way|bye ?pass)\b"," ",t,flags=re.I).lower()).split()
    hits=[x for x in toks if x in ALIAS]
    return ALIAS[hits[-1]] if hits else None
SMALL={"of","and","for","the","in","at","with"}
def case(s):
    s=re.sub(r"\s+"," ",s).strip(" ,.;-–")
    w=[]
    for i,x in enumerate(s.split(" ")):
        b=re.sub(r"[^A-Za-z]","",x)
        if i and b.lower() in SMALL: x=x.lower()
        elif b.isupper() and (len(b)>4 or b in ("ARTS","JAIN","AND","FOR")): x=x.title().replace("'S","'s").replace("’S","’s")
        elif b.islower() and b: x=x[:1].upper()+x[1:] if x[:1].isalpha() else x
        w.append(x)
    return " ".join(w)
slugs=set(x["slug"] for x in json.load(open(os.path.join(out,"colleges.json"),encoding="utf8")))
def slug(n,d):
    b=re.sub(r"[^a-z0-9]+","-",(n+(" "+d if d and d.lower() not in n.lower() else "")).lower()).strip("-")[:70].strip("-"); s=b; i=2
    while s in slugs: s=f"{b}-{i}"; i+=1
    slugs.add(s); return s
courses=[]
for s,n,a,f,desc,h,y,note,el,src,k in MEDICAL: courses.append(dict(slug=s,name=n,award=a,field=f,stream="medical",description=desc,helpfulSubjects=h.split(","),durationYears=y,durationSource=src if y or (note and "half" in note) else None,note=note,eligibility=el,eligibilitySource=src,officialName=None))
for s,n,a,f,desc,h,el,_ in ARTS: courses.append(dict(slug=s,name=n,award=a,field=f,stream="arts",description=desc,helpfulSubjects=h.split(","),durationYears=3,durationSource="ugc-ccfup",note="Three years (six semesters). Universities may also offer a four-year honours degree.",eligibility=el,eligibilitySource="dce-guidelines",officialName=None))
SL={c["slug"] for c in courses}
# ---------- medical colleges
B=json.load(open(os.path.join(raw,"bands.json"),encoding="utf8"))
NAMEX=dict(mbbs=(150,470),bds=(170,410),bscn=(122,292),bpharm=(152,338),bpt=(112,335),bot=(144,366),bsms=(182,590),bams=(222,610),bhms=(176,588),bnys=(190,610),bums=(192,525),pharmd=(154,300),ahs=(168,312))
CODEX=dict(mbbs=(112,135),bds=(138,168),bscn=(94,121),bpharm=(116,150),bpt=(90,112),bot=(110,143),bsms=(136,180),bams=(160,200),bhms=(126,160),bnys=(140,200),bums=(132,180),pharmd=(118,152),ahs=(138,166))
INTX=dict(mbbs=(470,545),bds=(410,470),bscn=(292,392),bpharm=(480,560),bpt=(345,400),bot=(370,412),bsms=(600,700),bams=(615,715),bhms=(588,720),bnys=(615,710),bums=(530,720),pharmd=(300,360),ahs=(518,590))
YEAR=dict(bds="2025-26",pharmd="2025-26",ahs="2025-26")
ONE={k:s for s,*r,k in MEDICAL if k!="ahs"}
def lines(w,gap=5):
    L=[]
    for x,y,t in sorted(w,key=lambda q:(q[1],q[0])):
        if L and abs(L[-1][0]-y)<=gap: L[-1][1].append((x,t))
        else: L.append([y,[(x,t)]])
    return [(y," ".join(t for _,t in sorted(v))) for y,v in L]
def mbbs(bands):
    """In this list the ruled rows split a college over several bands, so read it as text: every address ends with a PIN code."""
    skip=re.compile(r"TAMIL NADU|M\.B\.B\.S|COLLEGES|Name of the|Sl\.No|Institution|Sanctioned|Affiliated"); recs=[]; cur=[]; codes=[]; ints=[]
    for pn,a,z,w in bands:
        t=" ".join(q[2] for q in w)
        if skip.search(t) and not re.search(r"\d{3} ?\d{3}\.",t): continue
        rows={}
        for x,y,tt in w: rows.setdefault(next((q for q in rows if abs(q-y)<=4),y),[]).append((x,tt))
        for y in sorted(rows):
            row=sorted(rows[y])
            codes+=[tt for x,tt in row if 112<=x<135 and re.fullmatch(r"\d{2,4}",tt)]; ints+=[int(tt.strip("*")) for x,tt in row if 480<=x<530 and re.fullmatch(r"\d{2,3}\*?",tt)]
            n=" ".join(tt for x,tt in row if 150<=x<470)
            if not n or re.match(r"Tel|Mobile|\d{4,5}-|\d+$",n): continue
            tail=re.fullmatch(r"(Thiruvallur - Taluk and District|\w+ District\.?)",n)
            if tail and not cur: recs[-1]+=", "+n; continue
            cur.append(n)
            if re.search(r"\d{3} ?\d{3}\b",n): recs.append(" ".join(cur)); cur=[]
    assert len(recs)==len(codes)==len(ints),(len(recs),len(codes),len(ints))
    first=next(i for i,x in enumerate(recs) if x.startswith("Annapoorana"))
    return [dict(code=c.zfill(3),text=x,gov=i<first,prog={"mbbs":n},src=["mbbs"]) for i,(c,x,n) in enumerate(zip(codes,recs,ints))]
inst=collections.OrderedDict(); odd=[]
for x in mbbs(B.pop("mbbs")): inst[x["code"]]=x
for k,bands in B.items():
    gov=True; cur=None; pending=""; fresh=False
    for pn,a,z,w in bands:
        text=" ".join(t for _,_,t in w)
        if re.search(r"SELF\W*FINANC",text) and len(w)<9: gov=False; cur=None; continue
        if re.search(r"GOVERNMENT\W+(MEDICAL )?COLL",text) and len(w)<9: gov=True; cur=None; continue
        if re.search(r"Name of the|Sanctioned Intake|NOTE:|M\.G\.R\. ?(Medical|MEDICAL) (University|UNIVERSI)|for the Academic Year",text): 
            if not any(CODEX[k][0]<=x<CODEX[k][1] and re.fullmatch(r"\d{2,4}",t) for x,_,t in w): continue
        codes=[t for x,_,t in sorted(w,key=lambda q:q[1]) if CODEX[k][0]<=x<CODEX[k][1] and re.fullmatch(r"\d{1,4}",t)]
        nm=" ".join(t for _,t in lines([q for q in w if NAMEX[k][0]<=q[0]<NAMEX[k][1]]))
        if len(codes)>1: odd.append((k,codes,nm[:80]))
        if codes:
            code=codes[0].zfill(3); cur=inst.setdefault(code,dict(code=code,text="",gov=None,prog={},src=[]))
            fresh=not cur["text"]
            if fresh: cur["text"]=(pending+" "+nm).strip(); cur["gov"]=gov; cur["page"]=(k,pn)
            else: fresh=False
            pending=""
            if k not in cur["src"]: cur["src"].append(k)
        elif cur is None or not (nm or k=="ahs"): continue
        elif fresh and re.search(r"\d{3} ?\d{3}\b",cur["text"]) and re.search(r"(?i)colleg|institut",nm) and k=="bnys": pending=nm; continue
        elif fresh and cur.get("page",(0,0))[0]==k: cur["text"]+=" "+nm
        if cur is None: continue
        if k=="ahs":
            C=lines([q for q in w if 312<=q[0]<515],4); I=[(y,t) for x,y,t in w if INTX[k][0]<=x<INTX[k][1] and re.fullmatch(r"\d{1,3}",t)]
            for y,t in C:
                if re.match(r"(?i)(m\.?\s?sc|m\.?phil|p\.?g|master|m\.optom|mastor|certificate|m\.)",t): continue
                s=next((v for p,v in AHS_MAP if re.search(p,t.lower())),None)
                if not s: continue
                near=[int(v) for yy,v in I if abs(yy-y)<=7]
                cur["prog"].setdefault(s,near[0] if near else None)
        else:
            n=[int(t.strip("*")) for x,y,t in sorted(w,key=lambda q:q[1]) if INTX[k][0]<=x<INTX[k][1] and re.fullmatch(r"\d{2,3}\*?",t)]
            inc=re.search(r"\( ?Increase of seats from (\d+) ?to (\d+)",text)
            if ONE[k] not in cur["prog"] or (cur["prog"][ONE[k]] is None and n): cur["prog"][ONE[k]]=n[0] if n else None
def tidy(t):
    t=re.sub(r"(Erode ?-) ?2200 seats.*",r"Erode",t)
    t=re.sub(r"\bColege\b","College",t); t=re.sub(r"(?i)tel ?:.*?(?=[A-Z][a-z]|$)"," ",t); t=re.sub(r"\b\d{4,5} ?[-/] ?\d{5,8}.*?(?=[A-Z][a-z]|$)"," ",t); return re.sub(r"\s+"," ",t).strip(" ,")
GEN=re.compile(r"(?i)^(the )?(government |govt\.? )?(medical|nursing|dental|siddha medical|(college|school|institute) of [a-z &]+|college of [a-z ]+)( college)?( ?(&|and) (esic |e\.?s\.?i\.? )?hospitals?)?$|^government (medical|nursing|homoeopathic medical|siddha medical|ayurveda medical|unani medical) college( ?(&|and) (esic )?(hospital|research institute))?$")
ADDR=re.compile(r"(?i)\d|road|street|nagar|post\b|village|taluk|dist|campus|estate|complex|block|salai|survey|s\.f|main|sanatorium|avenue|panchayat|layout|colony|po\b|p\.o|via")
colleges=[]
KW=r"(?:Colleges?|Nursing|Pharmacy|Physiotherapy|Occupational Therapy|Hospital|Sciences?|Research|Centre|Education|Academy|Therapy|Kalloori|Women)"
def cut(n):
    """Drops an address that runs on after the college's name without a comma."""
    n=re.sub(r"\W+(in )?(Academic block\W*)?(in )?(Survey|S\.? ?F\.? ?No|S\.? ?Nos|No\.? ?\d|\d+/\d+|\d{2,3}$).*$","",n,flags=re.I)
    n=re.sub(rf"^(.*?{KW})\.? (?!(?:and|&|of|for|–|-) )(?:in )?[\w.–-]+(?: [\w.–-]+){{0,4}}? ?(?:Road|Nagar|Village|Post|Raod|Kanavaipudur)\b.*$",r"\1",n)
    n=re.sub(r"\((Co-Edu\w*|Men)[^)]*\)+|\[College of Music\]","",n); return re.sub(r"\b(Dr|St|M\.G\.R|MR)\.(?=[A-Z][a-z])",r"\1. ",n)
def add(name,address,dist,**k):
    name=case(cut(name)).replace(", the Nilgiris",", The Nilgiris").replace("CollegeS","College")
    if address: address=re.sub(r"^"+re.escape(address.split(",")[0])+r"\s*,\s*","",address)
    c=dict(slug=slug(name,dist),name=name,address=address,district=dist,**k); colleges.append(c); return c
MED_N={"011":("Medical","3",76.48),"395":("Medical","16",63.71)}
for code,i in inst.items():
    t=tidy(i["text"]); d=district(t); seg=[x.strip() for x in re.split(r",",t) if x.strip()]
    if not seg or not i["prog"]: odd.append(("empty",code,t[:80])); continue
    n=re.sub(r"\s*[-–]\s*\d{3} ?\d{3}.*$","",seg[0]); n=re.sub(r"\s*\((formerly|erstwhile).*$","",n,flags=re.I)
    if GEN.match(n) and len(seg)>1 and not ADDR.search(seg[1]) and not seg[1].startswith("("): 
        extra=re.sub(r"\s*[-–]\s*\d{3}.*$","",seg[1]).strip(); n=n+", "+extra
    if GEN.match(n) and d: n+=", "+d
    colleges_kind="Government" if i["gov"] else "Private, self-financing"
    if "ESIC Hospital, Varad" in t: n="Government Medical College & ESIC Hospital, Coimbatore"
    if "Omandurar" in t: n="Government Medical College, Omandurar Government Estate, Chennai"
    add(n,t,d,type=colleges_kind,streams=["medical"],affiliation="The Tamil Nadu Dr. M.G.R. Medical University, Chennai",source="mgr-"+i["src"][0],code=code,women=True if re.search(r"(?i)for women",n) else None,autonomous=None,nirf=None,
        programmes=[dict(course=s,name=next(f'{c["award"]} {c["name"]}' for c in courses if c["slug"]==s),intake=v,year=YEAR.get(next((k for k in i["src"] if ONE.get(k)==s),"ahs"),"2026-27"),source="mgr-"+next((k for k in i["src"] if ONE.get(k)==s),"ahs")) for s,v in i["prog"].items()])
key=lambda c:("".join(sorted(re.sub(r"[^a-z ]","",re.sub(r"(?i)\b(and|hospitals?|the|research (institute|centre))\b|&","",re.sub(r"(?i)\bgovt\.?\s","Government ",re.sub(r"\.(?=\w)","",c["name"]))).lower()).replace("government","").split())),c["district"])
seen={}
for c in list(colleges):
    a=seen.setdefault(key(c),c)
    if a is not c: a["programmes"]+=[p for p in c["programmes"] if p["course"] not in {q["course"] for q in a["programmes"]}]; colleges.remove(c); print("merged",c["name"],"->",a["name"])
# deemed universities rank in NIRF but are outside the M.G.R. lists, so their places are not known to us
def nirf(k): 
    s=open(os.path.join(raw,f"nirf_{k}.html"),encoding="utf8",errors="ignore").read(); s=re.sub(r'<table class="table ">.*?</table>','',s,flags=re.S)
    return [(html.unescape(re.split("<div",m[2])[0]).strip(),m[3].strip(),float(m[5]),m[6].strip()) for m in re.finditer(r"<td>(IR-[^<]+)</td>\s*<td>(.*?)</td>\s*<td>([^<]*)</td>\s*<td>([^<]*)</td>\s*<td>([^<]*)</td>\s*<td>([^<]*)</td>",s,flags=re.S) if "Tamil" in m[4]]
# ---------- arts and science colleges
rows=[r for r in json.load(open(os.path.join(raw,"dce_list.json"),encoding="utf8")) if r[4] in ("Arts & Science Colleges","Schools of Social Work","Oriental")]
rules=[(s,a,re.compile(p,re.I)) for s,n,a,f,d,h,e,p in ARTS]
AW={"B.Sc":"B.Sc.","B.A":"B.A.","B.Com":"B.Com.","B.S.W":"BSW","IBA":"B.A."}; unmapped=collections.Counter(); nopage=0
def clean_name(t):
    t=re.sub(r"(?i)\bsci(ec?ne?|ecne|\.)(?=[ ,.)]|$)","Science",t); t=re.sub(r"(?i)\bsci\b\.?","Science",t); t=re.sub(r"(?i)College\s*[.,]+\s*,?\s*(?=(of|for)\b)","College ",t); t=re.sub(r"(?i)Science\s*[.,]+\s*,?\s*(?=(college|for)\b)","Science ",t)
    t=re.sub(r"\[\s*W\s*\]|\(\s*W\s*\)","for Women",t); t=re.sub(r"(?i)[\[(]\s*co[- ]?(ed\w*\.?|education)\s*[\])]","",t); return re.sub(r"\s+"," ",t)
for code,t,dist,_,typ in rows:
    p=os.path.join(raw,"dce",code+".html")
    if not os.path.exists(p): nopage+=1; continue
    if code=="2160006": continue   # the list prints no readable name for this one
    t=clean_name(t); autonomous=True if re.search("autonomous",t,re.I) else None; t=re.sub(r"(?i)\s*[\[(]\s*autonom\w*\s*[\])]?\s*"," ",t); d=ALIAS.get(dist.lower())
    parts=[x.strip() for x in t.split(",")]; parts=[x for x in parts if x]
    n=parts[0]
    if not re.search(r"(?i)colle|institut|school|academy|vidyalaya|arts",n) and len(parts)>1: n+=" "+parts[1]; parts=parts[1:]
    if len(parts)>1 and re.fullmatch(r"(?i)(college\.?|for (wo)?men\.?|(arts|science).{0,40}college.*)",parts[1]): n+=" "+parts[1]; parts=parts[1:]
    n=re.sub(r"\s*[-–]\s*\d{3} ?\d{3}.*$","",n); n=re.sub(r"\s+([.,])",r"\1",n).strip(" .-"); n=re.sub(r"\.,"," ",n)
    if re.fullmatch(r"(?i)government arts (and science )?college( for women)?",n) and (len(parts)>1 or d): n+=", "+re.sub(r"\s*[-–]?\s*\d{3} ?\d{3}.*$","",parts[1] if len(parts)>1 and not re.search("(?i)college|school",parts[1]) else d or "")
    s=open(p,encoding="utf8",errors="ignore").read(); m=re.search(r"<table.*?</table>",s,re.S); prog={}
    for tr in re.findall(r"<tr.*?</tr>",m[0] if m else "",re.S):
        td=[re.sub(r"\s+"," ",html.unescape(re.sub("<[^>]+>"," ",x))).strip() for x in re.findall(r"<td.*?</td>",tr,re.S)]
        if len(td)<5: continue
        deg=td[1].split(" - ")[-1].strip(); sub=re.sub(r"\((E/?M|T/?M)\)|E/M\)|\( ?(Special Course|Only Boys) ?\)","",td[2]).strip(" ."); cap=int(td[4]) if re.fullmatch(r"\d{1,3}",td[4]) and int(td[4]) else None
        if deg in ("B.Ed","B.P.Ed","UG Diploma -","B.Sc., B.Ed"): continue
        aw=AW.get(deg); cs="bba" if deg=="B.B.A" else "bca" if deg=="B.C.A" else next((s for s,a,r in rules if a==aw and r.search(sub)),None) if aw else None
        if not cs: unmapped[(deg,sub)]+=1
        lang="Tamil medium" if re.search(r"T/?M\)",td[2]) else None; sub=re.sub(r"(?i)general ?/ ?","",sub); name=f"{deg.rstrip('.')} {case(sub)}" if cs not in("bba","bca") else ("BBA "+case(sub) if cs=="bba" else "BCA")
        key=(cs,name,lang); prog[key]=(prog.get(key) or 0)+(cap or 0)
    if "Thuraiyur" in n: d="Tiruchirappalli"   # the list prints Karur, but the PIN code is Tiruchirappalli
    if not prog: 
        if not re.search(r"(?i)arts|science|college",n): continue
    add(n,re.sub(r"\s*,\s*(,\s*)*",", ",t).strip(" ,"),d,type={"1":"Government","2":"Government-aided","3":"Private, self-financing"}[code[0]],streams=["arts"],affiliation=None,source="dce-colleges",code="D"+code,women=True if re.search(r"(?i)\bwom[ae]n|girls",n) else None,autonomous=autonomous,nirf=None,
        programmes=[dict(course=c,name=nm,intake=v or None,mode=l,year="As listed by DCE",source="dce-colleges") for (c,nm,l),v in prog.items()])
# ---------- NIRF, matched by hand-checked words
MATCH={"College":{"PSGR Krishnammal":"psgr","PSG College of Arts":r"^psg coll.*arts","Loyola College":r"^loyola college.*@Chennai","Presidency":r"presidency","Madras Christian":r"madras christian","Thiagarajar":r"^thiagarajar college.*@Madurai","Chidambaram College":r"chidambaram college.*@Thoothukudi","Joseph":r"^st\.? ?joseph.?s college.*@Tiruchirappalli","Dhanalakshmi":r"^dhana.*srinivasan.*wom.*@Perambalur","Stella Maris":"stella maris","Bishop Heber":"bishop heber","Xavier":r"xavier.*@Tirunelveli","Sri Krishna Arts":r"^sri krishna (arts|college)","Holy Cross":r"holy cross college.*@Tiruchirappalli","Madras School of Social":"madras school of social","American College":"^the american college","Queen Mary":"queen mary","Nesamony":"nesamony","Ethiraj":"ethiraj","N. G. P":r"n\.? ?g\.? ?p","Ayya Nadar":"ayya nadar","Sri Ramakrishna College of Arts":r"^sri ramakrishna college.*@Coimbatore","Alagappa":r"^alagappa gov","Rajah Serfoji":"serfoji","Sacred Heart":r"sacred heart.*@Tirupathur","Sri Sarada College":r"^sri sarada college.*@Salem","Jamal":"jamal moh","Mahalaxmi":r"a\.?p\.?c\.? ?mahala","Vaishnav":r"(dwaraka|d\.? ?g\.?).*vaishnav","Mission Vidyalaya":r"ramakrishna mission.*@Coimbatore","Fatima":r"^fatima college.*@Madurai"},
"Pharmacy":{"PSG College of Pharmacy":"psg college of pharmacy","Nandha College":"nandha college of pharmacy","Madras Medical":r"college of pharmacy.*madras medical","Kalasalingam":"kalasalingam college of pharmacy"},"Medical":{"Christian Medical":"christian medical college.*@Vellore","Madras Medical":"^madras medical college","PSG Institute of Medical":r"psg (institute|medical)"}}
miss=[]; hit=[]
for K,kk in (("Medical","med"),("College","col"),("Pharmacy","pha")):
    for n,city,score,rank in nirf(kk):
        p=next((v for q,v in MATCH[K].items() if q in n),None)
        if K=="College" and n=="Government Arts College": p=r"^government arts college.*@"+("Coimbatore" if city=="Coimbatore" else "Thanjavur")
        c=[x for x in colleges if p and re.search(p,f'{x["name"].lower()} @{x["district"]}',re.I) and (("arts" in x["streams"])==(K=="College"))]
        if K=="College" and n=="Government Arts College": c=[x for x in c if city.lower() in (x["address"] or "").lower() and "women" not in x["name"].lower()]
        if len(c)>1: c=[x for x in c if x["programmes"]] [:1] if K!="Medical" else [x for x in c if any(q["course"]=="mbbs" for q in x["programmes"])][:1]
        if len(c)==1 and not c[0]["nirf"]: c[0]["nirf"]=dict(rank=rank,score=score,year=2025,source="nirf-2025-"+K.lower(),category=K); hit.append((n,rank,c[0]["name"],c[0]["district"]))
        else: miss.append((K,n,city,rank))
OWN="This is a deemed university or runs under one. It fills its seats through its own process or national counselling, so please check its website."
for n,d,cat,rank,score in [("Saveetha Institute of Medical and Technical Sciences","Chennai","Dental","2",85.31),("Sri Ramachandra Institute of Higher Education and Research","Chennai","Medical","21",61.54),("SRM Dental College","Chennai","Dental","8",68.19),("SRM Kattankulathur Dental College","Chengalpattu","Dental","39",52.88),("Sree Balaji Dental College and Hospital","Chennai","Dental","27",56.32),("Meenakshi Academy of Higher Education and Research","Chennai","Dental","16",59.92),("Chettinad Academy of Research and Education","Chengalpattu","Medical","49",51.41),("JSS College of Pharmacy, Ooty","The Nilgiris","Pharmacy","4",76.14)]:
    if n.startswith("JSS") and any("jss" in c["name"].lower() for c in colleges): print("JSS present"); continue
    add(n,None,d,type="Deemed university (private)",streams=["medical"],affiliation=None,source="nirf-2025-"+cat.lower(),code=None,women=None,autonomous=None,nirf=dict(rank=rank,score=score,year=2025,source="nirf-2025-"+cat.lower(),category=cat),programmes=[],admissionNotes=OWN)
exams=EXAMS
extra={"neet-ug":dict(summary="National entrance test for MBBS and BDS, and for BAMS, BSMS, BUMS and BHMS degrees across India.",field="summary",source="neet")}
json.dump(dict(version="2026-12-30",sources=[dict(zip(("slug","title","publisher","url","kind"),s)) for s in SOURCES],courses=courses,updateCourses={"bba":dict(eligibility=ANY,durationYears=3,stream="arts",field=COM),"bca":dict(eligibility=BCA_ELIG,durationYears=3,stream="arts",field=COMP)},colleges=colleges,careerCourses=CAREER_COURSES,exams=exams,updateExams=extra),open(os.path.join(out,"streams.json"),"w",encoding="utf8"),ensure_ascii=False,separators=(",",":"))
print("courses",len(courses),"colleges",len(colleges),collections.Counter((c["streams"][0],c["type"]) for c in colleges)); print("programmes",sum(len(c["programmes"]) for c in colleges),"no district",[(c["name"],c["address"]) for c in colleges if not c["district"]][:25]); print("no DCE page",nopage)
print("odd",len(odd),odd[:14]); print("unmapped",sum(unmapped.values()),unmapped.most_common(25)); print("nirf hit",hit); print("nirf miss",miss)
n=collections.Counter(p["course"] for c in colleges for p in c["programmes"]); print({s:n[s] for s in SL}); print([c["name"]+" | "+str(c["district"]) for c in colleges if c["streams"]==["medical"]]); print([c["name"] for c in colleges if c["streams"]==["arts"] and (len(c["name"])<13 or len(c["name"])>62 or re.search(r"[a-z][A-Z]{2}|,.*,|[^\w)]$|[a-z]{17}",c["name"]))])
