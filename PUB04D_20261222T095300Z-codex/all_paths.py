import pathlib,subprocess,os,json,collections
root=pathlib.Path(r"F:\DineFlow");out=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
env={**os.environ,"GIT_OPTIONAL_LOCKS":"0"}
tags=["m1-foundation-verified","m2b-verified","m2c-verified","m2d-verified","r03-verified","m2e-verified","m2f-verified","m2g-verified","m2h-verified","m2-verified"]
def git(*a):return subprocess.run(["git",*a],cwd=root,env=env,capture_output=True,check=True).stdout
commits=git("rev-list","HEAD",*tags).decode().splitlines()
paths=collections.defaultdict(set)
for commit in commits:
 for entry in git("ls-tree","-r","-z",commit).split(b"\0"):
  if not entry:continue
  head,_,name=entry.partition(b"\t")
  fields=head.decode().split()
  if len(fields)==3 and fields[1]=="blob":paths[fields[2]].add(name.decode("utf-8","replace"))
records=[json.loads(x) for x in (out/"PER_BLOB_PRIVACY_INVENTORY.jsonl").read_text(encoding="utf-8").splitlines()]
selected={18,20,26,47,69,119,156,160,237,334,351}
mapping=json.loads((out/"IMAGE_CONTACT_MAP.json").read_text(encoding="utf-8"))
fullres={x["oid"] for x in mapping if x["type"]=="png" and x["index"] in selected}
large_downsample={x["oid"] for x in mapping if x["type"]=="png" and x["index"]==359}
for x in records:
 x["allReachablePaths"]=sorted(paths.get(x["oid"],{x["path"]}))
 c=x["category"]
 if c=="jpg":
  x["inspection"]="byte_pattern+metadata+contact_sheet+individual_full_resolution_visual"
  x["result"]="food-only image observed; no visible person or credential; redistribution rights unverified"
 elif c=="png":
  if x["oid"] in fullres:
   x["inspection"]="byte_pattern+metadata+contact_sheet+individual_full_resolution_visual"
   x["result"]="selected full-resolution review found no obvious live credential or unrelated desktop material"
  elif x["oid"] in large_downsample:
   x["inspection"]="byte_pattern+metadata+contact_sheet+individual_view_downsampled_by_tool"
   x["result"]="PARTIAL: very tall image downsampled by viewer; fine text not fully inspected"
  else:
   x["result"]="PARTIAL: contact-sheet triage only; fine text and QR payload not conclusively inspected"
 elif c=="pdf":
  x["inspection"]="byte_pattern+pdfinfo_metadata+all_page_render+visual"
  x["result"]="one-page academic demo receipt; no visible live credential or unrelated desktop material"
 elif c=="visual_atlas_html":
  x["inspection"]="byte_pattern+decoded_61_embedded_pngs+sha256_match_to_reachable_blobs+contact_sheet"
  x["result"]="embedded assets are duplicate reachable PNGs; visual privacy follows those PNG review limits"
 else:
  x["result"]="no high-confidence secret signature; generic assignment review remains" if x["rules"] else "no listed secret signature in byte scan"
with (out/"PER_BLOB_PRIVACY_INVENTORY.jsonl").open("w",encoding="utf-8") as f:
 for x in records:f.write(json.dumps(x,ensure_ascii=False)+"\n")
print(json.dumps({"commits":len(commits),"mappedBlobs":len(paths),"inventoryBlobs":len(records),"multiPathBlobs":sum(len(x["allReachablePaths"])>1 for x in records),"fullResPng":len(fullres),"downsampledPng":len(large_downsample)}))
