"""Run python capture.py, sign in and open settled history in Chrome."""
import os
import sys

if __name__ == "__main__":
    print("SportyBet scanner v4 | Starting", flush=True)
    print("Script:", os.path.abspath(__file__), flush=True)
    print("Python:", sys.executable, flush=True)
    os.chdir(os.path.dirname(os.path.abspath(__file__)))

import argparse
import json
import math
import re
from email.utils import parsedate_to_datetime
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

try:
    from playwright.sync_api import Error, TimeoutError, sync_playwright
except ImportError as exc:
    raise SystemExit(f"Playwright import failed ({exc}). Run python -m pip install playwright")
try:
    from pnl import parse_bet
except ImportError as exc:
    raise SystemExit(f"Cannot load parse_bet ({exc}). Put capture.py beside pnl.py from the fixed tracker.")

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

    if not isinstance(body, dict):
        raise ScanError("Expected a JSON object from the history service.")
    code = body.get("bizCode")
    if str(code) == "19411":
        raise Cooldown("SportyBet bizCode 19411 (possible rate limit)." + service_message(body),
                       response_headers)
    if code is not None and str(code) != "10000":
        safe_code = str(code) if str(code).isdigit() else "unrecognised"
        raise ScanError(f"SportyBet rejected the request (bizCode {safe_code}). Check settled history in Chrome.")
    if body.get("isAvailable") is False:
        raise Temporary("SportyBet marked history unavailable.")
    data = body.get("data")
    if not isinstance(data, dict) or not isinstance(data.get("entityList"), list):
        raise ScanError("Missing or invalid data.entityList in the history response.")
    actual = number(data.get("pageNo", page_no), "pageNo")
    if actual != page_no:
        raise Temporary(f"SportyBet returned page {actual} instead of {page_no}.")
    return data["entityList"], number(data.get("totalNum"), "totalNum")


def checkpoint(folder):
    """Read only contiguous, complete pages from the last interrupted run."""
    try:
        status = json.loads((folder / "status.json").read_text(encoding="utf-8"))
        if status["state"] not in ("INCOMPLETE", "SCANNING") or not status["saved"]:
            return None
        pages = {}
        ids = set()
        for i, path in enumerate(sorted(folder.glob("[0-9]*.json")), 1):
            if path.name != f"{i:04d}.json":
                return None
            data = json.loads(path.read_text(encoding="utf-8"))["body"]["data"]
            rows = [parse_bet(b) for b in data["entityList"]]
            if not rows or data["totalNum"] != status["total"]:
                return None
            if i > 1 and len(rows) != len(pages[1]):
                return None
            for key, placed, _, _ in rows:
                if key in ids or placed < SINCE:
                    return None
                ids.add(key)
            pages[i] = rows
        if len(ids) == status["saved"] == status["fetched"] < status["total"]:
            return pages, status["total"]
    except (OSError, KeyError, TypeError, ValueError, AttributeError):
        pass
    return None


def wait_for_service(path):
    if path.exists():
        remaining = math.ceil(float(path.read_text()) - time.time())
        if remaining > 0:
            print(f"Waiting {remaining}s for the previous cooldown.", flush=True)
            time.sleep(remaining)


