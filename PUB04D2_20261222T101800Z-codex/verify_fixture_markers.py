import json,pathlib,subprocess,os,re
OLD=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
hits=json.loads((OLD/"REDACTED_PATTERN_FINDINGS.json").read_text())
for x in hits:
 if not any(t in x["path"] for t in ("auth.int.test.ts","evidence-metadata.test.mjs","realtime-auth-revocation-race")):continue
 b=subprocess.run(["git","cat-file","blob",x["oid"]],cwd=r"F:\DineFlow",env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"},capture_output=True,check=True).stdout
 if "auth.int.test.ts" in x["path"]:
  vals=re.findall(rb"\bpassword\s*:\s*['\"]([^'\"]+)['\"]",b)
  marker=sum(any(t in v.lower() for t in (b"wrong",b"invalid",b"fake",b"test",b"demo",b"local")) for v in vals)
  print("auth",x["oid"][:8],"literalCount",len(vals),"syntheticMarkerCount",marker)
 elif "evidence-metadata" in x["path"]:
  m=re.search(rb"const sentinelValue\s*=\s*['\"]([^'\"]+)['\"]",b)
  print("metadata",x["oid"][:8],"sentinelLiteral",bool(m),"syntheticMarker",bool(m and any(t in m.group(1).lower() for t in (b"sentinel",b"test",b"fake",b"demo"))))
 else:
  m=re.search(rb"const DEMO_PASSWORD\s*=\s*([^;\r\n]+)",b)
  rhs=m.group(1).strip() if m else b""
  print("realtime",x["oid"][:8],"definitionFound",bool(m),"envReference",b"process.env" in rhs,"literalFallback",b"||" in rhs or b"??" in rhs)
