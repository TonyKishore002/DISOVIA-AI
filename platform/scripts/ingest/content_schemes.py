"""Scholarships and entrance exams. Every fact below was read from the document in `source` on 2026-12-30.
Facts that could not be found officially are left as None and render as "Information unavailable"."""
NSP="https://scholarships.gov.in/public/schemeGuidelines/"
SOURCES=[
 ("nsp-list","NSP – All Scholarships list","Ministry of Education, Government of India","https://scholarships.gov.in/All-Scholarships","web page"),
 ("nsp-pragati","AICTE Pragati (Degree) guidelines","AICTE",NSP+"AICTE/AICTE_2010_G.pdf","PDF"),
 ("nsp-saksham","AICTE Saksham (Degree) guidelines","AICTE",NSP+"AICTE/AICTE_2012_G.pdf","PDF"),
 ("nsp-swanath","AICTE Swanath guidelines","AICTE",NSP+"AICTE/AICTE_3039_G.pdf","PDF"),
 ("nsp-csss","PM-USP Central Sector Scheme guidelines","Ministry of Education",NSP+"CSSS_GUIDLINES_07022024_updated.pdf","PDF"),
 ("nsp-sctop","Top Class Scholarship for SC Students guidelines","Ministry of Social Justice and Empowerment",NSP+"Top_Class_Education_Scheme_2018.pdf","PDF"),
 ("nsp-yasasvi","PM YASASVI Top Class College guidelines","Ministry of Social Justice and Empowerment",NSP+"ApprovedmodifieddraftofTopClassCollege.pdf","PDF"),
 ("nsp-st","National Scholarship for ST students guidelines","Ministry of Tribal Affairs",NSP+"tribalfellowshipguideline.pdf","PDF"),
 ("nsp-depd","Scholarships for Students with Disabilities guidelines","Department of Empowerment of Persons with Disabilities",NSP+"DEPDGuidelines_1.pdf","PDF"),
 ("dte-schemes","DTE Tamil Nadu – Schemes for engineering students","Directorate of Technical Education, Tamil Nadu","https://dte.tn.gov.in/schemes-engineering-students","web page"),
 ("tnea-brochure","TNEA 2026 Information Brochure (copy hosted by SREC)","Directorate of Technical Education, Tamil Nadu","https://srec.ac.in/themes/frontend/document/Admission-Procedure-2026.pdf","PDF (copy on a college website)"),
 ("tn-pudhumai","Pudhumai Penn scheme page","Social Welfare Department, Tamil Nadu","https://www.tnsocialwelfare.tn.gov.in/en/specilisationswoman-welfare/pudhumai-penn","web page"),
 ("tn-pudhalvan","Tamil Pudhalvan scheme page","Social Welfare Department, Tamil Nadu","https://www.tnsocialwelfare.tn.gov.in/en/specilisationswoman-welfare/tamil-pudhalvan","web page"),
 ("jeemain-bulletin","JEE (Main) 2027 Information Bulletin","National Testing Agency","https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf","PDF"),
 ("jeeadv","JEE (Advanced) 2027 website","IIT Delhi","https://jeeadv.ac.in/","web page"),
 ("viteee","VITEEE 2027 page","Vellore Institute of Technology","https://viteee.vit.ac.in/","web page"),
 ("clat","CLAT 2027 press release","Consortium of National Law Universities","https://consortiumofnlus.ac.in/clat-2027/notifications/Press_Release_CLAT_2027.pdf","PDF"),
 ("nata","NATA website","Council of Architecture","https://www.nata.in/","web page"),
 ("neet","NEET (UG) website","National Testing Agency","https://neet.nta.nic.in/","web page"),
 ("cuet","CUET (UG) website","National Testing Agency","https://cuet.nta.nic.in/","web page"),
]
S=[]
def sch(slug,name,provider,source,summary,benefit,elig,rules,opens,closes,apply,mode="window",docs=None,amount=None,extra=None):
    S.append(dict(slug=slug,name=name,provider=provider,source=source,extraSources=extra or [],summary=summary,benefit=benefit,eligibility=elig,rules=rules,opensOn=opens,closesOn=closes,applyUrl=apply,mode=mode,documents=docs,annualAmount=amount))
