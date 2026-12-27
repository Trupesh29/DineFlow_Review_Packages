import pathlib,json,hashlib,re,subprocess,os
ROOT=pathlib.Path(r"F:\DineFlow");OUT=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
bases=[
("PUB04",pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04_20261222T094621Z\EVIDENCE_INDEX.json")),
("PrePublication",pathlib.Path(r"F:\DineFlow-Review-Packages\PrePublication_20261222T093734Z\EVIDENCE_INDEX.json")),
("Codex",ROOT/"docs/milestones/M2H/INDEPENDENT_FINAL_ACCEPTANCE/20261222T084041Z-codex/EVIDENCE_INDEX.json"),
("Claude",ROOT/"docs/milestones/M2H/CLAUDE_AUTONOMOUS_RECOVERY/20261222T071513Z-claude/EVIDENCE_INDEX.json"),
("ControlledRiskHistorical",ROOT/"docs/milestones/M2H/CONTROLLED_RISK_ACCEPTANCE/20261221T073735Z-29f24c2c/EVIDENCE_INDEX.json")]
results=[]
for name,index in bases:
  obj=json.loads(index.read_text(encoding="utf-8-sig")); rows=obj.get("artifacts",obj.get("files",[]));bad=[]
  for row in rows:
    rel=pathlib.Path(row["path"])
    target=ROOT/rel if str(rel).replace("\\","/").startswith(("docs/","scripts/","apps/","packages/","infrastructure/")) else index.parent/rel
    try:b=target.read_bytes()
    except Exception:bad.append({"path":row["path"],"reason":"missing"});continue
    if len(b)!=row["bytes"] or hashlib.sha256(b).hexdigest().lower()!=row["sha256"].lower():bad.append({"path":row["path"],"reason":"byte_or_sha256_mismatch"})
  results.append({"name":name,"index":str(index),"entryCount":len(rows),"valid":len(rows)-len(bad),"bad":bad})
(OUT/"INDEX_VALIDATION.json").write_text(json.dumps(results,indent=2)+"\n",encoding="utf-8")
paths=["README.md","docs/README.md","docs/planning/M2/README.md","docs/planning/M2/M2_IMPLEMENTATION_PLAN.md","docs/milestones/M2H/README.md","docs/milestones/M2H/M2H_FOUNDATION_FREEZE.md","docs/milestones/M2H/M2_TECHNICAL_DEBT_REGISTER.md","docs/milestones/M2H/PRE_M3_PUBLICATION_AUDIT.md"]
links=[]
for rel in paths:
 p=ROOT/rel
 for raw in re.findall(r"\[[^\]]+\]\(([^)]+)\)",p.read_text(encoding="utf-8")):
  if "://" in raw or raw.startswith("#"):continue
  dest=(p.parent/raw.split("#")[0]).resolve()
  exists=dest.exists()
  under=dest.is_relative_to(ROOT)
  tracked=False
  if exists and under:
   sub=str(dest.relative_to(ROOT)).replace("\\","/")
   tracked=(subprocess.run(["git","ls-files","--",sub + ("/" if dest.is_dir() else "")],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"}).stdout != b"")
  links.append({"source":rel,"target":raw,"existsLocally":exists,"trackedFile":tracked,"localOnly":exists and under and not tracked})
(OUT/"LINK_VALIDATION.json").write_text(json.dumps(links,indent=2)+"\n",encoding="utf-8")
print(json.dumps({"indexes":[{"name":r["name"],"valid":r["valid"],"count":r["entryCount"],"bad":len(r["bad"])} for r in results],"links":{"count":len(links),"missing":sum(not x["existsLocally"] for x in links),"localOnly":sum(x["localOnly"] for x in links)}}))


