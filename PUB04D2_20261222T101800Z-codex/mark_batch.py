import json,pathlib,hashlib
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex")
p=O/"PNG_PRIVACY_LEDGER.json";v=json.loads(p.read_text(encoding="utf-8"))
for x in v["entries"]:
 i=x["index"]
 if 25<=i<=49:
  files=list((O/"png-native-batch-025-049").glob(f"png-{i:03d}-*.png"))
  assert len(files)==1 and hashlib.sha256(files[0].read_bytes()).hexdigest()==x["sha256"]
  x["coverage"]="CURRENT_NATIVE_REVIEWED"
  x["qrStatus"]="NO_VISIBLE_QR"
  x["redactedFinding"]="Readable restaurant UI or historical illustrative design only; any staff display name corresponds to the committed demo fixture. No visible contact detail, credential, token, browser URL or unrelated desktop material."
  x["disposition"]="NO_OBVIOUS_EXPOSURE_IN_REVIEWED_FRAME"
  x["evidenceRef"]=str(files[0])
p.write_text(json.dumps(v,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
print("currentReviewed",sum(x["coverage"]=="CURRENT_NATIVE_REVIEWED" for x in v["entries"]),"priorReviewed",sum(x["coverage"]=="PRIOR_FULL_RES_VERIFIED" for x in v["entries"]))

