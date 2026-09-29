"""Screenshot the site section by section in light and dark (dev QA only).

Usage: python scripts/shoot.py [url] [outdir] [width] [height]
"""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"
out = sys.argv[2] if len(sys.argv) > 2 else "shots"
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1440
H = int(sys.argv[4]) if len(sys.argv) > 4 else 900

import os
os.makedirs(out, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    for scheme in ("light", "dark"):
        page = browser.new_page(viewport={"width": W, "height": H}, color_scheme=scheme, device_scale_factor=1)
        errors = []
        page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.goto(url, wait_until="networkidle")
        page.wait_for_timeout(2600)
        page.screenshot(path=f"{out}/{scheme}-01-hero.png")
        # zoom story steps
        top = page.evaluate("document.querySelector('[data-story]').offsetTop")
        vh = H
        run = page.evaluate("document.querySelector('[data-story]').offsetHeight") - vh
        for i in range(4):
            page.evaluate(f"window.scrollTo({{top: {top + run / 4 * i + run / 8}, behavior: 'instant'}})")
            page.wait_for_timeout(1700)
            page.screenshot(path=f"{out}/{scheme}-02-story-{i}.png")
        for sel, name in (("#pace", "03-pace"), ("#quarter", "04-quarter"), ("#regions", "05-regions"), ("#index", "06-index"), ("#method", "07-method")):
            page.evaluate(f"document.querySelector('{sel}').scrollIntoView({{block: 'start', behavior: 'instant'}})")
            page.wait_for_timeout(700)
            page.screenshot(path=f"{out}/{scheme}-{name}.png")
        # a second pace shot for the monthly chart
        page.evaluate("document.querySelector('.pace-grid').scrollIntoView({block: 'center', behavior: 'instant'})")
        page.wait_for_timeout(500)
        page.screenshot(path=f"{out}/{scheme}-03b-monthly.png")
        print(scheme, "errors:", errors[:10])
        page.close()
    browser.close()
