"""Turns the raw official files into the JSON seeds in platform/data.
usage: python -X utf8 build_data.py <raw_dir> <out_dir>    (see README, "Refreshing the data")"""
import json,re,sys,os,difflib,collections,csv
from content_careers import careers
from content_courses import C,EXTRA
from content_schemes import SOURCES,S,EXAMS
raw,out=sys.argv[1:3]; RET="2026-12-30"
J=lambda f:json.load(open(os.path.join(raw,f),encoding="utf8"))
src=[dict(slug=a,title=b,publisher=c,url=d,kind=e) for a,b,c,d,e in SOURCES]
def add(slug,title,pub,url,kind): src.append(dict(slug=slug,title=title,publisher=pub,url=url,kind=kind))
add("dote-locator","DoTE College Locator","Directorate of Technical Education, Tamil Nadu","https://dte.tn.gov.in/college-locator","web page")
add("aicte-dashboard","AICTE Approved Institutes 2026-27","AICTE","https://facilities.aicte-india.org/dashboard/pages/angulardashboard.php#!/approved","public dashboard")
add("au-r2025","Anna University – UG curricula and syllabi, Regulations 2025 (affiliated institutions)","Centre for Academic Courses, Anna University","https://cac.annauniv.edu/aidetails/ai_ug_cands_2025ft.html","web page")
add("nirf-2025","NIRF India Rankings 2025 – Engineering","National Institutional Ranking Framework","https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html","web page")
for b in (150,200,300): add(f"nirf-2025-{b}",f"NIRF 2025 Engineering – rank band up to {b}","National Institutional Ranking Framework",f"https://www.nirfindia.org/Rankings/2025/EngineeringRanking{b}.html","web page")
for k in ("CEG","ACT","MIT"): add(f"fee-{k.lower()}",f"{k} Campus UG fee structure 2025-26","Anna University",f"https://www.annauniv.edu/pdf/{k}_UG_Fee_Structure.pdf","PDF")
add("onet","O*NET 31.1 Database","U.S. Department of Labor, Employment and Training Administration","https://www.onetcenter.org/database.html","database (CC BY 4.0)")
# ---------- courses
def clean(s): 
    s=re.sub(r"[\u0B80-\u0BFF]+","",s or ""); s=re.sub(r"\s+"," ",s).strip(" /.")
    if "Heritage" in s and "Tamil" in s: return "Heritage of Tamils"
    if "Tamils" in s and "Tech" in s: return "Tamils and Technology"
    return s
ROM=["I","II","III","IV","V","VI","VII","VIII","IX","X"]
TYPES={"T","L","LIT","CDP","S","TS","IPW","SDC","PW","---","--","P","TP","SS","LT","EEC"}
def curriculum(rows):
    sems=collections.OrderedDict(); cur=None; last=0; label=None; pend=None
    for r in rows:
        sem,page,*c=r; c=[(x or "").strip() for x in c]; a=c[0]
        m=re.match(r"(?i)sem\w*\s*[–\-—:]?\s*([IVX]+)\b",a)
        if m and m.group(1) in ROM: label=ROM.index(m.group(1))+1; pend=None; continue
        if re.match(r"(?i)S\.?\s*C?\s*No",a):
            t=label or (ROM.index(sem)+1 if sem in ROM else None); pend=None
            if t is None or t<last: cur=None; continue
            if t==last and cur is None and label is None and t<8: t=last+1
            cur=t; last=t; label=None; continue
        if re.match(r"(?i)(total|for hon|courses for|\(?or\)?$|for minor)",a): cur=None; pend=None; continue
        ne=[x for x in c[1:] if x]
        if cur is None: continue
        if pend is not None and not a and len(ne)==1: pend["name"]=clean(ne[0]); pend=None; continue
        if not re.match(r"^\d{1,2}\.?$",a) or len(ne)<3: continue
        code=None; k=re.sub(r"\s","",ne[0])
        if re.match(r"^[A-Z]{2,4}\d{2}[A-Z]?\d{2,3}[A-Z]?$",k): code=k; ne=ne[1:]
        elif re.match(r"^[A-Z0-9 ]{1,9}$",ne[0]) and ne[0] not in TYPES and ne[1] not in TYPES: ne=ne[1:]
        no=int(a.strip(".")); L=sems.setdefault(cur,[])
        if any(x["no"]==no for x in L): continue
        it=dict(no=no,code=code,name="",type=None,ltp=None,credits=None)
        if ne[0] in TYPES: pend=it
        else: it["name"]=clean(ne[0]); ne=ne[1:]
        if ne and not re.match(r"^\d",ne[0]): it["type"]=ne[0].strip("- ") or None; ne=ne[1:]
        if ne and re.match(r"^\d+ ?- ?\d+ ?- ?\d+",ne[0]):
            it["ltp"]=ne[0].replace(" ",""); n=[x for x in ne[1:] if re.match(r"^\d+(\.\d)?$",x)]; it["credits"]=n[1] if len(n)>1 else None
        elif len(ne)>=5 and all(re.match(r"^\d+$",x) for x in ne[:5]): it["ltp"]="-".join(ne[:3]); it["credits"]=ne[4]
        L.append(it)
    return [dict(semester=k,subjects=[{a:b for a,b in x.items() if a!="no"} for x in v if x["name"]]) for k,v in sorted(sems.items()) if any(x["name"] for x in v)]
