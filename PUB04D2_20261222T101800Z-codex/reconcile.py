import hashlib,json,pathlib,subprocess,datetime,sys
R=pathlib.Path(r"F:\DineFlow")
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex")
P=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
def run(*args):
 p=subprocess.run(["git",*args],cwd=R,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True)
 return p.stdout
def sha(p):
 h=hashlib.sha256()
 with open(p,"rb") as f:
  for b in iter(lambda:f.read(1024*1024),b""):h.update(b)
 return h.hexdigest()
idx=json.loads((P/"EVIDENCE_INDEX.json").read_text(encoding="utf-8"))
bad=[]
for x in idx["artifacts"]:
 f=P/x["path"]
 if not f.is_file() or f.stat().st_size!=x["bytes"] or sha(f)!=x["sha256"]:bad.append(x["path"])
prev={x["path"]:x for x in json.loads((P/"UNTRACKED_HASH_INVENTORY.json").read_text(encoding="utf-8"))}
untracked=[x.decode() for x in run("ls-files","--others","--exclude-standard","-z").split(b"\0") if x]
missing=sorted(set(prev)-set(untracked)); added=sorted(set(untracked)-set(prev))
changed=[]
for x in untracked:
 if x in prev:
  f=R/x
  if f.stat().st_size!=prev[x]["bytes"] or sha(f)!=prev[x]["sha256"]:changed.append(x)
tags=json.loads((P/"TAG_REF_LEDGER.json").read_text(encoding="utf-8"))
tagrows=[]
for t in tags:
 n=t["tag"]; obj=run("rev-parse",f"refs/tags/{n}").decode().strip(); peel=run("rev-parse",f"refs/tags/{n}^{{}}").decode().strip()
 tagrows.append({"tag":n,"object":obj,"peeledCommit":peel,"matchesPrior":obj==t["object"] and peel==t["peeledCommit"]})
d={"atUtc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"branch":run("branch","--show-current").decode().strip(),"head":run("rev-parse","HEAD").decode().strip(),"tree":run("rev-parse","HEAD^{tree}").decode().strip(),"parent":run("rev-parse","HEAD^").decode().strip(),"parentTree":run("show","-s","--format=%T","HEAD^").decode().strip(),"trackedStagedPorcelainCount":len([x for x in run("status","--porcelain=v1","-uno","-z").split(b"\0") if x]),"untrackedCount":len(untracked),"untrackedBaselineCount":len(prev),"untrackedMissing":missing,"untrackedAdded":added,"untrackedChanged":changed,"priorPackageIndexed":idx["artifactCount"],"priorPackageHashFailures":bad,"tags":tagrows}

(O/"LOCAL_RECONCILIATION.json").write_text(json.dumps(d,indent=2)+"\n",encoding="utf-8")
print(json.dumps({k:v for k,v in d.items() if k!="tags"},indent=2))
print("tagsMatched",sum(x["matchesPrior"] for x in tagrows),"/",len(tagrows))


