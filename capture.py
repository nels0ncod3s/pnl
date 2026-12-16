"""
Records your SportyBet bet history while YOU browse it by hand.
Only bet history responses are saved. No passwords, headers or tokens.

Run:  python capture.py
"""

import json
from datetime import datetime
from pathlib import Path

from playwright.sync_api import sync_playwright

START_URL = "https://www.sportybet.com/ng/"
PROFILE_DIR = Path(".profile")  # keeps you logged in; never share or commit it
RUN_DIR = Path("captures") / datetime.now().strftime("run_%Y%m%d_%H%M%S")

saved = 0


def on_response(response):
    global saved

    if "realbetlist" not in response.url:
        return

    try:
        body = response.json()
        bets = body["data"]["entityList"]
    except Exception as error:
        print(f"Could not read a bet history response: {error}")
        return

    saved += 1
    RUN_DIR.mkdir(parents=True, exist_ok=True)
    record = {"url": response.url, "body": body}
    path = RUN_DIR / f"{saved:04d}.json"
    path.write_text(json.dumps(record, indent=2), encoding="utf-8")
    print(f"Saved page {saved}: {len(bets)} bets")


def main():
    with sync_playwright() as p:
        context = p.chromium.launch_persistent_context(
            str(PROFILE_DIR), headless=False, channel="chrome"
        )
        context.on("response", on_response)

        page = context.pages[0] if context.pages else context.new_page()
        page.goto(START_URL)

        print("\n1. Log in if you need to.")
        print("2. Open your bet history and go through the pages.")
        print("3. Check that a 'Saved page' line appears for each one.")
        print("4. Close the browser window when done.\n")

        # Waiting through Playwright (not input()) lets on_response keep running
        try:
            while context.pages:
                context.pages[0].wait_for_timeout(500)
        except Exception:
            pass  # the window was closed

        context.close()

    print(f"\nDone. Saved {saved} pages.")


if __name__ == "__main__":
    main()