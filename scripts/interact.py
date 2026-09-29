"""Exercise the interactive surfaces and assert they respond (dev QA only).

Usage: python scripts/interact.py [url]
"""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"
fails = []

def check(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url, wait_until="networkidle")
    page.wait_for_timeout(2400)

    # 1. hero strip hover shows a tooltip with model rows
    box = page.locator('[data-strip="hero"] canvas').bounding_box()
    page.mouse.move(box["x"] + box["width"] * 0.97, box["y"] + box["height"] / 2)
    page.wait_for_timeout(250)
    tt = page.locator("[data-tooltip]")
    check("is-visible" in (tt.get_attribute("class") or ""), "hero hover shows tooltip")
    check(tt.locator(".tt-row").count() >= 1, "tooltip lists at least one model")
    page.screenshot(path="shots/i-hero-hover.png", clip={"x": 0, "y": 400, "width": 1440, "height": 500})

    # 2. gap chart crosshair
    page.evaluate("document.querySelector('#pace').scrollIntoView({block:'start', behavior:'instant'})")
    page.wait_for_timeout(400)
    g = page.locator('[data-chart="gap"] svg').bounding_box()
    page.mouse.move(g["x"] + g["width"] * 0.6, g["y"] + g["height"] / 2)
    page.wait_for_timeout(200)
    check("is-visible" in (tt.get_attribute("class") or ""), "gap chart hover shows tooltip")
    check("Every" in tt.inner_text(), "gap tooltip leads with the interval")
    page.screenshot(path="shots/i-gap-hover.png")

    # 3. calendar click filters the index to that day
    page.evaluate("document.querySelector('#quarter').scrollIntoView({block:'start', behavior:'instant'})")
    page.wait_for_timeout(300)
    cell = page.locator('.cal-cell[data-level]:not([data-level="0"])[data-day]').first
    cell.hover()
    page.wait_for_timeout(150)
    check("is-visible" in (tt.get_attribute("class") or ""), "calendar hover shows tooltip")
    cell.click()
    page.wait_for_timeout(1200)
    results = page.locator('[data-bind="results"]').inner_text()
    check(" on " in results, f"calendar click filters to one day ({results!r})")
    check(page.locator(".row").count() >= 1, "index shows rows for the picked day")
    page.screenshot(path="shots/i-calendar-pick.png")

    # 4. reset, search, filters
    page.locator("[data-reset]").click()
    page.wait_for_timeout(200)
    total = page.locator(".row").count()
    page.fill("#q", "model 1")
    page.wait_for_timeout(400)
    after = page.locator(".row").count()
    check(0 < after < total, f"search narrows the list ({total} -> {after})")
    page.fill("#q", "zzzz-no-such-model")
    page.wait_for_timeout(400)
    check(page.locator(".empty").count() == 1, "empty state appears for no matches")
    page.locator("[data-reset]").click()
    page.locator('[data-seg="region"] button[data-value="China"]').click()
    page.wait_for_timeout(200)
    check(page.locator('[data-seg="region"] button[aria-pressed="true"]').inner_text() == "China", "region filter toggles")
    china = page.locator(".row").count()
    check(0 < china < total, f"region filter narrows ({china})")

    # 5. brush on the index strip
    page.locator("[data-reset]").click()
    page.evaluate("document.querySelector('[data-strip=index]').scrollIntoView({block:'center', behavior:'instant'})")
    page.wait_for_timeout(300)
    s = page.locator('[data-strip="index"] canvas').bounding_box()
    page.mouse.move(s["x"] + s["width"] * 0.80, s["y"] + 20)
    page.mouse.down()
    page.mouse.move(s["x"] + s["width"] * 0.90, s["y"] + 20, steps=8)
    page.mouse.up()
    page.wait_for_timeout(300)
    results = page.locator('[data-bind="results"]').inner_text()
    check("between" in results, f"brush sets a custom range ({results!r})")
    page.screenshot(path="shots/i-brush.png")

    # 6. theme toggle flips and persists
    page.click("[data-theme-toggle]")
    page.wait_for_timeout(200)
    theme = page.evaluate("document.documentElement.dataset.theme")
    check(theme in ("dark", "light"), f"theme toggle sets data-theme ({theme})")
    page.reload(wait_until="networkidle")
    check(page.evaluate("document.documentElement.dataset.theme") == theme, "theme persists across reload")

    # 7. keyboard: calendar arrow navigation
    page.evaluate("document.querySelector('#quarter').scrollIntoView({block:'start', behavior:'instant'})")
    page.locator('.cal-cell[tabindex="0"]').focus()
    before = page.evaluate("document.activeElement.dataset.day")
    page.keyboard.press("ArrowRight")
    after_day = page.evaluate("document.activeElement.dataset.day")
    check(after_day and before and int(after_day) - int(before) == 7, "ArrowRight moves one week")

    check(not errors, f"no page errors {errors[:3]}")
    b.close()

print(f"\n{len(fails)} failure(s)")
sys.exit(1 if fails else 0)