N="https://scholarships.gov.in/"
INC="Income certificate issued by the State/UT government"
sch("aicte-pragati-degree","AICTE Pragati Scholarship for Girls (Degree)","AICTE","nsp-pragati","Supports girls studying technical degree courses in AICTE-approved institutions.",
 "₹50,000 a year, for up to 4 years (3 years for lateral entry). 5,000 scholarships are earmarked each year.",
 ["Girl admitted to the first year of a degree course, or second year through lateral entry, in an AICTE-approved institution","At most two girls from one family","Family income not more than ₹8 lakh a year"],
 dict(gender="female",incomeMax=800000,aicte=True),"2026-06-01","2026-12-31",N,docs=[INC],amount=50000,extra=["nsp-list"])
sch("aicte-saksham-degree","AICTE Saksham Scholarship (Degree)","AICTE","nsp-saksham","Supports specially-abled students in technical degree courses.",
 "₹50,000 a year, for up to 4 years (3 years for lateral entry). All eligible applicants receive it, according to the guidelines.",
 ["Disability of 40% or more","Admitted to the first year of a degree course, or second year through lateral entry, in an AICTE-approved institution","Family income not more than ₹8 lakh a year"],
 dict(disability=True,incomeMax=800000,aicte=True),"2026-06-01","2026-12-31",N,docs=[INC,"Disability certificate"],amount=50000,extra=["nsp-list"])
sch("aicte-swanath-degree","AICTE Swanath Scholarship (Degree)","AICTE","nsp-swanath","Supports students who have lost parents, or whose family faces the specific hardships listed in the guidelines.",
 "₹50,000 a year, for up to 4 years. 1,000 degree scholarships a year.",
 ["Covers students such as orphans, those who lost a parent to Covid-19, and wards of martyred armed-forces or central paramilitary personnel – read the guideline for the exact list","Family income not more than ₹8 lakh a year","Studying in an AICTE-approved institution and not receiving another government or AICTE scholarship"],
 dict(hardship=True,incomeMax=800000,aicte=True),"2026-06-01","2026-12-31",N,docs=[INC],amount=50000,extra=["nsp-list"])
sch("central-sector-scheme","Central Sector Scheme of Scholarships for College and University Students (PM-USP)","Ministry of Education","nsp-csss","A merit-cum-means scholarship based on Class 12 board results.",
 "₹12,000 a year for the first three years of a degree and ₹20,000 in the fourth year of a technical course such as B.E./B.Tech.",
 ["Above the 80th percentile of successful candidates in your stream and board in Class 12","Family income up to ₹4.5 lakh a year","Regular degree course, and not receiving another scholarship or fee waiver"],
 dict(incomeMax=450000,percentile80=True),"2026-06-02","2026-12-31",N,docs=[INC],amount=12000,extra=["nsp-list"])
sch("sc-top-class","Top Class Scholarship for SC Students","Ministry of Social Justice and Empowerment","nsp-sctop","Full support for SC students admitted to notified institutions.",
 "Tuition and non-refundable fees (limit ₹2 lakh a year in private institutions) plus an academic allowance of ₹86,000 in the first year and ₹41,000 in later years.",
 ["SC student admitted to the first year of a full-time course in a notified institution","Family income up to ₹8 lakh a year","Limited by the number of places given to each institution; 30% reserved for girls"],
 dict(communities=["SC","SCA"],incomeMax=800000,notifiedInstitution=True),"2026-06-01","2026-12-11",N,docs=[INC,"Community certificate"],extra=["nsp-list"])
sch("pm-yasasvi-college","PM YASASVI Top Class Education in College (OBC, EBC and DNT)","Ministry of Social Justice and Empowerment","nsp-yasasvi","Support for OBC, EBC and DNT students in notified top institutions.",
 "Tuition and non-refundable fees (limit ₹2 lakh a year in private institutions), ₹3,000 a month for living costs, ₹5,000 a year for books and a one-time ₹45,000 for a computer.",
 ["OBC, EBC or DNT student admitted to a full-time course in a notified institution","Family income up to ₹2.5 lakh a year","Limited by the number of places given to each institution"],
 dict(communities=["BC","BCM","MBC","DNC"],incomeMax=250000,notifiedInstitution=True),"2026-06-01","2026-12-11",N,docs=[INC,"Community certificate"],extra=["nsp-list"])
