"""
Adds up stake, returns and profit from the saved bet history.

Run:  python pnl.py           (reads captures/)
      python pnl.py sample    (reads sample/)
"""

import json
import sys
from decimal import Decimal
from pathlib import Path
from urllib.parse import parse_qs, urlparse


def load_bets(folder):
    groups = {}  # isSettled value -> {orderId: (stake, returned)}
    totals = {}  # isSettled value -> number of bets the site says exist

    for file in sorted(Path(folder).rglob("*.json")):
        record = json.loads(file.read_text(encoding="utf-8"))
        url = record.get("url", "")
        if "realbetlist" not in url:
            continue

        query = parse_qs(urlparse(url).query)
        key = query.get("isSettled", ["unknown"])[0]
        data = record["body"]["data"]
        totals[key] = data.get("totalNum")

        for bet in data["entityList"]:
            # Keyed by orderId, so a page captured twice is counted once
            groups.setdefault(key, {})[bet["orderId"]] = (
                Decimal(str(bet["totalStake"])),
                Decimal(str(bet["totalWinnings"])),
            )

    return groups, totals


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else "captures"
    groups, totals = load_bets(folder)

    if not groups:
        raise SystemExit(f"No bet data found in {folder}/")

    for key, bets in groups.items():
        staked = sum(stake for stake, _ in bets.values())
        returned = sum(won for _, won in bets.values())

        print(f"\nisSettled={key}: {len(bets)} of {totals[key]} bets")
        print(f"  staked   {staked:,.2f}")
        print(f"  returned {returned:,.2f}")
        print(f"  profit   {returned - staked:,.2f}")

        if totals[key] and len(bets) < totals[key]:
            print("  WARNING: incomplete, so this is not your real total")


if __name__ == "__main__":
    main()
