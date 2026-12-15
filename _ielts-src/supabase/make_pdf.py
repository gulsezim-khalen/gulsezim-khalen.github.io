from playwright.sync_api import sync_playwright
import glob, os
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page()
    for f in sorted(glob.glob('pages/speaking_*.html')):
        pg.goto('file://'+os.path.abspath(f)); pg.wait_for_timeout(300)
        pg.add_style_tag(content=".page{min-height:auto!important;padding:24px 34px!important;break-after:page;font-size:17px}.page.cover{min-height:160mm!important}body{background:#fcfafd!important}section{border:1px solid #e6dcec!important}")
        pg.emulate_media(media='print')
        pg.pdf(path='pdf/'+os.path.basename(f).replace('.html','.pdf'), format='A4', landscape=True, print_background=True, margin=dict(top='10mm',bottom='10mm',left='10mm',right='10mm'))
    b.close()