sch("st-national-scholarship","National Scholarship for Higher Education of ST Students (Top Class)","Ministry of Tribal Affairs","nsp-st","Support for ST students in identified premier institutions.",
 "Fees and allowances as set out in the guidelines.",
 ["ST student admitted to a graduate or postgraduate course in an institution notified by the Ministry","Family income up to ₹6 lakh a year"],
 dict(communities=["ST"],incomeMax=600000,notifiedInstitution=True),None,"2026-12-31",N,docs=[INC,"Community certificate"],extra=["nsp-list"])
sch("post-matric-disabilities","Post-Matric Scholarship for Students with Disabilities","Department of Empowerment of Persons with Disabilities","nsp-depd","Helps students with disabilities continue after Class 10, including degree courses.",
 "Fee reimbursement and allowances. 17,000 scholarships a year, half of them for female candidates.",
 ["Benchmark disability of 40% or more","Family income up to ₹2.5 lakh a year","Class 11 up to a recognised degree or postgraduate course"],
 dict(disability=True,incomeMax=250000),"2026-07-25","2026-12-31",N,docs=[INC,"Disability certificate"],extra=["nsp-list"])
sch("top-class-disabilities","Top Class Education for Students with Disabilities","Department of Empowerment of Persons with Disabilities","nsp-depd","Higher support for students with disabilities in notified institutions.",
 "Admission and tuition fees up to ₹1.90 lakh a year, plus ₹3,000 a month for hostel residents or ₹1,500 for day scholars, plus a special allowance of ₹2,000 a month. 300 scholarships.",
 ["Benchmark disability of 40% or more","Family income up to ₹8 lakh a year","Degree or postgraduate course in a notified institution"],
 dict(disability=True,incomeMax=800000,notifiedInstitution=True),None,"2026-12-31",N,docs=[INC,"Disability certificate"],extra=["nsp-list"])
D="https://dte.tn.gov.in/schemes-engineering-students"
sch("tn-first-graduate","First Graduate Tuition Fee Concession (Tamil Nadu)","Government of Tamil Nadu","dte-schemes","A tuition concession for the first person in a family to take a degree, when admitted through counselling.",
 "A yearly concession that depends on the college: ₹2,000 in government colleges; ₹25,000 in self-financing colleges (₹27,500 for accredited courses); ₹12,000–₹20,000 at Anna University.",
 ["First graduate in the family, with a certificate from the Headquarters Deputy Tahsildar","Admitted through TNEA counselling","Not available if a brother or sister already used it for a professional course"],
 dict(firstGraduate=True,tnea=True),None,None,D,mode="admission",docs=["First graduate certificate","Joint declaration by student and parent"],amount=25000,extra=["tnea-brochure"])
sch("tn-govt-school-75","7.5% Government School Quota – full fee support","Government of Tamil Nadu","tnea-brochure","Reserves seats in professional courses for government-school students and pays their fees.",
 "The state government pays tuition, hostel and development fees for students admitted under the quota.",
 ["Studied Classes 6 to 12 in Tamil Nadu government schools (corporation, municipal, Adi Dravidar and tribal welfare, Kallar reclamation, forest and other department schools are included)","Admitted under the 7.5% reservation in counselling"],
 dict(govtSchool=True,tnea=True),None,None,"https://www.tneaonline.org/",mode="admission",docs=["Proof of government school study from Class 6 to 12"])
sch("aicte-tfw","AICTE Tuition Fee Waiver (TFW)","AICTE, through TNEA","tnea-brochure","Waives tuition on a small number of extra seats in self-financing colleges.",
 "Full tuition waiver on up to 5% of approved seats in each course. Other fees must still be paid.",
 ["Parents' income below ₹8 lakh a year from all sources","B.E./B.Tech. in a self-financing college, or a self-supporting course in an aided college","You cannot change college or course after taking a TFW seat"],
 dict(incomeMax=800000,tnea=True),None,None,"https://www.tneaonline.org/",mode="admission",docs=["Income certificate"])
