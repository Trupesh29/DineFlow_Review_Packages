import pathlib,json,hashlib,subprocess,os,io
from PIL import Image
R=pathlib.Path(r"F:\DineFlow");O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D3_20261222T103942Z-codex");B=O/"B01"
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((O/"SHA256_MANIFEST.json").read_text(encoding="utf-8"))
for x in m["files"]:
 p=O/x["path"];assert p.stat().st_size==x["bytes"] and sha(p)==x["sha256"]
d=json.loads((O/"ASSIGNMENTS.json").read_text(encoding="utf-8"))
def git(*a):
 e=dict(os.environ);e["GIT_OPTIONAL_LOCKS"]="0"
 return subprocess.run(["git",*a],cwd=R,env=e,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True).stdout
v=d["baseline"]
assert git("branch","--show-current").decode().strip()==v["branch"]
assert git("rev-parse","HEAD").decode().strip()==v["head"]
assert git("rev-parse","HEAD^{tree}").decode().strip()==v["tree"]
assert not git("status","--porcelain=v1","-uno","-z")
p=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex\UNTRACKED_HASH_INVENTORY.json")
prior={x["path"]:x for x in json.loads(p.read_text(encoding="utf-8"))}
names=[x.decode() for x in git("ls-files","--others","--exclude-standard","-z").split(b"\0") if x]
assert len(names)==len(prior)==1118 and set(names)==set(prior)
for n in names:
 f=R/n;assert f.stat().st_size==prior[n]["bytes"] and sha(f)==prior[n]["sha256"],n
img=B/"images";tiles=B/"tiles";img.mkdir(exist_ok=True);tiles.mkdir(exist_ok=True)
for x in d["batches"]["B01"]:
 i=x["originalIndex"];oid=x["blobId"];p=img/f"png-{i:03d}-{oid}.png"
 b=git("cat-file","blob",oid)
 assert hashlib.sha256(b).hexdigest()==x["sha256"]
 if p.exists(): assert sha(p)==x["sha256"]
 else: p.write_bytes(b)
 with Image.open(io.BytesIO(b)) as im:
  assert list(im.size)==x["dimensions"]
  if im.height>1300:
   step=900;h=1000;y=0;j=0
   while y<im.height:
    end=min(y+h,im.height);q=tiles/f"png-{i:03d}-tile-{j:02d}-y{y}-{end}.png"
    if not q.exists():im.crop((0,y,im.width,end)).save(q)
    if end==im.height:break
    y+=step;j+=1
print("B01 verified and extracted",len(d["batches"]["B01"]),"images",len(list(tiles.glob("*.png"))),"tiles")

