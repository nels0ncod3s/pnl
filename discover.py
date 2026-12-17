"""
Shows WHAT the transaction history page loads: addresses and field names only.
No amounts, phone numbers or tokens are printed or saved.

Run:  python discover.py
"""

from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright


def shape(value):
    """Keep the field names, throw away every value."""
    if isinstance(value, dict):
        return {key: shape(item) for key, item in value.items()}
    if isinstance(value, list):
        return [shape(value[0])] if value else []
    return type(value).__name__


def on_response(response):
    parts = urlparse(response.url)
    if "sportybet.com" not in parts.netloc or "/api/" not in parts.path:
        return
    if not any(word in parts.path.lower() for word in ("trans", "statement", "wallet", "record")):
        return
    try:
        body = response.json()
    except Exception:
        return
    print("\nPATH:", parts.path)
    print("PARAMETERS:", sorted(parse_qs(parts.query)), "METHOD:", response.request.method)
    print("FIELDS:", shape(body))


with sync_playwright() as p:
    context = p.chromium.launch_persistent_context(".profile", headless=False, channel="chrome")
    context.on("response", on_response)
    page = context.pages[0] if context.pages else context.new_page()
    page.goto("https://www.sportybet.com/ng/", wait_until="domcontentloaded")
    print("Open your transaction history, go to page 2, then close the browser.")
    try:
        while context.pages:
            context.pages[0].wait_for_timeout(500)
    except Exception:
        pass  # the window was closed
    context.close()
