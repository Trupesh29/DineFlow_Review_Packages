import os, subprocess, json, hashlib, re, io, collections, pathlib
from PIL import Image, ImageOps, ImageDraw
ROOT=pathlib.Path(r"F:\DineFlow")
OUT=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
os.chdir(ROOT)
ENV={**os.environ,"GIT_OPTIONAL_LOCKS":"0"}
TAGS=["m1-foundation-verified","m2b-verified","m2c-verified","m2d-verified","r03-verified","m2e-verified","m2f-verified","m2g-verified","m2h-verified","m2-verified"]
def git(*args, input=None):
    r=subprocess.run(["git",*args],input=input,stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=ENV,check=True)
    return r.stdout
def sha(b): return hashlib.sha256(b).hexdigest()
def write(name,obj):
    (OUT/name).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
raw=git("rev-list","--objects","HEAD",*TAGS)
named={}
for line in raw.splitlines():
    oid,_,path=line.partition(b" ")
    named[oid.decode()]=path.decode("utf-8","replace")
ids=list(named)
checks=git("cat-file","--batch-check=%(objectname) %(objecttype) %(objectsize)",input=("\n".join(ids)+"\n").encode())
meta={}
for line in checks.splitlines():
    oid,kind,size=line.decode().split()
    meta[oid]=(kind,int(size))
blobs=[oid for oid in ids if meta[oid][0]=="blob"]
batch=git("cat-file","--batch",input=("\n".join(blobs)+"\n").encode())
off=0; data={}
for oid in blobs:
    end=batch.index(b"\n",off); h=batch[off:end].decode(); off=end+1
    got,kind,size=h.split(); size=int(size)
    assert got==oid and kind=="blob"
    b=batch[off:off+size]; off+=size+1
    data[oid]=b
