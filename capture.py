"""
Step 1: record SportyBet network traffic while YOU browse your bet history.

Nothing is automated except recording. You log in and click around by hand.

Setup:
    pip install playwright
    playwright install chromium

Run:
    python capture.py

Add to .gitignore: .profile/ and captures/  (they hold your session and bet data)
"""

import json
from datetime import datetime
from pathlib import Path

from playwright.sync_api import sync_playwright

#this iis a random comment in python for github box hehe


START_URL = "https://www.sportybet.com/ng/"
PROFILE_DIR = Path(".profile")  # persistent profile: log in once, session sticks
RUN_DIR = Path("captures") / datetime.now().strftime("run_%Y%m%d_%H%M%S")
KEYWORDS = ("bet", "order", "ticket", "history", "settle", "record", "account", "user", "trans")
SKIP_TYPES = {"image", "font", "stylesheet", "media", "script", "manifest"}
MAX_BYTES = 5_000_000  # don't write giant bodies (fixture feeds are ~2MB)

RUN_DIR.mkdir(parents=True, exist_ok=True)
saved = []


def on_response(resp):
    req = resp.request
    if req.resource_type in SKIP_TYPES:
        return
    url = resp.url
    # Ignore the noisy fixture/odds feeds and CMS config, but still show them as skipped
    try:
        text = resp.text()
    except Exception:
        print(f"      (no body) {resp.status} {req.method} {req.resource_type} {url}")
        return

    # Parse everything regardless of content-type
    try:
        body = json.loads(text)
        is_json = True
    except Exception:
        body = None
        is_json = False

    hint = " <-- maybe" if any(k in url.lower() for k in KEYWORDS) else ""

    if not is_json:
        print(f"      (not JSON, {len(text)} bytes) {resp.status} {req.method} {req.resource_type} {url}{hint}")
        # Save non-JSON bodies that look relevant, in case history comes back as text/HTML
        if hint and len(text) < MAX_BYTES:
            idx = len(saved) + 1
            (RUN_DIR / f"{idx:04d}.txt").write_text(
                f"{req.method} {resp.status} {url}\n\n{text}", encoding="utf-8"
            )
            saved.append((idx, req.method, resp.status, url))
        return

    if len(text) > MAX_BYTES:
        print(f"      (too big, {len(text)} bytes, not saved) {resp.status} {req.method} {url}")
        return

    idx = len(saved) + 1
    record = {
        "url": url,
        "method": req.method,
        "status": resp.status,
        "resource_type": req.resource_type,
        "post_data": req.post_data,  # request headers deliberately NOT saved (auth tokens)
        "body": body,
    }
    (RUN_DIR / f"{idx:04d}.json").write_text(
        json.dumps(record, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    saved.append((idx, req.method, resp.status, url))
    print(f"[{idx:04d}] {req.method} {resp.status} {req.resource_type} {url}{hint}")


def on_websocket(ws):
    print(f"      (WEBSOCKET opened) {ws.url}")


def main():
    with sync_playwright() as p:
        # Add channel="chrome" to use your installed Chrome instead of bundled Chromium.
        ctx = p.chromium.launch_persistent_context(
            str(PROFILE_DIR), headless=False, channel="chrome"
        )
        ctx.on("response", on_response)
        ctx.on("page", lambda pg: pg.on("websocket", on_websocket))

        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        page.on("websocket", on_websocket)
        page.goto(START_URL)

        print("\n1. Log in manually if you aren't already.")
        print("2. Open your bet history. Reload that page once so its requests fire.")
        print("3. Switch through tabs (settled, open, etc.) and scroll so older bets load.")
        print("   Watch this terminal: new lines should appear when you click.")
        input("4. Press Enter here when done...\n")

        ctx.close()

    print(f"\nSaved {len(saved)} responses to {RUN_DIR}/")
    print("Responses whose URL looks relevant:")
    for idx, method, status, url in saved:
        if any(k in url.lower() for k in KEYWORDS):
            print(f"  [{idx:04d}] {method} {status} {url}")


if __name__ == "__main__":
    main()
