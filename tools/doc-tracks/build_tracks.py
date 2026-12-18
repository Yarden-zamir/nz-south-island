import json, math, urllib.request, urllib.parse, time, os
geo=json.load(open("tracks_geo.json"))
cache=json.load(open("elev_nz8m.json")) if os.path.exists("elev_nz8m.json") else {}
def hav(a,b):
    R=6371000; la1,lo1=map(math.radians,a); la2,lo2=map(math.radians,b)
    d=math.sin((la2-la1)/2)**2+math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2
    return 2*R*math.asin(math.sqrt(d))
def chains(paths):
    ps=[[(p[1],p[0]) for p in path] for path in paths]; out=[]
    while ps:
        c=ps.pop(0); merged=True
        while merged:
            merged=False
            for i,q in enumerate(ps):
                for qq in (q,q[::-1]):
                    if hav(c[-1],qq[0])<1000: c=c+qq[1:]; ps.pop(i); merged=True; break
                    if hav(qq[-1],c[0])<1000: c=qq+c[1:]; ps.pop(i); merged=True; break
                if merged: break
        out.append(c)
    return out
def length(c): return sum(hav(c[i],c[i+1]) for i in range(len(c)-1))
def sample(c,step=150):
    pts=[c[0]]; acc=0
    for i in range(len(c)-1):
        a,b=c[i],c[i+1]; d=hav(a,b)
        if d==0: continue
        t=step-acc
        while t<d:
            f=t/d; pts.append((a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f)); t+=step
        acc=(acc+d)%step
    pts.append(c[-1]); return pts
def elev(key,pts):
    if key in cache and len(cache[key])==len(pts): return cache[key]
    out=[]
    for i in range(0,len(pts),100):
        chunk=pts[i:i+100]
        q="|".join(f"{p[0]:.5f},{p[1]:.5f}" for p in chunk)
        for attempt in range(20):
            try:
                r=json.load(urllib.request.urlopen("https://api.opentopodata.org/v1/nzdem8m?locations="+q,timeout=60))
                if r.get("status")!="OK": raise RuntimeError(r)
                break
            except Exception:
                time.sleep(5)
        else: raise RuntimeError("elevation failed")
        vals=[x["elevation"] for x in r["results"]]
        vals=[0.0 if v is None else v for v in vals]  # points just off the coast fall outside the land DEM; treat them as sea level
        out+=vals; time.sleep(1.1)
    cache[key]=out; json.dump(cache,open("elev_nz8m.json","w")); return out
res=[]
for f in geo["features"]:
    a=f["attributes"]; cs=chains(f["geometry"]["paths"]); cs.sort(key=length,reverse=True)
    main=cs[0]; s=sample(main); e=elev(str(a["OBJECTID"]),s)
    allE=list(e)
    for j,c in enumerate(cs[1:],1): allE+=elev(f'{a["OBJECTID"]}_{j}',sample(c))
    sm=[sum(e[max(0,i-1):i+2])/len(e[max(0,i-1):i+2]) for i in range(len(e))]
    if sm[0]>sm[-1]: main=main[::-1]; sm=sm[::-1]
    up=sum(max(0,sm[i+1]-sm[i]) for i in range(len(sm)-1)); dn=sum(max(0,sm[i]-sm[i+1]) for i in range(len(sm)-1))
    loop=hav(main[0],main[-1])<400
    res.append(dict(id=a["OBJECTID"],name=a["name"].strip(),difficulty=a["difficulty"],time=a["completionTime"],url=a["walkingAndTrampingWebPage"],img=a["introductionThumbnail"],intro=a["introduction"],
        km_doc=round(a["Shape__Length"]/1000,1),km_main=round(length(main)/1000,1),chains=len(cs),loop=loop,
        up=round(up/10)*10,down=round(dn/10)*10,minEl=round(min(allE)),maxEl=round(max(allE)),partial=length(main)<0.8*a["Shape__Length"],
        start=[round(main[0][0],5),round(main[0][1],5)],end=[round(main[-1][0],5),round(main[-1][1],5)],
        lines=[[[round(p[0],4),round(p[1],4)] for p in c] for c in cs],
        profile=[round(v) for v in sm[::max(1,len(sm)//60)]]))
    print(a["OBJECTID"],a["name"][:40],"ch",len(cs),"km",round(length(main)/1000,1),"/",round(a["Shape__Length"]/1000,1),"up",round(up),"max",round(max(allE)),"loop" if loop else "",flush=True)
json.dump(res,open("tracks.json","w"),ensure_ascii=False)
print("done",len(res))