assert off==len(batch)
rules={
  "private_key":re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
  "github_token":re.compile(rb"\b(?:ghp_|gho_|ghu_|ghs_|ghr_|github_pat_)[A-Za-z0-9_]{12,}"),
  "aws_access_key":re.compile(rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
  "openai_key":re.compile(rb"\bsk-[A-Za-z0-9_-]{20,}"),
  "lfs_pointer":re.compile(rb"version https://git-lfs.github.com/spec/v1"),
  "credential_assignment":re.compile(rb"(?im)\b(?:password|secret|token|api[_-]?key)\b\s*[:=]\s*[\"']?[A-Za-z0-9_./:+-]{12,}"),
}
records=[]; hits=[]; categories=collections.Counter(); extcounts=collections.Counter(); sizes=collections.Counter(); images=[]; pdfs=[]
for oid in blobs:
    b=data[oid]; path=named[oid]; ext=pathlib.PurePosixPath(path).suffix.lower()
    typ="text"
    if b.startswith(b"\x89PNG\r\n\x1a\n"): typ="png"
    elif b.startswith(b"\xff\xd8\xff"): typ="jpg"
    elif b.startswith(b"%PDF-"): typ="pdf"
    elif b"\0" in b: typ="nul_text_or_binary"
    category=typ
    if typ=="text" and path=="docs/design/visual-atlas.html":category="visual_atlas_html"
    if typ=="nul_text_or_binary" and ext in (".log",".mjs"):category="nul_text_scanned"
    findings=[k for k,p in rules.items() if p.search(b)]
    if findings: hits.append({"oid":oid,"path":path,"rules":findings})
    rec={"oid":oid,"path":path,"bytes":len(b),"sha256":sha(b),"category":category,"inspection":"byte_signature+metadata+redacted_pattern_scan","rules":findings}
    if typ in ("png","jpg"):
        try:
            im=Image.open(io.BytesIO(b)); rec["dimensions"]=list(im.size)
            rec["imageMetadataKeys"]=sorted(im.info.keys())
            rec["inspection"]="decoded_image+metadata+contact_sheet_triage"
            images.append((oid,path,im.copy()))
        except Exception as e: rec["imageDecodeError"]=type(e).__name__
    if typ=="pdf":
        target=OUT/"extracted"/(oid+".pdf"); target.parent.mkdir(exist_ok=True)
        target.write_bytes(b); pdfs.append({"oid":oid,"path":path,"extracted":str(target),"bytes":len(b)})
        rec["inspection"]="signature+extracted_for_all_page_render"
    categories[category]+=1; extcounts[ext]+=1; sizes[category]+=len(b)
    records.append(rec)
with (OUT/"PER_BLOB_PRIVACY_INVENTORY.jsonl").open("w",encoding="utf-8") as f:
    for x in records:f.write(json.dumps(x,ensure_ascii=False)+"\n")
write("REDACTED_PATTERN_FINDINGS.json",hits)
write("PDF_INVENTORY.json",pdfs)
image_map=[]
for typ in ("png","jpg"):
    group=[x for x in images if pathlib.PurePosixPath(x[1]).suffix.lower() in ((".png",) if typ=="png" else (".jpg",".jpeg"))]
    group.sort(key=lambda x:x[1])
    for start in range(0,len(group),48):
        subset=group[start:start+48]
        sheet=Image.new("RGB",(160*8,120*6),"white"); d=ImageDraw.Draw(sheet)
        for local,(oid,path,im) in enumerate(subset):
            idx=start+local
            tile=ImageOps.contain(im.convert("RGB"),(156,96))
            x=(local%8)*160+(160-tile.width)//2;y=(local//8)*120
            sheet.paste(tile,(x,y))
            d.text(((local%8)*160+3,y+98),f"{typ.upper()} {idx:03d}",fill="black")
            image_map.append({"type":typ,"index":idx,"oid":oid,"path":path,"contactSheet":f"contact-{typ}-{start//48+1:02d}.jpg"})
        sheet.save(OUT/f"contact-{typ}-{start//48+1:02d}.jpg",quality=88)
write("IMAGE_CONTACT_MAP.json",image_map)
untracked=git("ls-files","--others","--exclude-standard","-z").split(b"\0")
untracked=[x for x in untracked if x]
u=[];fail=[]
for rawpath in untracked:
    path=rawpath.decode("utf-8","replace")
    try:
        b=(ROOT/path).read_bytes()
        u.append({"path":path,"bytes":len(b),"sha256":sha(b)})
    except Exception as e:fail.append({"path":path,"error":type(e).__name__})
write("UNTRACKED_HASH_INVENTORY.json",u)
write("UNTRACKED_HASH_FAILURES.json",fail)
msg=git("log","--format=%H%x00%an%x00%ae%x00%s","HEAD",*TAGS)
authors=set(); msg_hits=[]; commits=0
for line in msg.splitlines():
    fields=line.decode("utf-8","replace").split("\0")
    if len(fields)<4:continue
    commits+=1;authors.add(sha(fields[2].encode()))
    text=(fields[1]+" "+fields[2]+" "+fields[3]).encode()
    found=[k for k,p in rules.items() if p.search(text)]
    if found:msg_hits.append({"commit":fields[0],"rules":found})
write("COMMIT_METADATA_SCAN.json",{"commitCount":commits,"distinctAuthorEmailHashes":sorted(authors),"redactedRuleHits":msg_hits})
write("OBJECT_SCAN_SUMMARY.json",{"allObjectCount":len(ids),"blobCount":len(blobs),"uniqueBlobBytes":sum(len(data[x]) for x in blobs),"largestBlobBytes":max(len(data[x]) for x in blobs),"largestBlobPath":max(blobs,key=lambda x:len(data[x])) and named[max(blobs,key=lambda x:len(data[x]))],"categories":dict(categories),"categoryBytes":dict(sizes),"extensions":dict(extcounts),"patternHitCount":len(hits),"imageCount":len(images),"pdfCount":len(pdfs),"untrackedCount":len(u),"untrackedHashFailures":len(fail)})
print(json.dumps({"blobCount":len(blobs),"categories":dict(categories),"imageCount":len(images),"pdfCount":len(pdfs),"untrackedCount":len(u),"untrackedHashFailures":len(fail),"patternHitCount":len(hits)}))
