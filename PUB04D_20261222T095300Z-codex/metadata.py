import pathlib,subprocess,os,re,json,hashlib
root=pathlib.Path(r"F:\DineFlow");out=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"}
tags=["m1-foundation-verified","m2b-verified","m2c-verified","m2d-verified","r03-verified","m2e-verified","m2f-verified","m2g-verified","m2h-verified","m2-verified"]
ledger=[];tag_email_hashes=set();private_key=re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----");token=re.compile(rb"(?:ghp_|github_pat_|AKIA|sk-)[A-Za-z0-9_-]{16,}")
for t in tags:
 obj=subprocess.run(["git","rev-parse",t],cwd=root,env=env,capture_output=True,check=True).stdout.decode().strip()
 peeled=subprocess.run(["git","rev-parse",t+"^{}"],cwd=root,env=env,capture_output=True,check=True).stdout.decode().strip()
 raw=subprocess.run(["git","cat-file","-p",t],cwd=root,env=env,capture_output=True,check=True).stdout
 lines=raw.splitlines();tagger=next((x for x in lines if x.startswith(b"tagger ")),b"")
 match=re.search(rb"<([^>]+)>",tagger)
 if match:tag_email_hashes.add(hashlib.sha256(match.group(1)).hexdigest())
 ledger.append({"tag":t,"type":"annotated","object":obj,"peeledCommit":peeled,"tagObjectByteCount":len(raw),"highConfidenceSecretPattern":bool(private_key.search(raw) or token.search(raw))})
(out/"TAG_REF_LEDGER.json").write_text(json.dumps(ledger,indent=2)+"\n",encoding="utf-8")
rows=[json.loads(x) for x in (out/"PER_BLOB_PRIVACY_INVENTORY.jsonl").read_text(encoding="utf-8").splitlines()]
email_re=re.compile(rb"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
win_re=re.compile(rb"\b[A-Za-z]:\\[^\s\"']+")
email_count=0;win_count=0
for x in rows:
 if x["category"] in ("text","visual_atlas_html","nul_text_scanned"):
  b=subprocess.run(["git","cat-file","blob",x["oid"]],cwd=root,env=env,capture_output=True,check=True).stdout
  email_count+=bool(email_re.search(b));win_count+=bool(win_re.search(b))
summary={"tagCount":len(ledger),"distinctTaggerEmailHashes":len(tag_email_hashes),"tagObjectSecretHits":sum(x["highConfidenceSecretPattern"] for x in ledger),"reachableTextBlobsContainingEmailSyntax":email_count,"reachableTextBlobsContainingWindowsPathSyntax":win_count}
(out/"TEXT_AND_TAG_METADATA_SUMMARY.json").write_text(json.dumps(summary,indent=2)+"\n",encoding="utf-8")
print(json.dumps(summary))