syl=J("syl.json"); tab=J("syltab.json"); courses=[]
for s in syl:
    i=s["i"]; slug,name,field,desc,subs=C[i]
    award=re.match(r"\s*(B\.?\s?(E|Tech|Arch|Des))",s["name"]).group(1).replace(" ","")
    award={"B.E":"B.E.","B.Tech":"B.Tech.","B.Arch":"B.Arch.","B.Des":"B.Des."}[award]
    cu=curriculum(tab.get(str(i),[])) if "err" not in s else []
    add(f"au-syl-{i}",f"{s['name'].strip()} – R2025 curriculum and syllabus","Anna University",s["url"],"PDF")
    be=award in("B.E.","B.Tech.")
    courses.append(dict(slug=slug,name=name,award=award,field=field,description=desc,helpfulSubjects=subs.split(","),officialName=re.sub(r"\.(?=[A-Z][a-z])",". ",s["name"].strip()),
      durationYears=4 if be else 5 if award=="B.Arch." else None,durationSource="tnea-brochure" if be else f"au-syl-{i}" if award=="B.Arch." else None,
      curriculum=cu,syllabusUrl=None if "err" in s else s["url"],syllabusSource=f"au-syl-{i}" if "err" not in s else None,
      eligibility=["Class 12 pass with Mathematics, Physics and Chemistry","TNEA minimum average in the three subjects: 45% General; 40% for BC, BCM, MBC, DNC, SC, SCA and ST"] if be else None,eligibilitySource="tnea-brochure" if be else None,
      note="Marine Engineering has extra conditions: 60% in PCM, 50% in English, IMU-CET, age up to 25, and medical and eyesight standards." if "marine" in slug else None))
for slug,name,aw,field,desc,subs in EXTRA:
    courses.append(dict(slug=slug,name=name,award=aw,field=field,description=desc,helpfulSubjects=subs.split(","),officialName=None,durationYears=None,durationSource=None,curriculum=[],syllabusUrl=None,syllabusSource=None,eligibility=None,eligibilitySource=None,note=None))
for c in courses:
    q=[x["semester"] for x in c["curriculum"]]; n=10 if c["award"]=="B.Arch." else 8
    if q!=list(range(1,n+1)): print("PARTIAL",c["slug"],[(x["semester"],len(x["subjects"])) for x in c["curriculum"]])
