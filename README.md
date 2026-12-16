# SportyBet PnL tracker

Extract into a separate folder. Use Python 3.10+ and installed Google Chrome.
Run these commands from the extracted folder.

1. Install dependencies with `python -m pip install -r requirements.txt`.
2. Run `python capture.py`. Sign in manually, open SETTLED history and leave Chrome open until the scan finishes.
3. Run `python pnl.py` even after an incomplete scan. This refreshes web/data.js and opens the dashboard.

The scanner uses the filters on the captured GET request and keeps bets placed from 1 January 2026 in Lagos time. It assumes newest-first history for the date cutoff. It checks the reported total against fetched records, including older records. The total can exceed the saved count.

Each run has a captures/run_.../status.json file with the page, reason and counts. The dashboard uses the latest run with a status file. A partial run excludes older runs to prevent stale totals. To view an earlier run, pass its folder to python pnl.py. Legacy folders without status files are marked unverified. SCANNING can remain after a forced shutdown.

Temporary failures get three attempts total, with 2 and 4 second waits. For a rate limit, wait before restarting. For access errors, check settled history manually. For a changed total or duplicate page, restart when history is stable. Restarting begins at page 1. A scan cannot detect records excluded by SportyBet's own history filters.

Keep .profile, captures, sample and web/data.js private. Share only the diagnostic status if troubleshooting.
Run offline tests with `python -m unittest`.
