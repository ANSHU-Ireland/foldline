"""Verify fictional decisions and preserve small review screenshots for the owner."""
from pathlib import Path
import tempfile,subprocess,os,secrets,shutil
from playwright.sync_api import sync_playwright
from public import SERVICES,INDUSTRIES
out=Path('evidence/decisions')
out.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as data,sync_playwright() as pw:
 server=subprocess.Popen(['node','server.mjs'],env=dict(os.environ,DATA_DIR=data,PORT='0',HOST='127.0.0.1',PUBLIC_ORIGIN='',ADMIN_PASSWORD=secrets.token_urlsafe(27),RESEND_API_KEY=''),stdout=subprocess.PIPE,text=True)
 try:
  origin='http://127.0.0.1:'+server.stdout.readline().strip().split()[-1]
  b=pw.chromium.launch(executable_path=shutil.which('chromium'))
  p=b.new_page(base_url=origin,reduced_motion='reduce')
  p.set_default_timeout(5000)
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  for width in (390,1360):
   p.set_viewport_size(dict(width=width,height=890))
   for path in ['/',*SERVICES,*INDUSTRIES,'/managed','/blog','/demo','/book','/contact','/about']:
    p.goto(path)
    p.evaluate("document.fonts.ready")
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),path
    name=path.split('/')[-1] or "home"
    p.screenshot(path=str(out/f'{name}-{width}.jpg'),quality=80)
    if path in SERVICES+INDUSTRIES:
     options=p.locator('.sample button')
     assert options.count()==3
     results=set()
     for i in [1,2,0]:
      options.nth(i).click()
      assert options.nth(i).get_attribute('aria-pressed')=='true'
      results.add(p.locator('.sample strong').inner_text())
      assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
     assert len(results)==3
    if path=='/':
     for i,price in enumerate(['490','1,950','5,900']):
      p.locator('.fit button').nth(i).click()
      assert price in p.locator('.fit b').inner_text()
     for name in ['job','order','delivery']:
      p.get_by_label('Next example').click()
      assert p.locator('.pitch .orange').get_attribute('href').endswith('='+name)
    if path=='/demo':
     p.locator('.lab-tabs button').nth(1).click()
     assert 'example=job' in p.url
     p.locator('.lab-choices button').first.click()
     p.locator('.lab-choices button').first.click()
     p.locator('.bridge a').click()
     assert p.locator('select[name=service]').input_value()=='Custom software'
    if path=='/blog':
     for btn in p.locator('.reading button').all():
      btn.click()
      assert p.locator('.feature').count()==1
   print(width,'passed',flush=True)
  assert not errors,errors
  b.close()
 finally:
  server.terminate()
  server.wait(timeout=10)
