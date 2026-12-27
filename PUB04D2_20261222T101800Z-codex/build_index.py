import pathlib,hashlib,json,datetime
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex")
def sha(p):
 h=hashlib.sha256()
 with p.open("rb") as f:
  for b in iter(lambda:f.read(1048576),b""):h.update(b)
 return h.hexdigest()
files=sorted((p for p in O.rglob("*") if p.is_file() and p.name!="EVIDENCE_INDEX.json"),key=lambda x:x.relative_to(O).as_posix())
d={"schemaVersion":1,"generatedAtUtc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"verdict":"INCOMPLETE — NOT PUSHED","selfExcluded":True,"artifactCount":len(files),"artifacts":[{"path":p.relative_to(O).as_posix(),"bytes":p.stat().st_size,"sha256":sha(p)} for p in files]}
(O/"EVIDENCE_INDEX.json").write_text(json.dumps(d,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
v=json.loads((O/"EVIDENCE_INDEX.json").read_text(encoding="utf-8"))
bad=[x["path"] for x in v["artifacts"] if not (O/x["path"]).is_file() or (O/x["path"]).stat().st_size!=x["bytes"] or sha(O/x["path"])!=x["sha256"]]
assert len(v["artifacts"])==v["artifactCount"] and not bad
print("indexed",len(files),"validated",len(files),"failures",len(bad))