sch("tn-post-matric-sc-st","Post-Matric Scholarship for SC, SCA and ST students (Tamil Nadu)","Government of Tamil Nadu","dte-schemes","Pays fees for SC, SCA and ST students in professional courses.",
 "₹50,000 a year for non-accredited courses and ₹55,000 a year for accredited courses in self-financing colleges.",
 ["SC, SCA or ST student (SC/SCA converted Christians are included)","Parents' income below ₹2.5 lakh a year"],
 dict(communities=["SC","SCA","ST"],incomeMax=250000),None,None,"https://ssp.tn.gov.in/",mode="admission",docs=["Income certificate","Community certificate"],amount=50000,extra=["tnea-brochure"])
sch("pudhumai-penn","Pudhumai Penn (Moovalur Ramamirtham Ammaiyar Higher Education Assurance Scheme)","Social Welfare Department, Tamil Nadu","tn-pudhumai","Monthly support for girls from government schools who go on to higher education.",
 "₹1,000 a month, paid to your bank account until you finish your first degree, diploma or ITI course.",
 ["Girl who studied Classes 6 to 12 in government schools","First higher-education course in a recognised institution","Can be combined with other scholarships"],
 dict(gender="female",govtSchool=True),None,None,"https://www.tnsocialwelfare.tn.gov.in/en/specilisationswoman-welfare/pudhumai-penn",mode="ongoing",amount=12000)
sch("tamil-pudhalvan","Tamil Pudhalvan","Social Welfare Department, Tamil Nadu","tn-pudhalvan","Monthly support for boys from government and Tamil-medium aided schools who go on to higher education.",
 "₹1,000 a month, paid to your bank account until you finish your first degree, diploma or ITI course.",
 ["Boy who studied Classes 6 to 12 in government schools, or Tamil medium in government-aided schools","First higher-education course in a recognised institution","Can be combined with other scholarships"],
 dict(gender="male",govtSchool=True),None,None,"https://umis.tn.gov.in/",mode="ongoing",amount=12000)