# ---------- AICTE programme names -> course slugs (only when clearly the same programme)
def nk(n):
    n=n.upper().replace("&"," AND ").replace("ENGG","ENGINEERING"); n=re.sub(r"\bB\.? ?(E|TECH|DES)\b\.?"," ",n); n=re.sub(r"WITH (SPECIALI[SZ]ATION|SPECIALIATION|SPL) IN"," ",n)
    n=re.sub(r"\((AI|IOT|B\.DES\.)\)"," ",n) if "(IOT)" not in n or "INTERNET" in n else n
    n=re.sub(r"[^A-Z0-9]+"," ",n); return re.sub(r"\s+"," ",n).strip()
A={}
for c in courses: A[nk(c["name"])]=c["slug"]
A.update({nk(k):v for k,v in {
"ELECTRONICS AND COMMUNICATIONS ENGINEERING":"be-electronics-communication-engineering","ELECTRONICS & COMMUNICATIONS ENGINEERING":"be-electronics-communication-engineering","COMPUTER SCIENCE AND ENGINEERING (ARTIFICIAL INTELLIGENCE AND MACHINE LEARNING)":"be-cse-artificial-intelligence-machine-learning",
"COMPUTER SCIENCE AND BUSINESS SYSTEM":"btech-computer-science-business-systems","COMPUTER SCIENCE AND ENGINEERING AND BUSINESS SYSTEMS":"btech-computer-science-business-systems","BBA":"bba","BCA":"bca","BACHELOR OF BUSINESS ADMINISTRATION":"bba","BACHELOR OF COMPUTER APPLICATIONS":"bca","BACHELOR OF COMPUTER APPLICATION":"bca",
"MECHATRONICS":"be-mechatronics-engineering","AERO SPACE ENGINEERING":"be-aerospace-engineering","AGRICULTURE ENGINEERING":"btech-agricultural-engineering","GEO INFORMATICS":"be-geoinformatics-engineering","COMPUTER SCIENCE AND ENGINEERING (IOT)":"be-cse-internet-of-things",
"ELECTRONICS AND COMMUNICATION ENGINEERING (VLSI DESIGN AND TECHNOLOGY)":"be-electronics-vlsi-design","ELECTRONICS ENGINEERING (VLSI DESIGN AND TECHNOLOGY)":"be-electronics-vlsi-design","DESIGN":"bdes","BACHELOR OF DESIGN":"bdes","MECHANICAL AND SMART MANUFACTURING":"be-mechanical-smart-manufacturing","MECHANICAL ENGINEERING (AUTOMOBILE)":"be-mechanical-automobile",
"BIO TECHNOLOGY":"btech-biotechnology","MEDICAL ELECTRONICS ENGINEERING":"be-medical-electronics","PLASTIC TECHNOLOGY":"btech-plastics-technology","CHEMICAL AND ELECTRO CHEMICAL ENGINEERING":"btech-chemical-electrochemical-engineering","INSTRUMENTATION AND CONTROL":"be-instrumentation-control-engineering","AUTOMATION AND ROBOTICS":"be-robotics-automation","CIVIL ENGINEERING (ENVIRONMENTAL ENGINEERING)":"be-civil-environmental-engineering"}.items()})
titlec=lambda s:re.sub(r"\b(And|Of|In|With|For|The)\b",lambda m:m.group(0).lower(),re.sub(r"[A-Za-z][A-Za-z'’]*",lambda m:m.group(0) if m.group(0) in KEEP else m.group(0).capitalize(),s))
KEEP={"AI","IOT","VLSI","BBA","BCA","CSE","AR","VR","II","SSM","KPR","PSG","SRM","VIT","SSN","KCG","RMK","RMD","CSI","JKK","JCT","SNS","KIT","MIT","TPGIT","PET","AVS","AVC","ACE","ARJ","MAM","MRK","NPR","PSNA","PSR","PSV","PPG","RVS","SCAD","SACS","DMI","GKM","KGISL","KLN","KSR","KS","EGS","ES","AMET","IFET","IIITDM","MNM","AM","CMS","UCE","DR","PT","PB","PTR","TJ","TJS","VSB","VV","VPV","KTVR","SMK","SBM","OAS","NSN","MAR","LICET","JP","JNN","JJ","JEI","GRT","CK","CARE","AR","AKT","AAA","SA","SKP","SVS","T","V","S","K","M","A","E","P","R","N","J","C","G"}
KEEP-={"DR","ACE","CARE","MAR","ES","AM"}
# ---------- colleges
STATUS="official_source"
def key(n):
    n=re.sub(r"\((formerly|AUTONOMOUS|engineering|engg)[^)]*\)?","",n,flags=re.I); n=re.sub(r"\([^)]*\)"," ",n).lower().replace("&"," and ").replace("engg."," engineering ")
    n=re.sub(r"['’`]","",n); n=re.sub(r"(?<=\b[a-z])[. ]+(?=[a-z]\b)","",n); return re.sub(r"\s+"," ",re.sub(r"[^a-z0-9]+"," ",n)).strip()
