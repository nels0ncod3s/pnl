// A tap-through story of your year, built from data.js

const { months = [], daily = {}, count = 0, scan, wrapped: w } = window.PNL || {};
const stage = document.getElementById("stage");

const money = (n) =>
  (n < 0 ? "-" : "") + "₦" +
  Math.abs(n).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (n) => (n > 0 ? "+" : "") + money(n);
const tone = (n) => (n >= 0 ? "pos" : "neg");

if (w && months.length) {
  const year = String(w.year);
  const mine = months.filter((m) => m.name.endsWith(year));
  const sum = (key) => mine.reduce((all, m) => all + m[key], 0);
  const [staked, returned, won, lost, bets] = ["staked", "returned", "won", "lost", "bets"].map(sum);
  const net = returned - staked;
  const roi = staked ? Math.round((net / staked) * 100) : 0;
  const best = mine.reduce((a, b) => (b.net > a.net ? b : a));
  const worst = mine.reduce((a, b) => (b.net < a.net ? b : a));
  const first = (m) => m.name.split(" ")[0];
  const daysBet = Object.keys(daily).filter((d) => d.startsWith(year)).length;
  const partial = scan?.state !== "COMPLETE";
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  const slides = [
    { theme: "red", kicker: "Your year in bets", big: `${year}<br>Wrapped`,
      text: `<b>${bets}</b> settled bets. Tap to start.` +
        (partial ? "<br>Heads up: the last scan did not finish, so this is partial." : "") },
    { theme: "ink", kicker: "Volume", big: `${bets} bets`,
      text: `You staked <b>${money(staked)}</b> across <b>${daysBet}</b> different days. The average slip was <b>${money(staked / bets)}</b>.` },
    { theme: "paper", kicker: "Hit rate", big: `${Math.round((won / bets) * 100)}%`,
      text: `<b>${won}</b> winners, <b>${lost}</b> losers. That is about <b>${Math.round((lost / Math.max(won + lost, 1)) * 10)}</b> losses in every 10 bets.` },
    { theme: "red", kicker: "Best month", big: first(best),
      text: `<b>${signed(best.net)}</b> from ${plural(best.bets, "bet")}.`,
      more: `Worst month: <b>${first(worst)}</b>, ${signed(worst.net)}.` },
    { theme: "paper", kicker: "Biggest swing", big: `<span class="${tone(w.bestSlip.net)}">${signed(w.bestSlip.net)}</span>`,
      text: `Your best single slip, on <b>${w.bestSlip.date}</b>: ${money(w.bestSlip.stake)} in, ${money(w.bestSlip.returned)} back.`,
      more: `Your biggest loss: <b>${money(w.worstSlip.net)}</b> on ${w.worstSlip.date}.` },
    { theme: "ink", kicker: "Streaks", big: `${w.loseStreak.length} <span class="neg">losses</span>`,
      text: `Your longest losing run, <b>${w.loseStreak.start}</b> to <b>${w.loseStreak.end}</b>.`,
      more: `Your longest winning run: <b>${w.winStreak.length}</b> in a row.` },
    { theme: "paper", kicker: "Habits", big: `${w.weekday.name}s`,
      text: `Your busiest weekday, with <b>${w.weekday.bets}</b> bets. Your busiest single day was <b>${w.busiestDay.date}</b> with <b>${w.busiestDay.bets}</b>.` +
        (w.nightBets ? ` <b>${w.nightBets}</b> bets were placed between midnight and 5 am.` : "") },
    { theme: "ink", kicker: "The final score", art: net >= 0 ? "money_stack.webp" : "money.webp",
      big: `<span class="${tone(net)}">${signed(net)}</span>`,
      text: `That is <b>${roi > 0 ? "+" : ""}${roi}%</b> on ${money(staked)} staked. <b>${mine.filter((m) => m.net > 0).length}</b> of ${mine.length} months finished in profit.`,
      more: `Take out your best slip, from ${w.bestSlip.date}, and your year is <b>${money(net - w.bestSlip.net)}</b>.`, last: true },
  ];

  const bars = document.getElementById("bars");
  bars.innerHTML = slides.map(() => "<i></i>").join("");
  let at = 0;

  const show = (i) => {
    at = Math.max(0, Math.min(slides.length - 1, i));
    const s = slides[at];
    stage.className = s.theme;
    stage.innerHTML = `<section class="slide"><p class="kicker">${s.kicker}</p><h1 class="big">${s.big}</h1>
      <p class="text">${s.text}</p>${s.more ? `<p class="text">${s.more}</p>` : ""}
      ${s.last ? '<button id="again" type="button">Watch again</button>' : ""}</section>
      ${s.art ? `<img class="art" src="${s.art}" alt="">` : ""}`;
    [...bars.children].forEach((bar, n) => bar.classList.toggle("done", n <= at));
    document.getElementById("again")?.addEventListener("click", (e) => { e.stopPropagation(); show(0); });
  };

  stage.addEventListener("click", (e) => show(at + (e.clientX < innerWidth * 0.3 ? -1 : 1)));
  addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === " ") show(at + 1);
    if (e.key === "ArrowLeft") show(at - 1);
    if (e.key === "Escape") location.href = "index.html";
  });
  show(0);
}
