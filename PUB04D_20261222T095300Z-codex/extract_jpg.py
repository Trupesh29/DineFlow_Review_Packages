import json,subprocess,pathlib,os
out=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
mapping=json.loads((out/"IMAGE_CONTACT_MAP.json").read_text())
target=out/"jpg-fullres";target.mkdir(exist_ok=True)
for x in mapping:
 if x["type"]=="jpg":
  b=subprocess.run(["git","cat-file","blob",x["oid"]],cwd=r"F:\DineFlow",env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"},capture_output=True,check=True).stdout
  (target/f"jpg-{x['index']:03d}-{x['oid']}.jpg").write_bytes(b)
print("extracted",len(list(target.glob("*.jpg"))))