def short(n):
    n=re.sub(r"\s*\((formerly|autonomous)[^)]*\)\s*",", ",n,flags=re.I); p=[x.strip() for x in n.split(",") if x.strip()]
    if re.match(r"(?i)university college of engineering",p[0]) and len(p)>1 and len(p[0])<40: return p[0]+", "+p[1]
    if re.fullmatch(r"(?i)government college of (engineering|technology)",p[0]) and len(p)>1: return p[0]+", "+p[1].split(" District")[0]
    return p[0]
loc=J("locator.json")
for c in loc: c["category"]=re.sub(r"\s+"," ",c["category"])
ai=J("ai_2026-2027.json"); ac=J("aicte_courses.json"); byid={x[0]:x for x in ai}
ALIAS={"TUTICORIN":"THOOTHUKUDI","KANCHIPURAM":"KANCHEEPURAM","TIRUVALLUR":"THIRUVALLUR","NILGIRIS":"THE NILGIRIS","TIRUVARUR":"THIRUVARUR","KANYAKUMARI":"KANNIYAKUMARI"}
DIST="Ariyalur Chengalpattu Chennai Coimbatore Cuddalore Dharmapuri Dindigul Erode Kallakurichi Kancheepuram Kanniyakumari Karur Krishnagiri Madurai Mayiladuthurai Nagapattinam Namakkal Perambalur Pudukkottai Ramanathapuram Ranipet Salem Sivagangai Tenkasi Thanjavur Theni Thiruvallur Thiruvannamalai Thiruvarur Thoothukudi Tiruchirappalli Tirunelveli Tirupathur Tiruppur Nilgiris Vellore Viluppuram Virudhunagar".upper().split()
def canon(d):
    d=(d or "").upper().replace("THE ","").strip(); d={"CHENGALPET":"CHENGALPATTU","KANCHIPURAM":"KANCHEEPURAM","TRICHIRAPPALLI":"TIRUCHIRAPPALLI","TRICHY":"TIRUCHIRAPPALLI","TUTICORIN":"THOOTHUKUDI","KANYAKUMARI":"KANNIYAKUMARI","TIRUVANNAMALAI":"THIRUVANNAMALAI","NAGAPPATTINAM":"NAGAPATTINAM","TIRUPPUR":"TIRUPPUR","TIRUPUR":"TIRUPPUR","VILLUPURAM":"VILUPPURAM"}.get(d,d)
    if not d: return None
    h=difflib.get_close_matches(d,DIST,1,0.8); return ("The Nilgiris" if h[0]=="NILGIRIS" else h[0].title()) if h else None
def inaddr(t):
    w=re.findall(r"[A-Z]+",t.upper()); f=[canon(x) for x in w if len(x)>4 and canon(x) and difflib.SequenceMatcher(None,x,canon(x).upper()).ratio()>.7]
    return f
