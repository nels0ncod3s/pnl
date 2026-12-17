"""
Tests whether the settled bet list will return older ("history") bets.
Prints only bet counts and dates. Saves nothing.

Run:  python probe.py
"""

import time
from datetime import datetime
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from playwright.sync_api import sync_playwright


def show(context, request, headers, extra):
    parts = urlparse(request.url)
    query = dict(parse_qsl(parts.query))
    query.update(extra, pageNo="1", _t=str(int(time.time() * 1000)))
    url = urlunparse(parts._replace(query=urlencode(query)))
    label = extra or "normal request"
    try:
        data = context.request.get(url, headers=headers).json()["data"]
        dates = [datetime.fromtimestamp(b["createTime"] / 1000).date() for b in data["entityList"]]
        span = f"{min(dates)} to {max(dates)}" if dates else "no bets"
        print(f"{label}: total {data['totalNum']}, page 1 covers {span}")
    except Exception as error:
        print(f"{label}: failed ({type(error).__name__})")


seen = []


def on_request(request):
    if "realbetlist" in request.url and "isSettled=10" in request.url and not seen:
        seen.append(request)


with sync_playwright() as p:
    context = p.chromium.launch_persistent_context(".profile", headless=False, channel="chrome")
    context.on("request", on_request)
    page = context.pages[0] if context.pages else context.new_page()
    page.goto("https://www.sportybet.com/ng/", wait_until="domcontentloaded")
    print("Open your SETTLED bet history and wait.")

    try:
        while context.pages and not seen:
            context.pages[0].wait_for_timeout(500)
        if seen:
            request = seen[0]
            headers = {
                k: v for k, v in request.all_headers().items()
                if not k.startswith(":") and k not in ("cookie", "host", "content-length")
            }
            for extra in ({}, {"isHistory": "1"}, {"isHistory": "true"}):
                time.sleep(6)
                show(context, request, headers, extra)
    except Exception as error:
        print(f"Stopped ({type(error).__name__}). Keep the browser open until results show.")
    context.close()
