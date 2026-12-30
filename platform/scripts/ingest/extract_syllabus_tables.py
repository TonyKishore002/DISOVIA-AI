import pdfplumber,json,re,sys
from multiprocessing import Pool
def cl(x):return re.sub(r'\s+',' ',(x or '')).strip()
def one(i):
    out=[];sem=None
    try:
        with pdfplumber.open(f'src/syl/{i}.pdf') as pdf:
            for pg in pdf.pages[:12]:
                heads=[(w['top'],w['text']) for w in pg.extract_text_lines() if re.search(r'Semester\W+[IVX]+\b',w['text'],re.I)]
                hh=[(t,re.search(r'Semester\W+([IVX]+)\b',x,re.I)[1].upper()) for t,x in heads]
                for tb in pg.find_tables():
                    top=tb.bbox[1];c=[h for t,h in hh if t<=top+25]
                    if c:sem=c[-1]
                    for r in tb.extract():
                        r=[cl(x) for x in r]
                        out.append([sem,pg.page_number]+r)
    except Exception as e:return i,str(e)
    return i,out
if __name__=='__main__':
    ids=[x['i'] for x in json.load(open('src/syl.json',encoding='utf8')) if not x.get('err')]
    with Pool(6) as p:r=dict(p.map(one,ids))
    json.dump(r,open('src/syltab.json','w',encoding='utf8'),ensure_ascii=False)
    for x in r[6][:70]:print(x)
