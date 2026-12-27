import json,subprocess,pathlib,os
out=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
mapping=json.loads((out/"IMAGE_CONTACT_MAP.json").read_text())
selected=[18,20,26,47,69,119,156,160,237,334,351,359]
target=out/"selected-fullres";target.mkdir(exist_ok=True)
for x in mapping:
 if x["type"]=="png" and x["index"] in selected:
  r=subprocess.run(["git","cat-file","blob",x["oid"]],cwd=r"F:\DineFlow",env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"},capture_output=True,check=True)
  (target/f"png-{x['index']:03d}-{x['oid']}.png").write_bytes(r.stdout)
print("extracted",len(list(target.glob("*.png"))))
