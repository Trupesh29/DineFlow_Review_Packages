import pathlib,re,json,subprocess,os
ROOT=pathlib.Path(r"F:\DineFlow");OLD=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex");OUT=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex")
hits=json.loads((OLD/"REDACTED_PATTERN_FINDINGS.json").read_text())
sources=[x for x in hits if any(y in x["path"] for y in ("stale-close","probe-cashier","probe-cross","realtime-auth"))]
references=b"\n".join((ROOT/x).read_bytes() for x in [".env.example"] if (ROOT/x).exists())
rows=[]
for x in sources:
 b=subprocess.run(["git","cat-file","blob",x["oid"]],cwd=ROOT,env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"},capture_output=True,check=True).stdout
 for m in re.finditer(rb"(?:DEMO_STAFF_PASSWORD|DEMO_PASSWORD)[^\r\n]{0,80}?\|\|\s*['\"]([^'\"]+)['\"]",b):
  value=m.group(1);low=value.lower()
  rows.append({"blobId":x["oid"],"path":x["path"],"line":b[:m.start()].count(b"\n")+1,"literalBytes":len(value),"inEnvExample":value in references,"hasExplicitDemoOrTestMarker":any(q in low for q in (b"demo",b"test",b"local",b"fake",b"example"))})
(OUT/"FALLBACK_LITERAL_CHECK.json").write_text(json.dumps(rows,indent=2)+"\n",encoding="utf-8")
print(json.dumps({"count":len(rows),"inEnvExample":sum(x["inEnvExample"] for x in rows),"marked":sum(x["hasExplicitDemoOrTestMarker"] for x in rows)}))
