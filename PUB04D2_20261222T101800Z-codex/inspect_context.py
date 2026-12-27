import json,subprocess,os,re,pathlib
old=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
rows=json.loads((old/"GENERIC_MATCH_CLASSIFICATION.json").read_text())
wanted=[];seen=set()
for x in rows:
 if (x["path"],x["line"]) not in seen:
  seen.add((x["path"],x["line"]));wanted.append(x)
pat=re.compile(r"(?:'[^']*'|\"[^\"]*\")")
for x in wanted:
 b=subprocess.run(["git","cat-file","blob",x["oid"]],cwd=r"F:\DineFlow",env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"},capture_output=True,check=True).stdout
 lines=b.decode("utf-8","replace").splitlines()
 print("FILE",x["path"],"OID",x["oid"][:8],"LINE",x["line"])
 for n in range(max(1,x["line"]-3),min(len(lines),x["line"]+3)+1):
  s=lines[n-1]
  s=pat.sub("[LITERAL]",s)
  s=re.sub(re.escape(chr(96))+r".*?"+re.escape(chr(96)),"[LITERAL]",s)
  s=re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+","[EMAIL]",s)
  print(n,s[:200])

