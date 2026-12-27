import pathlib,json,re,subprocess,os,collections
OLD=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
OUT=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex")
ROOT=pathlib.Path(r"F:\DineFlow")
hits=json.loads((OLD/"REDACTED_PATTERN_FINDINGS.json").read_text())
pat=re.compile(rb"(?im)\b(password|secret|token|api[_-]?key)\b\s*[:=]\s*[\"']?([A-Za-z0-9_./:+-]{12,})")
rows=[]
for x in hits:
 b=subprocess.run(["git","cat-file","blob",x["oid"]],cwd=ROOT,env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"},capture_output=True,check=True).stdout
 lines=b.splitlines()
 for m in pat.finditer(b):
  n=b[:m.start()].count(b"\n")+1;line=lines[n-1] if n<=len(lines) else b""
  val=m.group(2);lower=val.lower();path=x["path"]
  source="literal" if re.search(rb"\b(?:password|secret|token)\b\s*[:=]\s*['\"]",line,re.I) else "reference"
  if b"process.env." in val or b"env." in val or val in (b"DEMO_PASSWORD",b"sentinelValue"):
   cls="non-secret identifier/configuration"
   why="Source refers to an environment variable or test variable; no value is embedded at this occurrence."
  elif "auth.int.test.ts" in path and (b"toBe(401)" in b or b"toBe(429)" in b):
   cls="demonstrably synthetic fixture"
   why="Literal is inside authentication negative-control test that asserts rejection/rate limiting."
  elif "proxy-diagnostics.test.mjs" in path:
   cls="demonstrably synthetic fixture"
   why="Literal is emitted by a local diagnostic unit test into a temporary capture."
  elif "evidence-metadata.test.mjs" in path:
   cls="demonstrably synthetic fixture"
   why="Test sentinel is passed as an intentionally invalid metadata field."
  elif source=="reference":
   cls="non-secret identifier/configuration"
   why="Source expression references a variable, not a committed credential value."
  elif any(z in lower for z in (b"demo",b"test",b"fake",b"invalid",b"wrong",b"local",b"example",b"placeholder")):
   cls="demonstrably synthetic fixture"
   why="Committed literal has an explicit local/demo/test marker and occurs in an isolated probe or fixture."
  else:
   cls="unresolved"
   why="Committed fallback literal lacks a conclusive synthetic marker in this automated/context pass."
  rows.append({"redactedId":x["oid"][:12]+":"+str(n),"blobId":x["oid"],"path":path,"line":n,"key":m.group(1).decode().lower(),"sourceKind":source,"classification":cls,"rationale":why})
(OUT/"CREDENTIAL_CONTEXT_LEDGER.json").write_text(json.dumps({"candidateBlobs":len(hits),"occurrences":len(rows),"entries":rows},indent=2)+"\n",encoding="utf-8")
print(json.dumps({"blobs":len(hits),"occurrences":len(rows),"classes":dict(collections.Counter(y["classification"] for y in rows))}))
