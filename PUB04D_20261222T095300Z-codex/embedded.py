import pathlib,re,base64,hashlib,json,io
from PIL import Image,ImageOps,ImageDraw
root=pathlib.Path(r"F:\DineFlow");out=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
html=(root/"docs/design/visual-atlas.html").read_bytes()
known={json.loads(line)["sha256"]:json.loads(line)["path"] for line in (out/"PER_BLOB_PRIVACY_INVENTORY.jsonl").read_text(encoding="utf-8").splitlines()}
rows=[];images=[]
for i,m in enumerate(re.finditer(rb"data:([^;,\s]+);base64,([A-Za-z0-9+/=\r\n]+)",html)):
 typ=m.group(1).decode();b=base64.b64decode(m.group(2));h=hashlib.sha256(b).hexdigest()
 im=Image.open(io.BytesIO(b));images.append(im.copy())
 rows.append({"index":i,"mime":typ,"sha256":h,"bytes":len(b),"dimensions":list(im.size),"matchesReachableBlob":h in known,"matchingPath":known.get(h)})
for start in range(0,len(images),32):
 sheet=Image.new("RGB",(8*160,4*120),"white");d=ImageDraw.Draw(sheet)
 for j,im in enumerate(images[start:start+32]):
  tile=ImageOps.contain(im.convert("RGB"),(156,96));x=j%8*160+(160-tile.width)//2;y=j//8*120
  sheet.paste(tile,(x,y));d.text((j%8*160+2,y+98),f"EMBED {start+j:02d}",fill="black")
 sheet.save(out/f"contact-embedded-{start//32+1:02d}.jpg",quality=88)
(out/"EMBEDDED_HTML_ASSETS.json").write_text(json.dumps(rows,indent=2)+"\n",encoding="utf-8")
print(json.dumps({"count":len(rows),"duplicateReachableBlobs":sum(x["matchesReachableBlob"] for x in rows),"uniqueDecodedHashes":len({x["sha256"] for x in rows})}))
