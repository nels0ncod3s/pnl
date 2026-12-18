# SportyBet PnL tracker

Shows your monthly profit and loss from your own settled SportyBet bets placed since 1 January 2026.

## Setup (Windows)

You need Python 3.10+ and Google Chrome.

    python -m venv .venv
    .venv\Scripts\activate
    pip install -r requirements.txt

## Use

1. `python capture.py` (or double-click `Start_SportyBet.cmd`).
2. Log in, open your **settled** bet history and leave Chrome open until it closes.
3. `python pnl.py` to update the data and open the dashboard.
4. Click **Wrapped** in the header for your yearly story. It starts with a tap, plays music (🔊 mutes it), and the pills at the top jump between slides.

## Good to know

- The script waits 6 seconds between pages. Do not lower it.
- An interrupted scan resumes on the next run. `python capture.py --fresh` starts over.
- If your bet total changes during a scan, it stops. Run it again when no bets are settling.
- After an unfinished scan the card is marked as partial.
- It can only fetch what SportyBet's settled history lists.
- Automated requests may break SportyBet's terms and could get your account restricted.

## Files

- `capture.py`: fetches bet history
- `pnl.py`: adds up the figures
- `web/`: the dashboard (`index.html`) and your yearly story (`wrapped.html`)

Never share or commit `.profile/`, `captures/`, `sample/` or `web/data.js`.
