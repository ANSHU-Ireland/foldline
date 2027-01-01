"""Verify fictional decisions and preserve small review screenshots for the owner."""
from pathlib import Path
import tempfile,subprocess,os,secrets,shutil
from playwright.sync_api import sync_playwright
out=Path('evidence/desk')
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
  for width in (390,1360,320):
   p.set_viewport_size(dict(width=width,height=890))
   p.goto('/')
   p.locator('.teaser a[href*="mode=desk"]').click()
   p.wait_for_selector('.desk')
   for i,(kind,amount,changed,blocked,topic) in enumerate([
     ('delivery','€450','€495','€0','Task automation'),
     ('job','€155','€215','Pending','Custom software'),
     ('order','On hold','€432','On hold','Task automation')]):
    p.locator('.lab-tabs button').nth(i).click()
    p.reload()
    p.wait_for_selector('.desk')
    p.evaluate("document.fonts.ready")
    total=p.locator('.ds-total')
    assert total.inner_text()==amount
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),(width,kind)
    assert ('5,900' if i==1 else '1,950') in p.locator('.estimate .mono').first.inner_text()
    assert p.locator('.ds-next p').evaluate("e=>getComputedStyle(e).color")=='rgb(221, 222, 214)'
    if width<850:
     assert p.locator('.ds-summary').evaluate("e=>getComputedStyle(e).color")=='rgb(255, 255, 255)'
    if width>320:
     p.locator('.desk').screenshot(path=str(out/f'{kind}-{width}.jpg'),quality=87)
    if i==2:
     p.locator('.ds-units button').last.click()
    else:
     p.locator('#qty').press('ArrowRight')
    assert total.inner_text()==changed
    with p.expect_download() as save:
     p.locator('.ds-board button').click()
    assert changed in save.value.path().read_text()
    p.locator('.ds-check input').first.click()
    assert total.inner_text()==blocked
    p.locator('.ds-input .ds-kicker button').click()
    assert total.inner_text()==amount
    p.locator('.ds-next .button').click()
    p.wait_for_url('**/book?**')
    p.locator('a[href^="/contact?"]').first.click()
    assert p.locator('select[name=service]').input_value()==topic
    assert p.locator('textarea[name=message]').input_value().startswith('I tried the')
    p.goto('/demo?mode=desk')
   p.locator('.ds-mode button').first.click()
   assert p.locator('.lab-choices button').count()==1
   p.goto('/contact?demo=__proto__')
   assert not p.locator('textarea[name=message]').input_value()
   print(width,'passed',flush=True)
  assert not errors,errors
  b.close()
 finally:
  server.terminate()
  server.wait(timeout=10)