nd=lambda d:ALIAS.get((d or "").upper().strip(),(d or "").upper().strip())
MANUAL={"5":"1-46215937782","4927":"1-46260189044","1414":"1-46227236360","1322":"1-46268067425","2323":"1-47040208052"}; NEVER={("1120","veerammal"),("3815","pavendar")}
GEN=set("the of and college engineering technology institute institution institutions campus for co ed school science sciences research management deemed university new women".split())
def distinct(p,q):
    f=lambda z:" ".join([w for w in z.split() if w not in GEN and w.upper() not in DIST] or [w for w in z.split() if w not in GEN]); a,b=f(p).replace(" ",""),f(q).replace(" ","")
    if ("women" in p)!=("women" in q): return False
    if "architecture" in p and "architecture" not in q: return False
    return bool(a and b) and (difflib.SequenceMatcher(None,a,b).ratio()>=0.86 or (min(len(a),len(b))>=6 and (a.startswith(b) or b.startswith(a))))
AK=[(key(x[1]),x) for x in ai]; cand=[]
for c in loc:
    k=key(short(c["name"]))
    k1=key(short(c["name"]).split(",")[0])
    for a,x in AK:
        if (c["tnea_code"],a.split()[0]) in NEVER: continue
        if not distinct(k,a): continue
        r=max(difflib.SequenceMatcher(None,k,a).ratio(),difflib.SequenceMatcher(None,k1,a).ratio() if k1!="university college of engineering" else 0) if abs(len(k)-len(a))<25 else 0
        same=nd(c["district"])==nd(x[3])
        if r>=0.945 or (same and r>=0.90): cand.append((r+(0.03 if same else 0),c["tnea_code"],x[0]))
m=dict(MANUAL); used=set(m.values())
for k,v in {"4911":"sree krishna college of engineering and","4686":"good shepherd","1431":"new prince"}.items():
    h=[x for a,x in AK if a.startswith(v)]
    if len(h)==1 and k not in m: m[k]=h[0][0]; used.add(h[0][0])
    else: print("manual?",k,[y[1] for y in h])
AUM="1-46209512563"
for r,t,x in sorted(cand,reverse=True):
    if t in m or x in used or x==AUM: continue
    m[t]=x; used.add(x)
print("matched",len(m),"of",len(loc))
slugs=set()
def slugify(s):
    s=re.sub(r"[^a-z0-9]+","-",s.lower().replace("&","and")).strip("-")[:70].strip("-"); b=s;n=2
    while s in slugs: s=f"{b}-{n}";n+=1
    slugs.add(s); return s
def progs(aid):
    o={}
    for r in ac.get(aid,[]):
        if r[5]!="UNDER GRADUATE": continue
        n=re.sub(r"\s+"," ",r[6]).strip(); s=A.get(nk(n)); k=(n.upper(),r[9],r[8]); intake=int(r[10]) if str(r[10]).isdigit() else None
        if k in o: o[k]["intake"]=(o[k]["intake"] or 0)+(intake or 0); continue
        o[k]=dict(name=titlec(n),course=s,intake=intake,shift=r[8],mode=titlec(r[9]))
    return list(o.values())
aff=lambda aid:next((re.sub(r"\s+"," ",r[4]) for r in ac.get(aid,[]) if r[4]),None)
OWN={"Self Financing":"Private (self-financing)"}
site=lambda w:None if not w or w.strip() in("-","NA") else ("https://"+w.strip().rstrip("/")+"/" if not w.startswith("http") else w.strip())
import io
sitemap={}
for f in ("anna-university-constituent-colleges","anna-university-department-colleges","government-engineering-colleges","government-aided-engineering-colleges"):
    pass
