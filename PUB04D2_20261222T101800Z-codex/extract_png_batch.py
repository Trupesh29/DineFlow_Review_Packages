import json,pathlib,hashlib,subprocess,os,sys
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex");ROOT=pathlib.Path(r"F:\DineFlow")
start=int(sys.argv[1]);end=int(sys.argv[2])
rows=json.loads((O/"PNG_PRIVACY_LEDGER.json").read_text())["entries"]
target=O/f"png-native-batch-{start:03d}-{end:03d}";target.mkdir(exist_ok=True)
for x in rows[start:end+1]:
 b=subprocess.run(["git","cat-file","blob",x["blobId"]],cwd=ROOT,env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"},capture_output=True,check=True).stdout
 assert hashlib.sha256(b).hexdigest()==x["sha256"]
 (target/f"png-{x['index']:03d}-{x['blobId']}.png").write_bytes(b)
print("extracted",len(list(target.glob("*.png"))))
