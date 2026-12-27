"""Write EVIDENCE_INDEX.json for a directory: every file (recursively) with bytes and SHA-256; never overwrites.
usage: index.py <dir> <label>"""
import sys,json,os,datetime,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from common import sha
D=pathlib.Path(sys.argv[1]);out=D/"EVIDENCE_INDEX.json";assert not out.exists()
files=[]
for p in sorted(D.rglob("*")):
 if p.is_file() and p!=out and "__pycache__" not in p.parts and not p.name.endswith(".tmp"):
  files.append({"path":str(p.relative_to(D)).replace("\\","/"),"bytes":p.stat().st_size,"sha256":sha(p)})
d={"batchId" if sys.argv[2].startswith("B0") else "label":sys.argv[2],"selfExcluded":True,"artifactCount":len(files),"files":files,"indexedAtUtc":datetime.datetime.now(datetime.timezone.utc).isoformat()}
t=out.with_suffix(".json.tmp");t.write_text(json.dumps(d,indent=2)+"\n",encoding="utf-8");os.replace(t,out)
# immediate re-validation by actual bytes
ok=sum(1 for f in files if (D/f["path"]).stat().st_size==f["bytes"] and sha(D/f["path"])==f["sha256"])
print(json.dumps({"dir":str(D),"artifactCount":len(files),"revalidated":ok,"indexSha256":sha(out)}))