AUN={"1":("College of Engineering Guindy (CEG), Anna University","CEG"),"2":("Alagappa College of Technology (ACT), Anna University","ACT"),"3":("School of Architecture and Planning (SAP), Anna University","SAP"),"4":("Madras Institute of Technology (MIT), Anna University","MIT")}
cols=[]; moved=[]
for c in loc:
    aid=m.get(c["tnea_code"]); x=byid.get(aid); nm=c["name"]; s=short(nm); auto=None if "non autonomous" in c["category"].lower() and "autonomous" in nm.lower() else False if "non autonomous" in c["category"].lower() else True if "autonomous" in (nm+c["category"]).lower() else None
    code=c["tnea_code"]
    if code in AUN: print("AU",code,nm)
    L=canon(c["district"]); X=canon(x[3]) if x else None; F=inaddr(nm)
    NEW={"Chengalpattu":("Kancheepuram","Chennai"),"Ranipet":("Vellore",),"Tirupathur":("Vellore",),"Tenkasi":("Tirunelveli",),"Kallakurichi":("Viluppuram",),"Mayiladuthurai":("Nagapattinam",)}
    if L and (L in F or not F and not X or X==L or X in NEW.get(L,())): dist,ds=L,"dote-locator"
    elif X: dist,ds=X,"aicte-dashboard"
    elif F: dist,ds=F[-1],"dote-locator"
    else: dist,ds=L,"dote-locator" if L else None
    if L and dist!=L: moved.append((code,s,L,dist,ds))
    pin=re.search(r"\b(6\d{2}) ?(\d{3})\b",nm)
    if re.match(r"(?i)government college of",s) and dist: s=s.split(",")[0]+", "+dist
    d=dict(tneaCode=code,name=AUN[code][0] if code in AUN else titlec(s) if s.isupper() else s,officialName=nm,address=nm,district=dist,districtSource=ds,
      lat=float(c["lat"]) if c["lat"] else None,lng=float(c["lng"]) if c["lng"] else None,category=c["category"],autonomous=auto,website=site(c.get("website")),
      ugIntake=int(c["ug_sanctioned_intake"] or 0) or None,ugAdmitted=int(c["ug_admitted"] or 0) or None,aicteId=aid,aicteName=x[1] if x else None,institutionType=x[4] if x else None,womenOnly=(x[5]=="Y") if x else None,minority=(x[6]=="Y") if x else None,
      affiliation=aff(aid) if aid else ("Anna University" if code in "1234" else None),programmes=progs(aid) if aid else [],tnea=True,source="dote-locator")
    cols.append(d)
taken=set(m.values())|{AUM}
for x in ai:
    if x[0] in taken: continue
    n=x[1]; 
    cols.append(dict(tneaCode=None,name=titlec(re.sub(r"\s+"," ",n)),officialName=n,address=titlec(re.sub(r"\s+"," ",x[2])),district=canon(x[3]),districtSource="aicte-dashboard",lat=None,lng=None,category=None,autonomous=None,website=None,ugIntake=None,ugAdmitted=None,aicteId=x[0],aicteName=n,institutionType=x[4],womenOnly=x[5]=="Y",minority=x[6]=="Y",affiliation=aff(x[0]),programmes=progs(x[0]),tnea=False,source="aicte-dashboard"))
# NIRF
def nirf(f):
    t=open(os.path.join(raw,f),encoding="utf8",errors="ignore").read(); r=[]
    t=re.sub(r'(?s)<div class="tbl_hidden".*?</table></div>','',t); 
    for row in re.findall(r"(?s)<tr>(.*?)</tr>",t):
        td=[re.sub(r"\s+"," ",re.sub(r"<[^>]+>"," ",re.sub(r'(?s)<div style="float.*',"",x))).strip() for x in re.findall(r"(?s)<td[^>]*>(.*?)</td>",row)]
        if any("Tamil Nadu"==z for z in td): r.append(td)
    return r
ranks=[]
for td in nirf("nirf25.html"): ranks.append((td[1],td[2],td[-1],float(td[-2]),"nirf-2025"))
for f,b,s in (("nirf25_150.html","101–150","nirf-2025-150"),("nirf25_200.html","151–200","nirf-2025-200"),("nirf25_300.html","201–300","nirf-2025-300")):
    for td in nirf(f): ranks.append((td[0],td[1],b,None,s))
