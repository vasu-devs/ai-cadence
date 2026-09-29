"""Render the 1200x630 social card from the live page in ?og mode.

Usage: python scripts/og.py [base_url]   (writes public/og.png)
"""
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1200, "height": 630}, color_scheme="light", device_scale_factor=1)
    page.goto(base + "?og", wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(800)
    page.screenshot(path="public/og.png")
    browser.close()
print("wrote public/og.png")
