import sys,io,json,hashlib
from PIL import Image
sys.path.insert(0,str(__import__("pathlib").Path(__file__).parent))
from common import *
b=sys.argv[1];assert b in("B05","B06")
B=O/b
manifest_ok();candidate_ok()
a=assignments()["batches"][b];assert len(a)==53
assert not any(B.iterdir()),"batch dir not empty"
(B/"images").mkdir(exist_ok=False);(B/"tiles").mkdir(exist_ok=False)
nt=0
for x in a:
 i=x["originalIndex"];p=B/"images"/f"png-{i:03d}-{x['blobId']}.png"
 data=git("cat-file","blob",x["blobId"],raw=True)
 assert hashlib.sha256(data).hexdigest()==x["sha256"],i
 p.write_bytes(data);assert sha(p)==x["sha256"]
 with Image.open(io.BytesIO(data)) as im:
  assert list(im.size)==x["dimensions"],i
  for j,(x0,x1,y0,y1) in enumerate(tile_grid(*im.size)):
   im.crop((x0,y0,x1,y1)).save(B/"tiles"/f"png-{i:03d}-tile-{j:02d}-x{x0}-{x1}-y{y0}-{y1}.png");nt+=1
print(json.dumps({"batch":b,"images":len(a),"tiles":nt}))
