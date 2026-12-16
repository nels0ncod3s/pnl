"""Run python capture.py, sign in and open settled history in Chrome."""
import argparse
import json
import math
import re
from email.utils import parsedate_to_datetime
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from playwright.sync_api import Error, TimeoutError, sync_playwright
from pnl import parse_bet

START_URL = "https://www.sportybet.com/ng/"
PROFILE_DIR = Path(".profile")  # private browser session
LAGOS = timezone(timedelta(hours=1))
SINCE = datetime(2026, 1, 1, tzinfo=LAGOS)
DELAY = 6
ATTEMPTS = 3


class ScanError(Exception):
    """Only include safe diagnostic details in these messages."""


class Temporary(ScanError):
    pass


class Cooldown(Temporary):
    def __init__(self, message, headers):
        super().__init__(message)
        self.wait = 0
        raw = headers.get("retry-after", "").strip()
        try:
            if raw.isascii() and raw.isdigit():
                self.wait = int(raw)
            elif raw:
                self.wait = math.ceil(parsedate_to_datetime(raw).timestamp() - time.time())
        except (ValueError, TypeError, OverflowError, OSError):
            pass


def service_message(body):
    # Only show short generic messages. Avoid copying identifiers or URLs into logs.
    message = body.get("message") or body.get("msg")
    if isinstance(message, str) and re.fullmatch(r"[a-zA-Z ,.!'-]{1,120}", message):
        if re.search(r"frequen|limit|later|too many|busy|slow down", message, re.I):
            return " " + message
    return ""


def write_json(path, record):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(record, indent=2), encoding="utf-8")
    temp.replace(path)


def number(value, field):
    if not str(value).isascii() or not str(value).isdigit() or len(str(value)) > 18:
        raise ScanError(f"Missing or invalid {field} in the history response.")
    return int(value)


def read_page(context, url, headers, page_no):
    try:
        response = context.request.get(url, headers=headers, timeout=30000, max_redirects=0)
    except TimeoutError:
        raise Temporary("History request timed out after 30 seconds.")
    except Error as exc:
        if not context.pages or "closed" in str(exc).lower():
            raise ScanError("Browser or session closed during the request.")
        raise Temporary("Playwright could not fetch history. Check the connection and browser.")

    try:
        status = response.status
        if status in (401, 403):
            raise ScanError(f"HTTP {status} access denied. Check your login and history access.")
        response_headers = response.headers
        if status == 429:
            raise Cooldown("HTTP 429 rate limit.", response_headers)
        if status == 408 or 500 <= status < 600:
            if "retry-after" in response_headers:
                raise Cooldown(f"HTTP {status} from the history service.", response_headers)
            raise Temporary(f"HTTP {status} from the history service.")
        if 300 <= status < 400:
            raise ScanError(f"HTTP {status} redirect. Check that you are signed in.")
        if status != 200:
            raise ScanError(f"Expected history data but received HTTP {status}.")
        try:
            body = response.json()
        except (ValueError, UnicodeError):
            raise Temporary("HTTP 200 returned invalid JSON. Check the login and history page.")
    finally:
        response.dispose()
