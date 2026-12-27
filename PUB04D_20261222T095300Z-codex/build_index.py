import pathlib,hashlib,json,datetime
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
index=O/"EVIDENCE_INDEX.json"
rows=[]
for p in sorted(O.rglob("*")):
 if p.is_file() and p!=index:
  b=p.read_bytes()
  rows.append({"path":p.relative_to(O).as_posix(),"bytes":len(b),"sha256":hashlib.sha256(b).hexdigest()})
obj={"schemaVersion":1,"generatedAtUtc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"verdict":"INCOMPLETE — ESSENTIAL REVIEW NOT PERFORMED — NOT PUSHED","selfExcluded":True,"artifactCount":len(rows),"artifacts":rows}
index.write_text(json.dumps(obj,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
bad=[]
for x in json.loads(index.read_text(encoding="utf-8"))["artifacts"]:
 p=O/x["path"];b=p.read_bytes()
 if len(b)!=x["bytes"] or hashlib.sha256(b).hexdigest()!=x["sha256"]:bad.append(x["path"])
print(json.dumps({"indexEntries":len(rows),"verified":len(rows)-len(bad),"bad":len(bad),"indexSha256":hashlib.sha256(index.read_bytes()).hexdigest()}))
