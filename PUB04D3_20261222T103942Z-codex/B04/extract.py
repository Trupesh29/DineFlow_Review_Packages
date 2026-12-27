import pathlib,json,hashlib,subprocess,os,io,re
from PIL import Image
R=pathlib.Path(r"F:\DineFlow"); O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D3_20261222T103942Z-codex"); B=O/"B04"
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((O/"SHA256_MANIFEST.json").read_text(encoding="utf-8"))
assert all((O/x["path"]).stat().st_size==x["bytes"] and sha(O/x["path"])==x["sha256"] for x in m["files"])
d=json.loads((O/"ASSIGNMENTS.json").read_text(encoding="utf-8"));v=d["baseline"]
def git(*a):
 e=dict(os.environ);e["GIT_OPTIONAL_LOCKS"]="0"
 return subprocess.run(["git",*a],cwd=R,env=e,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True).stdout
assert git("branch","--show-current").decode().strip()==v["branch"] and git("rev-parse","HEAD").decode().strip()==v["head"] and git("rev-parse","HEAD^{tree}").decode().strip()==v["tree"] and not git("status","--porcelain=v1","-uno","-z")
a=d["batches"]["B04"];assert len(a)==54
(B/"images").mkdir(exist_ok=False);(B/"tiles").mkdir(exist_ok=False)
for x in a:
 i=x["originalIndex"];p=B/"images"/f"png-{i:03d}-{x['blobId']}.png"
 b=git("cat-file","blob",x["blobId"]);assert hashlib.sha256(b).hexdigest()==x["sha256"]
 p.write_bytes(b)
 with Image.open(io.BytesIO(b)) as im:
  assert list(im.size)==x["dimensions"]
  if im.height>1300:
   step=1200;h=1300;y=0;j=0
   while y<im.height:
    end=min(y+h,im.height);q=B/"tiles"/f"png-{i:03d}-tile-{j:02d}-y{y}-{end}.png"
    im.crop((0,y,im.width,end)).save(q)
    if end==im.height:break
    y+=step;j+=1
print("extracted",len(a),"images",len(list((B/"tiles").glob("*.png"))),"overlapping tiles")



