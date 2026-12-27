import pathlib,json,hashlib,subprocess,os
OLD=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
OUT=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex")
ROOT=pathlib.Path(r"F:\DineFlow")
m=[x for x in json.loads((OLD/"IMAGE_CONTACT_MAP.json").read_text()) if x["type"]=="png"]
rec={x["oid"]:x for x in [json.loads(y) for y in (OLD/"PER_BLOB_PRIVACY_INVENTORY.jsonl").read_text(encoding="utf-8").splitlines()] if x["category"]=="png"}
emb={x["sha256"] for x in json.loads((OLD/"EMBEDDED_HTML_ASSETS.json").read_text())}
prior={18,20,26,47,69,119,156,160,237,334,351}
rows=[]
for x in m:
 r=rec[x["oid"]];i=x["index"]
 status="PRIOR_FULL_RES_VERIFIED" if i in prior else "PENDING_NATIVE"
 evidence=None
 if i in prior:
  files=list((OLD/"selected-fullres").glob(f"png-{i:03d}-*.png"))
  assert len(files)==1 and hashlib.sha256(files[0].read_bytes()).hexdigest()==r["sha256"]
  evidence=str(files[0])
 elif i==359:
  status="NEEDS_TILING"
 rows.append({"index":i,"blobId":x["oid"],"sha256":r["sha256"],"paths":r["allReachablePaths"],"dimensions":r["dimensions"],"atlasEmbeddedDuplicate":r["sha256"] in emb,"coverage":status,"qrStatus":"NOT_DETERMINED","redactedFinding":None,"disposition":"PENDING" if status!="PRIOR_FULL_RES_VERIFIED" else "NO_OBVIOUS_EXPOSURE_IN_PRIOR_FRAME","evidenceRef":evidence})
assert len(rows)==381 and len({x["blobId"] for x in rows})==381
(OUT/"PNG_PRIVACY_LEDGER.json").write_text(json.dumps({"totalUniquePngBlobs":381,"entries":rows},indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
target=OUT/"png-native-batch-000-024";target.mkdir(exist_ok=True)
for x in rows[:25]:
 i=x["index"];b=subprocess.run(["git","cat-file","blob",x["blobId"]],cwd=ROOT,env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"},capture_output=True,check=True).stdout
 assert hashlib.sha256(b).hexdigest()==x["sha256"]
 (target/f"png-{i:03d}-{x['blobId']}.png").write_bytes(b)
print(json.dumps({"ledger":len(rows),"priorFullRes":sum(x["coverage"]=="PRIOR_FULL_RES_VERIFIED" for x in rows),"atlasDuplicates":sum(x["atlasEmbeddedDuplicate"] for x in rows),"batchExtracted":len(list(target.glob("*.png")))}))
