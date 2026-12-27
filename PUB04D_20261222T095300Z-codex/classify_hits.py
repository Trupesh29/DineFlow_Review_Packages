import pathlib,json,subprocess,os,re,collections
out=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex");root=pathlib.Path(r"F:\DineFlow")
hits=json.loads((out/"REDACTED_PATTERN_FINDINGS.json").read_text())
pat=re.compile(rb"(?im)\b(password|secret|token|api[_-]?key)\b\s*[:=]\s*[\"']?([A-Za-z0-9_./:+-]{12,})")
results=[]
for x in hits:
 b=subprocess.run(["git","cat-file","blob",x["oid"]],cwd=root,env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"},capture_output=True,check=True).stdout
 for m in pat.finditer(b):
  val=m.group(2).lower()
  klass=("environment_or_variable" if val.startswith((b"process.env",b"test.",b"config.",b"fixture.",b"ctx.",b"actor.",b"session.")) else
         "local_test_literal" if any(q in val for q in (b"ramanam",b"local",b"example",b"demo",b"test",b"fake",b"placeholder")) else
         "unclassified")
  results.append({"oid":x["oid"],"path":x["path"],"line":b[:m.start()].count(b"\n")+1,"key":m.group(1).decode().lower(),"valueClass":klass,"valueBytes":len(m.group(2))})
(out/"GENERIC_MATCH_CLASSIFICATION.json").write_text(json.dumps(results,indent=2)+"\n",encoding="utf-8")
print(collections.Counter(x["valueClass"] for x in results))
