from pathlib import Path
import json, concurrent.futures
from playwright.sync_api import sync_playwright
p=Path('/mnt/data/DineFlow_Frontend_Handoff'); data=json.loads((p/'reference/manifest.json').read_text()); results=[]
# browser per worker, four concurrent workers
chunks=[data[i::4] for i in range(4)]
def worker(chunk):
 out=[]
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  page=browser.new_page(device_scale_factor=1)
  for x in chunk:
   page.set_viewport_size({'width':x['w'],'height':x['h']})
   page.set_content((p/'reference'/f"{x['id']}.html").read_text().replace('<link rel="stylesheet" href="atlas.css">','<style>'+ (p/'reference/atlas.css').read_text()+'</style>'),wait_until='load')
   info=page.evaluate('''() => ({width:document.documentElement.scrollWidth, height:document.documentElement.scrollHeight, viewport:innerWidth, overflow:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2).slice(0,4).map(e=>({tag:e.tagName,cls:e.className?.baseVal??e.className,text:e.textContent?.slice(0,65)}))})''')
   page.screenshot(path=str(p/'screens'/f"{x['id']}.png"),full_page=True,animations='disabled')
   out.append({'id':x['id'],**info})
  browser.close()
 return out
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
 for arr in ex.map(worker,chunks):results.extend(arr)
(p/'reference/render-check.json').write_text(json.dumps(results,indent=2));print('Rendered',len(results));print('overflow:',[x for x in results if x['width']>x['viewport']])