def fetch_all(context, request, folder, resume=None, history=False):
    page_no = 1
    seen = set()
    saved = 0
    newest_first = True
    previous = None
    total = None
    cooldown_file = folder.parent / ".cooldown"
    pending = checkpoint(resume) if resume else None
    verifying = bool(pending)

    def report(state, reason):
        info = dict(state=state, page=page_no, saved=saved, fetched=len(seen),
                    total=total, reason=reason)
        progress = "checking previous run" if verifying else f"{saved} saved"
        print(f"{state} | Page {page_no} | {progress} | {reason}", flush=True)
        if not verifying:
            write_json(folder / "status.json", info)

    def get_page(n):
        for attempt in range(1, ATTEMPTS + 1):
            params = query + [("pageNo", n), ("_t", int(time.time() * 1000))]
            url = urlunparse(parts._replace(query=urlencode(params)))
            try:
                bets, count = read_page(context, url, headers, n)
                if total is not None and count != total:
                    raise ScanError(f"History changed from {total} to {count} bets. Restart for consistent totals.")
                if not bets and len(seen) < count:
                    raise Temporary(f"Empty page after {len(seen)} of {count} expected bets.")
                rows = [parse_bet(b) for b in bets]
                ids = {row[0] for row in rows}
                if len(ids) != len(rows) or ids & seen:
                    raise Temporary("Repeated bet IDs. History may have shifted or a page was repeated.")
                if len(seen) + len(ids) > count:
                    raise ScanError("Received more bets than totalNum reports.")
                return bets, count, rows, ids
            except Temporary as exc:
                delay = DELAY * 2 ** (attempt - 1)
                if isinstance(exc, Cooldown):
                    delay = max(60 * 2 ** (attempt - 1), exc.wait)
                    write_json(cooldown_file, math.ceil(time.time()) + delay)
                if attempt == ATTEMPTS or delay > 900:
                    raise ScanError(f"{exc} Paused after {attempt} attempt(s). Run python capture.py again later.") from exc
                report("SCANNING", f"{exc} Retrying page {n} in {delay}s.")
                time.sleep(delay)

    try:
        folder.parent.mkdir(parents=True, exist_ok=True)
        headers = {k: v for k, v in request.all_headers().items()
                   if not k.startswith(":") and k not in ("cookie", "host", "content-length")}
        parts = urlparse(request.url)
        query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
                 if k not in ("pageNo", "_t", "isHistory")]
        if history:
            query.append(("isHistory", "1"))  # the older bets
        first = None
        if pending:
            pages, expected = pending
            print(f"Checking saved pages 1 and {len(pages)} before resuming.", flush=True)
            first = get_page(1)
            matches = first[1] == expected and first[2] == pages[1]
            if matches and len(pages) > 1:
                page_no = len(pages)
                time.sleep(DELAY)
                last = get_page(page_no)
                matches = last[1] == expected and last[2] == pages[page_no]
            if matches:
                folder = resume
                total = expected
                for group in pages.values():
                    for key, placed, _, _ in group:
                        seen.add(key)
                        if previous is not None and placed > previous:
                            newest_first = False
                        previous = placed
                saved = len(seen)
                page_no = len(pages) + 1
                first = None
                print(f"Resuming at page {page_no} with {saved} saved.", flush=True)
                time.sleep(DELAY)
            else:
                print("History changed. Keeping the previous run and starting a fresh scan.")
                page_no = 1
            verifying = False
        folder.mkdir(parents=True, exist_ok=True)
        report("SCANNING", "Waiting for history.")
        while True:
            bets, total, rows, ids = first or get_page(page_no)
            first = None
            # Stop at the date boundary only while history is newest first.
            for _, placed, _, _ in rows:
                if previous is not None and placed > previous:
                    newest_first = False
                previous = placed
            recent = [b for b, row in zip(bets, rows) if row[1] >= SINCE]
            if recent:
                # Save only the fields needed by pnl.py, never session headers or URL parameters.
                clean = [{k: b[k] for k in ("orderId", "createTime", "totalStake", "totalWinnings")}
                         for b in recent]
                record = {"url": f"{parts.scheme}://{parts.netloc}{parts.path}?isSettled=10&pageNo={page_no}",
                          "body": {"data": {"entityList": clean, "totalNum": total}}}
                write_json(folder / f"{page_no:04d}.json", record)
            seen.update(ids)
            saved += len(recent)
            if len(seen) == total:
                report("COMPLETE", "Reached the end of settled history.")
                return True
            if newest_first and len(recent) < len(bets):
                report("COMPLETE", "Reached bets before 1 January 2026.")
                return True
            report("SCANNING", f"Checked {len(seen)} of {total} bets.")
            page_no += 1
            time.sleep(DELAY)
    except KeyboardInterrupt:
        reason = "Scan interrupted by user."
    except ScanError as exc:
        reason = str(exc)
    except ValueError as exc:
        reason = str(exc) if str(exc).startswith("Invalid bet field ") else "Invalid history data."
    except OSError as exc:
        reason = f"Could not save capture ({type(exc).__name__}). Check free space and write permissions."
    except Error:
        reason = "Browser request failed. Keep Chrome open and check your login."
    except Exception as exc:
        reason = f"Unexpected {type(exc).__name__} while processing history."
    try:
        report("INCOMPLETE", reason)
    except OSError:
        print("Could not write status.json.")
    return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--fresh", action="store_true", help="Ignore saved pages and start a new run.")
    args = parser.parse_args()
    root = Path("captures")
    wait_for_service(root / ".cooldown")
    seen = []

    def on_request(request):
        parts = urlparse(request.url)
        if (not seen and request.method == "GET" and parts.scheme == "https"
                and parts.hostname == urlparse(START_URL).hostname
                and parts.path.rstrip("/").endswith("/realbetlist")
                and ("isSettled", "10") in parse_qsl(parts.query)):
            seen.append(request)

    print("Starting Playwright...", flush=True)
    with sync_playwright() as p:
        print("Opening Google Chrome...", flush=True)
        context = p.chromium.launch_persistent_context(
            str(PROFILE_DIR), headless=False, channel="chrome"
        )
        print("Chrome opened. Loading SportyBet...", flush=True)
        context.on("request", on_request)
        try:
            page = context.pages[0] if context.pages else context.new_page()
            page.goto(START_URL, wait_until="domcontentloaded")
            print("Log in, then open your SETTLED bet history. Keep Chrome open.")
            while context.pages and not seen:
                context.pages[0].wait_for_timeout(500)
            if seen:
                stamp = datetime.now().strftime("run_%Y%m%d_%H%M%S_%f")
                # Older bets first, then the recent list the website normally shows
                for name in ("history", "recent"):
                    print(f"\nScanning the {name} list", flush=True)
                    latest = max(root.glob(f"run_*_{name}/status.json"), default=None)
                    resume = latest.parent if latest and not args.fresh else None
                    time.sleep(DELAY)
                    if not fetch_all(context, seen[0], root / f"{stamp}_{name}",
                                     resume, history=name == "history"):
                        return False
                return True
            print("No settled history request was detected before Chrome closed.")
        except Error as exc:
            print("Browser error:", str(exc).splitlines()[0], flush=True)
        finally:
            context.close()
    return False


if __name__ == "__main__":
    try:
        success = main()
    except KeyboardInterrupt:
        raise SystemExit("Stopped by user.")
    except Error as exc:
        detail = str(exc).splitlines()[0]
        print("Playwright startup failed:", detail, flush=True)
        if "not found" in detail or "doesn't exist" in detail:
            print("Check that Google Chrome is installed on this PC.")
        else:
            print("Close any other tracker Chrome windows and try again.")
        raise SystemExit(1)
    except Exception as exc:
        raise SystemExit(f"Startup failed ({type(exc).__name__}): {exc}")
    print("Scan complete." if success else "Scan stopped. See the messages above.", flush=True)
    raise SystemExit(0 if success else 1)