EXAMS=[
dict(slug="tnea",name="Tamil Nadu Engineering Admissions (TNEA)",body="Directorate of Technical Education, Tamil Nadu",kind="Counselling (no entrance exam)",source="tnea-brochure",url="https://www.tneaonline.org/",cycle="2027",
 summary="Single-window counselling for B.E./B.Tech. seats in Tamil Nadu. Rank is based on Class 12 marks, not a separate exam.",
 eligibility=["Class 12 pass with Mathematics, Physics and Chemistry","Minimum average in the three subjects: 45% for General; 40% for BC, BCM, MBC and DNC; 40% for SC, SCA and ST","Tamil Nadu nativity rules apply – see the brochure"],
 pattern=["Rank mark out of 200 = Mathematics (100) + Physics (50) + Chemistry (50)","Marks from different boards are normalised"],syllabus=["No separate syllabus: prepare for your Class 12 board examinations"],
 syllabusUrl=None,fee="₹500 registration; ₹250 for SC, SCA and ST (2026 cycle)",events=[],note="The 2026 cycle has finished. Dates for 2027 had not been published when we checked. The rules shown are from the 2026 brochure and may change.",fields=["Engineering"]),
dict(slug="jee-main",name="JEE (Main)",body="National Testing Agency",kind="National entrance exam",source="jeemain-bulletin",url="https://jeemain.nta.nic.in/",cycle="2027",
 summary="For admission to NITs, IIITs and other centrally funded institutes, and the first step towards the IITs.",
 eligibility=["Passed Class 12 or equivalent in 2025 or 2026, or appearing in 2027","No age limit for the exam itself; institutes may set their own"],
 pattern=["Paper 1 (B.E./B.Tech.): 75 questions in 3 hours","Mathematics, Physics and Chemistry: 20 multiple-choice and 5 numerical questions each"],
 syllabus=["Mathematics","Physics","Chemistry","Paper 2A adds drawing and aptitude for B.Arch.; Paper 2B adds planning"],syllabusUrl="https://jeemain.nta.nic.in/document/syllabus/",
 fee="Paper 1, centres in India: General ₹1,000 (male) / ₹800 (female); EWS and OBC-NCL ₹900 / ₹800; SC, ST, PwD and third gender ₹500",
 events=[dict(label="Session 1 application",start="2026-10-24",end="2026-11-22",type="apply"),dict(label="Session 1 exam (20–24 and 28 January)",start="2027-01-20",end="2027-01-28",type="exam"),
  dict(label="Session 2 application",start="2027-01-05",end="2027-02-03",type="apply"),dict(label="Session 2 application with ₹500 late fee",start="2027-02-04",end="2027-02-07",type="late"),dict(label="Session 2 exam",start="2027-04-02",end="2027-04-07",type="exam")],note=None,fields=["Engineering","Architecture"]),
dict(slug="jee-advanced",name="JEE (Advanced)",body="IIT Delhi (2027)",kind="National entrance exam",source="jeeadv",url="https://jeeadv.ac.in/",cycle="2027",summary="The entrance exam for the IITs, open only to top performers in JEE (Main).",
 eligibility=["Among the top 2,50,000 in the B.E./B.Tech. paper of JEE (Main) 2027","Born on or after 1 October 2002 (five-year relaxation for SC, ST and PwD)","At most two attempts in two consecutive years","Class 12 in 2026 or 2027"],
 pattern=None,syllabus=["Physics","Chemistry","Mathematics"],syllabusUrl="https://jeeadv.ac.in/",fee=None,events=[dict(label="Exam",start="2027-05-23",end="2027-05-23",type="exam")],note=None,fields=["Engineering"]),
dict(slug="viteee",name="VITEEE",body="Vellore Institute of Technology",kind="University entrance exam",source="viteee",url="https://viteee.vit.ac.in/",cycle="2027",summary="Entrance exam for B.Tech. programmes in the VIT group.",
 eligibility=["Born on or after 1 July 2004","60% aggregate in Mathematics (or Biology), Physics and Chemistry, with at least 50% in Mathematics (or Biology) – relaxations are listed on the official page"],
 pattern=["100 questions in 2 hours","Mathematics or Biology 40, Physics 25, Chemistry 25, Aptitude 5, English 5"],syllabus=["Mathematics or Biology","Physics","Chemistry","Aptitude","English"],syllabusUrl="https://viteee.vit.ac.in/",fee="₹1,450",
 events=[dict(label="Exam (tentative)",start="2027-04-27",end="2027-05-02",type="exam")],note="Applications were open when we checked; the closing date was not confirmed.",fields=["Engineering"]),
dict(slug="nata",name="NATA",body="Council of Architecture",kind="National aptitude test",source="nata",url="https://www.nata.in/",cycle="2027",summary="Aptitude test in architecture for admission to B.Arch.",
 eligibility=None,pattern=None,syllabus=None,syllabusUrl="https://www.nata.in/",fee=None,events=[],note="The website says 2027 registration will commence soon. No dates had been published when we checked.",fields=["Architecture"]),
dict(slug="neet-ug",name="NEET (UG)",body="National Testing Agency",kind="National entrance exam",source="neet",url="https://neet.nta.nic.in/",cycle="2027",summary="National entrance test for undergraduate medical and related courses, including MBBS and BDS.",
 eligibility=None,pattern=None,syllabus=["Physics","Chemistry","Biology"],syllabusUrl="https://neet.nta.nic.in/",fee=None,events=[],note="No official 2027 dates were available when we checked.",fields=["Medicine and health"]),
dict(slug="cuet-ug",name="CUET (UG)",body="National Testing Agency",kind="National entrance exam",source="cuet",url="https://cuet.nta.nic.in/",cycle="2027",summary="Common test used by central and some other universities for undergraduate admission.",
 eligibility=None,pattern=None,syllabus=None,syllabusUrl="https://cuet.nta.nic.in/",fee=None,events=[],note="No official 2027 dates were available when we checked.",fields=["Arts, science and commerce"]),
dict(slug="clat",name="CLAT",body="Consortium of National Law Universities",kind="National entrance exam",source="clat",url="https://consortiumofnlus.ac.in/",cycle="2027",summary="Entrance test for five-year integrated law programmes at the National Law Universities.",
 eligibility=None,pattern=["2 hours, 2:00 p.m. to 4:00 p.m."],syllabus=None,syllabusUrl="https://consortiumofnlus.ac.in/",fee=None,
 events=[dict(label="Application",start="2026-08-03",end="2026-10-31",type="apply"),dict(label="Exam",start="2026-12-06",end="2026-12-06",type="exam")],note=None,fields=["Law"]),
]
