"""
Reads the saved bet history and hands the numbers to the web page.
The page itself lives in web/. Edit that folder to change how it looks.

Run:  python pnl.py           (reads captures/)
      python pnl.py PATH      (reads another capture folder)
"""

import json
import sys
import webbrowser
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from urllib.parse import parse_qs, urlparse

LAGOS = timezone(timedelta(hours=1))
SETTLED = "10"  # the isSettled value in the settled bets URL
WEB = Path(__file__).parent / "web"

def parse_bet(bet):
    field = "orderId"
    try:
        key = bet[field]
        if type(key) not in (str, int) or not str(key).strip():
            raise ValueError
        field = "createTime"
        stamp = str(bet[field])
        if not stamp.isdigit() or len(stamp) != 13:
            raise ValueError
        placed = datetime.fromtimestamp(int(stamp) / 1000, LAGOS)
        amounts = []
        for field in ("totalStake", "totalWinnings"):
            amount = Decimal(str(bet[field]))
            if not amount.is_finite():
                raise ValueError
            amounts.append(amount)
        return str(key), placed, *amounts
    except (KeyError, TypeError, ValueError, ArithmeticError, OSError):
        raise ValueError(f"Invalid bet field {field}.") from None


def load_bets(folder):
    bets = {}
    open_ids = set()
    total = None
    seen = 0
    files = sorted(Path(folder).rglob("*.json"))
    scan = None
    checks = []  # (folder, status) for the newest run of each list
    for name in ("history", "recent"):
        latest = max(Path(folder).glob(f"run_*_{name}/status.json"), default=None)
        if latest:
            checks.append((latest.parent, json.loads(latest.read_text(encoding="utf-8"))))
    if checks:
        folders = [run for run, _ in checks]
        # Never mix a new scan with stale pages from a previous run.
        files = [f for f in files if f.parent in folders and f.stem.isdigit()]
        scan = {"state": "COMPLETE", "reason": "Both history lists were scanned."}
        if len(checks) < 2:
            scan = {"state": "INCOMPLETE", "reason": "One of the two lists has not been scanned."}
        for run, status in checks:
            if status["state"] != "COMPLETE":
                scan = {"state": "INCOMPLETE", "reason": status["reason"]}

    counts = {run: 0 for run, _ in checks}
    for file in files:
        record = json.loads(file.read_text(encoding="utf-8"))
        url = record.get("url", "")
        if "realbetlist" not in url:
            continue

        data = record["body"]["data"]
        status = parse_qs(urlparse(url).query).get("isSettled", [""])[0]
        if status != SETTLED:
            open_ids.update(str(bet["orderId"]) for bet in data["entityList"])
            continue

        for bet in data["entityList"]:
            if file.parent in counts:
                counts[file.parent] += 1
            seen += 1
            key, placed, stake, returned = parse_bet(bet)
            bets[key] = (placed, stake, returned)

    for run, status in checks:
        if status.get("saved", counts[run]) != counts[run]:
            scan = {"state": "INCOMPLETE", "reason": "Saved pages do not match the scan count."}
    info = {
        "total": total,
        "scan": scan,
        "duplicates": seen - len(bets),
        "open": len(open_ids - bets.keys()),
    }
    return bets, info


def by_month(bets):
    months = {}  # (year, month) -> totals
    for placed, stake, returned in bets.values():
        month = months.setdefault(
            (placed.year, placed.month),
            {"name": placed.strftime("%B %Y"), "bets": 0, "won": 0, "lost": 0, "even": 0,
             "staked": 0, "returned": 0, "winProfit": 0, "net": 0},
        )
        # Classify each settled slip once, after removing duplicate order IDs.
        net = returned - stake
        outcome = "won" if net > 0 else "lost" if net < 0 else "even"
        month[outcome] += 1
        month["net"] += net
        month["winProfit"] += max(net, 0)
        month["bets"] += 1
        month["staked"] += stake
        month["returned"] += returned
    return [months[key] for key in sorted(months, reverse=True)]


def daily_totals(bets):
    # Use Lagos placement dates and integer kobo, without exporting order IDs.
    dates = {}
    for placed, stake, payout in bets.values():
        day = placed.date().isoformat()
        row = dates.setdefault(day, [0, 0])
        row[0] += int(round(stake * 100))
        row[1] += int(round((payout - stake) * 100))
    return dict(sorted(dates.items()))


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else WEB.parent / "captures"
    bets, info = load_bets(folder)

    if not Path(folder).is_dir():
        raise SystemExit(f"Missing capture folder: {folder}")

    data = {"months": by_month(bets), "daily": daily_totals(bets), "count": len(bets), **info}
    # default=float turns Decimal amounts into plain numbers
    text = "window.PNL = " + json.dumps(data, indent=2, default=float) + ";"
    (WEB / "data.js").write_text(text, encoding="utf-8")

    print(f"{len(bets)} bets, {info['duplicates']} duplicates removed")
    if info["scan"]:
        print(info["scan"]["state"], info["scan"]["reason"])
    webbrowser.open((WEB / "index.html").resolve().as_uri())


if __name__ == "__main__":
    main()
