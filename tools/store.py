"""Draws the Play Store icon, feature graphic and screenshots from the real app.
Run: node build.mjs demo && python3 tools/store.py   (needs playwright)"""
import base64, os, pathlib, re, subprocess
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; OUT = ROOT / 'store'
font = base64.b64encode((ROOT / 'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-standard-normal.woff2').read_bytes()).decode()
CSS = f'@font-face{{font-family:G;font-weight:100 1000;src:url(data:font/woff2;base64,{font})}}*{{box-sizing:border-box;margin:0}}body{{font-family:G;overflow:hidden}}'
def node(code): return subprocess.check_output(['node', '--input-type=module', '-e', "import {square} from './src/squares.js';import {PALETTE,shades} from './src/colour.js';" + code], cwd=ROOT, text=True)
logo = node("const {LOGO,logoPath}=await import('./src/logo.js');console.log(LOGO.map(q=>`<path fill='${q.c}' d='${logoPath(q)}'/>`).join(''))")
ICON = f"<svg viewBox='0 0 100 100' width='100%' height='100%'><rect width='100' height='100' fill='#0b0b0d'/>{logo}</svg>"
band = node("const K=PALETTE.slice(0,6),h=i=>(i*37+((i/12)|0)*17)%100;let o='';for(let i=0;i<96;i++){const c=i%12,r=(i/12)|0,on=h(i)<34+c*6;o+=`<path fill='${on?shades(K[(r*5)%6])[1+h(i+3)%3]:'#ffffff1c'}' ${on?`style='filter:drop-shadow(0 0 ${[4,9,16][h(i+3)%3]}px ${K[(r*5)%6]}26)'`:''} d='${square(c,r,62.5)}'/>`}console.log(o)")
SHOTS = [
  ('today', 'One tap for every day you show up', '#f16a00', "g.click('.tick[aria-label^=\"Sketch\"]')"),
  ('hearts', 'Squares, circles, diamonds or hearts', '#ff4e68', "g.click('.open:has-text(\"Read\")');g.wait_for_timeout(400);g.click('.pill:has-text(\"Style\")');g.click('.blocks [aria-label=heart]');g.click('.wideb');g.click('.styler .pill.go');g.wait_for_timeout(450);g.click('[aria-label=Close]')"),
  ('slide', 'Slide to fit more on screen', '#ffc800', "g.locator('#s-cols').fill('2')"),
  ('style', 'Pick any colour you like', '#9a9ae0', "g.click('.open:has-text(\"Sketch\")');g.click('.pill:has-text(\"Style\")');g.click('.blocks [aria-label=diamond]')"),
  ('habit', 'See every streak and every gap', '#6db4d2', "g.click('.open:has-text(\"Water\")')"),
  ('year', 'Your whole year on one screen', '#7ee95f', "g.click('.open:has-text(\"Long walk\")');g.wait_for_timeout(500);g.click('.seg button:has-text(\"Year\")')"),
]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    def page(html, w, h, to, k=1):
        q = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=k); q.set_content(f'<style>{CSS}</style>{html}'); q.wait_for_timeout(250); q.screenshot(path=str(OUT / to)); q.close()
    page(ICON, 512, 512, 'icon-512.png')
    page(f"<div style='height:500px;background:#000;color:#f4f4f5'><svg viewBox='0 0 750 500' style='position:absolute;left:500px;top:0;height:500px'>{band}</svg><div style='position:relative;width:500px;height:100%;padding:112px 0 0 56px;background:linear-gradient(90deg,#000 88%,#0000)'><svg viewBox='10 17 80 66' style='width:132px;display:block;margin:0 0 22px -3px'>{logo}</svg><h1 style='font-size:88px;font-weight:700;letter-spacing:-.03em;line-height:1'>Squares</h1><p style='font-size:36px;font-weight:500;margin-top:8px;color:#d4d4d8'>Habit Tracker</p></div></div>", 1024, 500, 'feature-graphic-1024x500.png')
    for i, (n, cap, bg, do) in enumerate(SHOTS, 1):
        c = b.new_context(viewport={'width': 412, 'height': 757}, device_scale_factor=2.4); g = c.new_page()
        g.goto((ROOT / 'dist-preview/index.html').as_uri() + '#app'); g.wait_for_timeout(500); g.add_style_tag(content='.note,.toast{display:none!important}#phone,#phone *{--st:14px}'); exec(do); g.evaluate('document.activeElement.blur()'); g.wait_for_timeout(1300)
        png = base64.b64encode(g.screenshot()).decode(); c.close()
        page(f"<div style='height:1920px;background:{bg};color:#0b0b0d;text-align:center'><h1 style='height:330px;display:grid;place-items:center;font-size:84px;font-weight:700;letter-spacing:-.02em;line-height:1;padding:30px 90px 0;text-wrap:balance'>{cap}</h1><img src='data:image/png;base64,{png}' style='width:884px;border-radius:60px 60px 0 0;border:14px solid #0b0b0d;border-bottom:0;display:block;margin:0 auto'></div>", 1080, 1920, f'screenshots/{i}-{n}.png')
    b.close()
# The download button on the GitHub page
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None); q = b.new_page(viewport={'width': 580, 'height': 128}, device_scale_factor=2)
    q.set_content(f"<style>{CSS}body{{background:none}}</style><div style='margin:4px;height:120px;border-radius:38px;background:#f16a00;color:#0b0b0d;display:flex;align-items:center;justify-content:center;gap:20px;font-size:42px;font-weight:650;letter-spacing:-.01em'><svg width='46' height='46' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'><path d='M12 4v11M7 10.500l5 5 5-5M5 20h14'/></svg>Download for Android</div>")
    q.wait_for_timeout(250); q.screenshot(path=str(OUT / 'download-button.png'), omit_background=True); b.close()
