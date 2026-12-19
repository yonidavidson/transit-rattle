"""End-to-end site tests. The web server only serves the local public folder."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='docs'))
Thread(target=server.serve_forever,daemon=True).start()
Path('build').mkdir(exist_ok=True)
with sync_playwright() as harness:
    b=harness.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    for width,height in [(320,680),(390,844),(768,980),(1440,920)]:
        page=b.new_page(viewport={'width':width,'height':height},is_mobile=width<600,
                        has_touch=width<600,reduced_motion='reduce')
        page.set_default_timeout(60000)
        errors=[]
        page.on('pageerror',lambda exc: errors.append(str(exc)))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_selector('#run:enabled')
        page.evaluate('document.fonts.ready')
        def fits():
            assert page.evaluate('document.body.scrollWidth <= innerWidth'),width
        fits()
        page.screenshot(path=f'build/home{width}.png')
        page.click('#launch')
        page.wait_for_selector('#fit:visible')
        assert page.inner_text('#period')=='13.722 d',page.inner_text('#period')
        fits()
        if width<600:
            assert page.locator('#plot').bounding_box()['y'] + page.locator('#plot').bounding_box()['height'] <= height
        page.locator('#lab').screenshot(path=f'build/lab{width}.png')
        page.click('[data-view=scan]')
        assert 'winning' in page.inner_text('#hint')
        if width in [390,1440]:
            page.click('#second')
            page.wait_for_selector('#fit:visible')
            assert page.inner_text('#period')=='242.47 d'
            page.click('[data-view=raw]')
            assert 'excluded' in page.inner_text('#hint')
            with page.expect_download() as download:
                page.click('#save')
            assert len(download.value.path().read_text().splitlines())==7002
            page.select_option('#star','hat7')
            page.click('#run')
            page.wait_for_selector('#fit:visible')
            assert page.inner_text('#period')=='2.20475 d'
            page.locator('#noise').press('ArrowRight')
            assert page.inner_text('#db')=='50 ppm'
            assert page.is_hidden('#fit')
            page.click('#run')
            page.wait_for_selector('#fit:visible')
            assert 'noise added' in page.inner_text('#readout')
            page.click('#reset')
            assert page.inner_text('#db')=='0 ppm'
            page.click('#personal summary')
            fits()
            page.set_input_files('#file',dict(name='bad.csv', mimeType='text/csv',
                buffer=b"0,1\n1,1\n3,1\n2,1\n4,1\n5,1\n"))
            page.click('#local-scan')
            page.wait_for_selector('#problem:visible')
            assert 'out of order' in page.inner_text('#problem')
            page.set_input_files('#file','docs/data/hat7.csv')
            page.click('#local-scan')
            page.wait_for_selector('#fit:visible')
            assert page.inner_text('#period')=='2.20475 d'
            assert page.inner_text('#headline')=='Strongest repeating dip'
            assert page.is_hidden('#raw')
            assert page.input_value('#star')=='local'
            fits()
            page.select_option('#star','k69')
            page.wait_for_selector('#run:enabled')
            assert page.is_visible('#raw')
            page.evaluate("document.querySelector('video').muted=true;document.querySelector('video').play()")
            page.wait_for_function("document.querySelector('#spoken').textContent.includes('two planets')")
            page.evaluate("document.querySelector('video').pause()")
            assert page.locator('.chapters button').count()==4
            assert page.locator('video').evaluate('v => v.textTracks[0].cues.length') == 49
            assert abs(page.locator('video').evaluate('v => v.duration') - 161.792) < .05
            page.click('#captions')
            assert page.inner_text('#spoken') == ''
            page.click('#captions')
            page.wait_for_function("document.querySelector('#spoken').textContent.includes('two planets')")
        assert page.locator('#timings tr').count()==3
        fits()
        assert not errors,errors
        page.close()
        print(width,'passed',flush=True)
    b.close()
server.shutdown()
