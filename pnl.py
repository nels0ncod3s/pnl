"""
Reads the saved bet history and hands the numbers to the web page.
The page itself lives in web/. Edit that folder to change how it looks.

Run:  python pnl.py           (reads captures/)
      python pnl.py sample    (reads sample/)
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

def load_bets(folder):
    bets = {}  # orderId -> (date placed, stake, returned)
    open_ids = set()
    total = None  # number of settled bets the site says you have
    seen = 0

    # Files are read oldest first, so the newest capture of a bet wins
    for file in sorted(Path(folder).rglob("*.json")):
        record = json.loads(file.read_text(encoding="utf-8"))
        url = record.get("url", "")
        if "realbetlist" not in url:
            continue

        data = record["body"]["data"]
        status = parse_qs(urlparse(url).query).get("isSettled", [""])[0]
        if status != SETTLED:
            open_ids.update(bet["orderId"] for bet in data["entityList"])
            continue

        total = data.get("totalNum")
        for bet in data["entityList"]:
            seen += 1
            bets[bet["orderId"]] = (
                datetime.fromtimestamp(int(bet["createTime"]) / 1000, LAGOS),
                Decimal(str(bet["totalStake"])),
                Decimal(str(bet["totalWinnings"])),
            )

    info = {
        "total": total,
        "duplicates": seen - len(bets),
        "open": len(open_ids - bets.keys()),
    }
    return bets, info


def by_month(bets):
    months = {}  # (year, month) -> totals
    for placed, stake, returned in bets.values():
        month = months.setdefault(
            (placed.year, placed.month),
            {"name": placed.strftime("%B %Y"), "bets": 0, "staked": 0, "returned": 0},
        )
        month["bets"] += 1
        month["staked"] += stake
        month["returned"] += returned
    return [months[key] for key in sorted(months, reverse=True)]


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else "captures"
    bets, info = load_bets(folder)

    if not bets:
        raise SystemExit(f"No settled bets found in {folder}/")

    data = {"months": by_month(bets), "count": len(bets), **info}
    # default=float turns Decimal amounts into plain numbers
    text = "window.PNL = " + json.dumps(data, indent=2, default=float) + ";"
    (WEB / "data.js").write_text(text, encoding="utf-8")

    print(f"{len(bets)} bets, {info['duplicates']} duplicates removed")
    webbrowser.open((WEB / "index.html").resolve().as_uri())


if __name__ == "__main__":
    main()
