import json, pathlib
from urllib.parse import urlparse, parse_qs
from collections import defaultdict

run = sorted(pathlib.Path("captures").glob("run_*"))[-1]
groups = defaultdict(dict)  # isSettled value -> {orderId: (stake, winnings)}

for f in sorted(run.glob("*.json")):
    rec = json.loads(f.read_text(encoding="utf-8"))
    if "realbetlist" not in rec["url"]:
        continue
    q = {k.lower(): v[0] for k, v in parse_qs(urlparse(rec["url"]).query).items()}
    for b in rec["body"].get("data", {}).get("entityList", []):
        groups[q.get("issettled")][b["orderId"]] = (float(b["totalStake"]), float(b["totalWinnings"]))

for key, bets in groups.items():
    stake = sum(s for s, w in bets.values())
    won = sum(w for s, w in bets.values())
    print(f"isSettled={key}: {len(bets)} bets | staked {stake:,.2f} | returned {won:,.2f} | profit {won - stake:,.2f}")