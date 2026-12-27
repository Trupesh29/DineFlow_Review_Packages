import pathlib,json,hashlib,subprocess,os,math
R=pathlib.Path(r"F:\DineFlow")
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D3_20261222T103942Z-codex")
P=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
C=O/"CLAUDE_CONTINUATION_20261222T115037Z"
REVIEWER="Claude (claude-opus-5-5), independent continuation reviewer"
# Native-view tile limits: each tile must be displayable without any downscaling by the viewer.
MAXW=1100;MAXH=1500;MAXPX=1150000;OV=80
CLASSES=("CLEAR","DISCLOSED_OWNER_DECISION","BLOCKED","UNRESOLVED")
QRP=("NO_VISIBLE_QR","ICON_ONLY_NO_DATA_CODE","PLACEHOLDER_NOT_SCANNABLE","SCANNABLE_QR","UNCERTAIN")
QRS=("NO_QR_TO_DECODE","NO_SCANNABLE_QR","DECODED_SYNTHETIC","DECODED_SENSITIVE","UNRESOLVED")
def sha(p):
 h=hashlib.sha256()
 with open(p,"rb") as f:
  for c in iter(lambda:f.read(1<<20),b""):h.update(c)
 return h.hexdigest()
def git(*a,raw=False):
 e=dict(os.environ);e["GIT_OPTIONAL_LOCKS"]="0"
 b=subprocess.run(["git",*a],cwd=R,env=e,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True).stdout
 return b if raw else b.decode().strip()
def manifest_ok():
 m=json.loads((O/"SHA256_MANIFEST.json").read_text(encoding="utf-8"))
 assert all((O/x["path"]).stat().st_size==x["bytes"] and sha(O/x["path"])==x["sha256"] for x in m["files"]),"assignment manifest mismatch"
 return m["files"][0]["sha256"]
def assignments():return json.loads((O/"ASSIGNMENTS.json").read_text(encoding="utf-8"))
def candidate_ok():
 v=assignments()["baseline"]
 got=(git("branch","--show-current"),git("rev-parse","HEAD"),git("rev-parse","HEAD^{tree}"),git("rev-parse","HEAD^"),git("rev-parse","HEAD^^{tree}"),git("remote","get-url","origin"),git("rev-parse","refs/remotes/origin/main"))
 exp=(v["branch"],v["head"],v["tree"],v["acceptedParent"],v["acceptedParentTree"],v["origin"],v["remoteMain"])
 assert got==exp,("candidate mismatch",got)
 assert not git("status","--porcelain=v1","-uno"),"tracked/staged not clean"
 return v
def tags_ok():
 tags=json.loads((P/"TAG_REF_LEDGER.json").read_text(encoding="utf-8"));assert len(tags)==10
 for t in tags:
  n="refs/tags/"+t["tag"]
  assert git("rev-parse",n)==t["object"] and git("rev-parse",n+"^{}")==t["peeledCommit"] and git("cat-file","-t",t["object"])=="tag",t["tag"]
 assert len(git("tag","--list").split())==10
 return 10
def untracked_ok():
 inv=json.loads((P/"UNTRACKED_HASH_INVENTORY.json").read_text(encoding="utf-8"))
 raw=git("ls-files","--others","--exclude-standard","-z",raw=True);paths={p.decode() for p in raw.split(b"\0") if p}
 assert paths=={x["path"] for x in inv} and len(paths)==1118
 for x in inv:
  f=R/x["path"];assert f.stat().st_size==x["bytes"] and sha(f)==x["sha256"],x["path"]
 return 1118
def tile_grid(w,h):
 """Overlapping tiles small enough for native-resolution viewing. Returns [] when the full frame already fits."""
 if w<=MAXW and h<=MAXH and w*h<=MAXPX:return []
 nc=1 if w<=MAXW else math.ceil((w-OV)/(MAXW-OV))
 tw=w if nc==1 else math.ceil((w+(nc-1)*OV)/nc)
 maxh=min(MAXH,MAXPX//tw)
 nr=1 if h<=maxh else math.ceil((h-OV)/(maxh-OV))
 th=h if nr==1 else math.ceil((h+(nr-1)*OV)/nr)
 xs=[0] if nc==1 else [round(k*(w-tw)/(nc-1)) for k in range(nc)]
 ys=[0] if nr==1 else [round(k*(h-th)/(nr-1)) for k in range(nr)]
 out=[]
 for y in ys:
  for x in xs:out.append((x,min(x+tw,w),y,min(y+th,h)))
 return out