NM={"indian institute of technology madras":None,"national institute of technology tiruchirappalli":None}
un=[]
NA={"Shanmugha Arts Science Technology & Research Academy":"SASTRA DEEMED UNIVERSITY","Sri Sivasubramaniya Nadar College of Engineering":"SRI SIVASUBRAMANIYA NADAR","National Institute of Food Technology, Entrepreneurship and Management - Thanjavur (NIFTEM - Thanjavur)":"NATIONAL INSTITUTE OF FOOD TECHNOLOGY","Sri Sai Ram Institute of Technology":"SRI SAI RAM INSTITUTE OF TECHNOLOGY","Annamalai University":"ANNAMALAI UNIVERSITY","PSNA College of Engineering and Technology, Dindigul":"PSNA COLLEGE OF ENGINEERING","St. Joseph`s Institute of Technology":"ST. JOSEPH'S INSTITUTE OF TECHNOLOGY","Amrita Vishwa Vidyapeetham":"AMRITA VISHWA VIDYAPEETHAM COIMBATORE"}
ADD={"Indian Institute of Technology Madras":("Chennai","https://www.iitm.ac.in/"),"National Institute of Technology Tiruchirappalli":("Tiruchirappalli","https://www.nitt.edu/"),"Indian Institute of Information Technology, Design & Manufacturing, Kancheepuram":("Chengalpattu","https://www.iiitdm.ac.in/")}
CK=[(key(short(c["officialName"]).split(",")[0]),c) for c in cols]
for n,city,rk,score,s in ranks:
    k=key(n); best=max(((difflib.SequenceMatcher(None,k,a).ratio(),c["name"],c) for a,c in CK),key=lambda z:z[0])
    if n in ADD:
        dd,w=ADD[n]; cols.append(dict(tneaCode=None,name=n,officialName=n,address=None,district=dd if dd!="Chengalpattu" else "Chennai",districtSource=s,lat=None,lng=None,category="Centrally funded institute",autonomous=None,website=w,ugIntake=None,ugAdmitted=None,aicteId=None,aicteName=None,institutionType="Central government",womenOnly=None,minority=None,affiliation=None,programmes=[],tnea=False,source=s,nirf=dict(rank=rk,score=score,year=2025,source=s))); continue
    if n=="Anna University":
        for c in cols:
            if c["tneaCode"] in AUN: c["nirf"]=dict(rank=rk,score=score,year=2025,source=s,note="Rank is for Anna University as a whole")
        continue
    if n in NA:
        h=[c for c in cols if NA[n] in c["officialName"].upper() or NA[n] in (c["aicteName"] or "").upper()]
        if len(h)>1: h=[c for c in h if (c["officialName"]+" "+(c["address"] or "")).upper().find("KUMBAKONAM")<0][:1]
        if h: h[0]["nirf"]=dict(rank=rk,score=score,year=2025,source=s); print("nirf alias",n,"->",h[0]["officialName"]); continue
    if best[0]>=0.95 or best[0]>=0.93 and distinct(k,key(short(best[2]["officialName"]).split(",")[0])): best[2]["nirf"]=dict(rank=rk,score=score,year=2025,source=s); 
    else: un.append((round(best[0],2),n,city,rk,score,s,best[1]))
print(*un,sep="\n")
json.dump(un,open(os.path.join(raw,"nirf_un.json"),"w",encoding="utf8"),ensure_ascii=False)
for c in cols: c["slug"]=slugify(c["name"]+("" if not c["district"] or c["district"].lower() in c["name"].lower() else " "+c["district"]))
# ---------- careers with O*NET
def tsv(f): return csv.DictReader(open(os.path.join(raw,"onet","t",f),encoding="utf8"),delimiter="\t",quoting=csv.QUOTE_NONE)
cs=careers(); socs={c["soc"] for c in cs}; R=collections.defaultdict(dict); SK=collections.defaultdict(list); T=collections.defaultdict(list); TT={}
for r in tsv("Career Interest Types.txt"):
    if r["O*NET-SOC Code"] in socs and r["Scale ID"]=="OI": R[r["O*NET-SOC Code"]][r["Element Name"][0]]=float(r["Data Value"])
