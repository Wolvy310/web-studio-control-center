"""Development smoke test, no sandbox bypass; run tests/local-server.js separately."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,chromium_sandbox=True,args=['--disable-dev-shm-usage'])
    try:
        page=browser.new_page()
        page.goto(sys.argv[1])
        assert page.title()=='Web Studio Control Center'
        assert page.locator('#login').is_visible()
        assert not page.locator('#dashboard').is_visible()
    finally:
        browser.close()