for f in("Essential Skills.txt","Transferable Skills.txt"):
    for r in tsv(f):
        if r["O*NET-SOC Code"] in socs and r["Scale ID"]=="IM": SK[r["O*NET-SOC Code"]].append((float(r["Data Value"]),r["Element Name"]))
for r in tsv("Task Statements.txt"):
    if r["O*NET-SOC Code"] in socs and r["Task Type"]=="Core" and len(T[r["O*NET-SOC Code"]])<6: T[r["O*NET-SOC Code"]].append(r["Task"])
for r in tsv("Occupation Data.txt"):
    if r["O*NET-SOC Code"] in socs: TT[r["O*NET-SOC Code"]]=r["Title"]
cslugs={c["slug"] for c in courses}
for c in cs:
    assert set(c["courses"])<=cslugs,(c["slug"],set(c["courses"])-cslugs)
    c["riasec"]=R.get(c["soc"]); c["onetTitle"]=TT.get(c["soc"]); c["onetSkills"]=[n for _,n in sorted(SK[c["soc"]],reverse=True)[:8]]; c["onetTasks"]=T[c["soc"]]
    if not c["riasec"] or len(c["riasec"])!=6: print("NO RIASEC",c["slug"],c["riasec"])
    if not c["onetSkills"]: print("no skills",c["slug"])
um=collections.Counter(p["name"] for c in cols for p in c["programmes"] if not p["course"]); print("unmapped programme rows",sum(um.values()),"names",len(um),"mapped",sum(1 for c in cols for p in c["programmes"] if p["course"]))
FEES=[dict(tneaCode=t,programme=p,category=q,perSemester=a,firstPayment=b,year="2025-26",source=s,note="First payment includes a refundable deposit of ₹7,000") for t,s,rows in (
 ("1","fee-ceg",[("Regular B.E./B.Tech.","Tamil Nadu student",15200,32000),("Regular B.E./B.Tech.","First graduate",9200,26000),("Self-supporting B.E./B.Tech.","Tamil Nadu student",25000,41800),("Self-supporting B.E./B.Tech.","First graduate",10200,27000)]),
 ("2","fee-act",[("Regular B.Tech.","Tamil Nadu student",15200,32000),("Self-supporting B.Tech.","Tamil Nadu student",25000,41800)]),
 ("4","fee-mit",[("Regular B.E./B.Tech. (except Aeronautical)","Tamil Nadu student",15200,32000),("Regular B.E./B.Tech. (except Aeronautical)","First graduate",9200,26000),("Regular B.E. Aeronautical Engineering","Tamil Nadu student",18200,35000),("Regular B.E. Aeronautical Engineering","First graduate",10200,27000)])) for p,q,a,b in rows]
print("district moved",len(moved))
print("DS",[(c["tneaCode"],c["name"],c["district"],c["aicteId"]) for c in cols if c["name"].startswith("Dhanalakshmi Srinivasan College")])
print("no district",[c["name"] for c in cols if not c["district"]])
print("unmatched",[(c["tneaCode"],c["name"]) for c in cols if c["tnea"] and not c["aicteId"]])
os.makedirs(out,exist_ok=True)
for n,d in dict(sources=src,courses=courses,colleges=cols,careers=cs,scholarships=S,exams=EXAMS,fees=FEES,meta=dict(retrievedAt=RET)).items():
    json.dump(d,open(os.path.join(out,n+".json"),"w",encoding="utf8"),ensure_ascii=False,indent=0 if n!="colleges" else None)
print({n:len(x) for n,x in dict(src=src,courses=courses,cols=cols,careers=cs,sch=S,ex=EXAMS).items()}, sum(1 for c in cols if c["programmes"]),"with programmes", sum(1 for c in cols if c.get("nirf")),"ranked", sum(1 for c in cols if c["website"]),"websites")
