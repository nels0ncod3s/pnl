// A tap-through story of your year, built from data.js

const { months = [], daily = {}, count = 0, scan, wrapped: w } = window.PNL || {};
const stage = document.getElementById("stage");

const money = (n) =>
  (n < 0 ? "-" : "") + "₦" +
  Math.abs(n).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (n) => (n > 0 ? "+" : "") + money(n);
const tone = (n) => (n >= 0 ? "pos" : "neg");

// Soft ambient music made live in the browser (no audio file, nothing copyrighted).
// Change VOLUME, CHORD_S (seconds per chord) or CHORDS to change the mood.
const music = (() => {
  const VOLUME = 2.2, CHORD_S = 6;
  const CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63], [130.81, 164.81, 196], [196, 246.94, 293.66]];
  let ctx, master, filter, next = 0, step = 0, on = true;

  const tone = (freq, at, length, peak, type = "sine") => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + Math.min(1.5, length / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain); gain.connect(filter);
    osc.start(at); osc.stop(at + length + 0.1);
  };

  const schedule = () => {
    while (next < ctx.currentTime + 3) {
      const chord = CHORDS[step++ % CHORDS.length];
      chord.forEach((f) => { tone(f, next, CHORD_S + 1.5, 0.05, "triangle"); tone(f * 2.003, next, CHORD_S + 1.5, 0.02); });
      tone(chord[0] / 2, next, CHORD_S + 1, 0.09);
      for (let i = 0; i < 8; i++) tone(chord[i % 3] * 2, next + i * (CHORD_S / 8), 1.4, 0.035);
      next += CHORD_S;
    }
  };

  return {
    start() {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0;
      // A limiter keeps the loudest moments from distorting at full volume
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -8; limiter.knee.value = 12; limiter.ratio.value = 10;
      limiter.attack.value = 0.005; limiter.release.value = 0.25;
      master.connect(limiter); limiter.connect(ctx.destination);
      filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 1400; filter.connect(master);
      master.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + 4);
      next = ctx.currentTime + 0.1; schedule(); setInterval(schedule, 1000);
    },
    toggle() { on = !on; master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, 0.3); return on; },
    visible(yes) { if (ctx) yes ? ctx.resume() : ctx.suspend(); },
  };
})();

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

  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const byMonth = MONTHS.map((n) => mine.find((m) => m.name.startsWith(n)));
  const peak = Math.max(...mine.map((m) => Math.abs(m.net)), 1);
  const chart = '<div class="chart">' + byMonth.map((m, i) =>
    `<div class="col"><span class="bar ${m ? (m.net >= 0 ? "up" : "down") : ""}" style="--h:${m ? (Math.abs(m.net) / peak) * 50 : 0}%;--i:${i}"></span><em>${MONTHS[i][0]}</em></div>`).join("") + "</div>";
  const monthsUp = mine.filter((m) => m.net > 0).length;

  const dayRows = Object.entries(daily).filter(([d]) => d.startsWith(year)).map(([d, v]) => ({ d, net: v[1] / 100 }));
  const daysUp = dayRows.filter((d) => d.net > 0).length, daysDown = dayRows.filter((d) => d.net < 0).length;
  const bestDay = dayRows.reduce((a, b) => (b.net > a.net ? b : a)), worstDay = dayRows.reduce((a, b) => (b.net < a.net ? b : a));
  const dayLabel = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
  const half = (from, to) => {
    const part = byMonth.slice(from, to).filter(Boolean);
    const st = part.reduce((a, m) => a + m.staked, 0), nt = part.reduce((a, m) => a + m.net, 0);
    return `<b class="${tone(nt)}">${signed(nt)}</b> on ${money(st)} staked`;
  };

  const slides = [
    { theme: "red", gate: true, kicker: "Your year in bets", big: `${year}<br>Wrapped`,
      text: `<b>${bets}</b> settled bets. Tap to start, with sound.` +
        (partial ? "<br>Heads up: the last scan did not finish, so this is partial." : "") },
    { theme: "ink", kicker: "Volume", big: `${bets} bets`,
      text: `You staked <b>${money(staked)}</b> across <b>${daysBet}</b> different days. The average slip was <b>${money(staked / bets)}</b>.` },
    { theme: "paper", kicker: "Hit rate", big: `${Math.round((won / bets) * 100)}%`,
      text: `<b>${won}</b> winners, <b>${lost}</b> losers. That is about <b>${Math.round((lost / Math.max(won + lost, 1)) * 10)}</b> losses in every 10 bets.` },
    { theme: "ink", kicker: "Month by month", big: `${monthsUp} of ${mine.length}`,
      text: `months finished in profit. Green is up, red is down.`, extra: chart },
    { theme: "red", kicker: "Best month", big: first(best),
      text: `<b>${signed(best.net)}</b> from ${plural(best.bets, "bet")}.`,
      more: `Worst month: <b>${first(worst)}</b>, ${signed(worst.net)}.` },
    { theme: "paper", kicker: "Two halves", big: "H1 vs H2",
      text: `January to June: ${half(0, 6)}.`, more: `July to December: ${half(6, 12)}.` },
    { theme: "ink", kicker: "Day by day", big: `${daysUp} <span class="pos">up</span> days`,
      text: `Of ${daysBet} days you bet, <b>${daysUp}</b> ended in profit and <b>${daysDown}</b> in the red.`,
      more: `Best day: <b>${dayLabel(bestDay.d)}</b>, ${signed(bestDay.net)}. Worst day: <b>${dayLabel(worstDay.d)}</b>, ${signed(worstDay.net)}.` },
    { theme: "paper", kicker: "Biggest swing", big: `<span class="${tone(w.bestSlip.net)}">${signed(w.bestSlip.net)}</span>`,
      text: `Your best single slip, on <b>${w.bestSlip.date}</b>: ${money(w.bestSlip.stake)} in, ${money(w.bestSlip.returned)} back.`,
      more: `Your biggest loss: <b>${money(w.worstSlip.net)}</b> on ${w.worstSlip.date}.` },
    { theme: "red", kicker: "Biggest stake", big: money(w.biggestStake.stake),
      text: `Your largest single stake, on <b>${w.biggestStake.date}</b>. That is <b>${Math.round(w.biggestStake.stake / (staked / bets))}x</b> your average slip.`,
      more: w.biggestStake.net >= 0 ? `It paid back ${money(w.biggestStake.returned)}.` : `It did not come back.` },
    { theme: "ink", kicker: "Streaks", big: `${w.loseStreak.length} <span class="neg">losses</span>`,
      text: `Your longest losing run, <b>${w.loseStreak.start}</b> to <b>${w.loseStreak.end}</b>.`,
      more: `Your longest winning run: <b>${w.winStreak.length}</b> in a row.` },
    { theme: "paper", kicker: "Habits", big: `${w.weekday.name}s`,
      text: `Your busiest weekday, with <b>${w.weekday.bets}</b> bets. Your busiest single day was <b>${w.busiestDay.date}</b> with <b>${w.busiestDay.bets}</b>.` },
    { theme: "red", kicker: "Time of day", big: hourLabel(w.peakHour.hour),
      text: `Your favourite hour to bet, with <b>${w.peakHour.bets}</b> slips.` +
        (w.nightBets ? ` <b>${w.nightBets}</b> were placed between midnight and 5 am.` : "") },
    { theme: "ink", kicker: "The final score", art: net >= 0 ? "money_stack.webp" : "money.webp",
      big: `<span class="${tone(net)}">${signed(net)}</span>`,
      text: `That is <b>${roi > 0 ? "+" : ""}${roi}%</b> on ${money(staked)} staked. <b>${monthsUp}</b> of ${mine.length} months finished in profit.`,
      more: `Take out your best slip, from ${w.bestSlip.date}, and your year is <b>${money(net - w.bestSlip.net)}</b>.`, last: true },
  ];

  // Reading time per slide: a base wait plus a little per character of text
  const BASE_MS = 3000, PER_CHAR_MS = 28, MIN_MS = 4000;
  const readMs = (s) =>
    Math.max(MIN_MS, BASE_MS + (s.text + (s.more || "")).replace(/<[^>]+>/g, "").length * PER_CHAR_MS);

  const bars = document.getElementById("bars");
  const toggle = document.getElementById("toggle");
  let at = 0, userPaused = false, holding = false, started = false;

  const syncPause = () => {
    document.body.classList.toggle("paused", userPaused || holding || document.hidden);
    toggle.textContent = userPaused ? "▶" : "❚❚";
    toggle.setAttribute("aria-label", userPaused ? "Play" : "Pause");
  };

  // Shrink a slide if needed so all of it fits the screen, on any device
  function fit() {
    const box = stage.querySelector(".fit");
    if (!box) return;
    box.style.setProperty("--fit", 1);
    const css = getComputedStyle(stage), px = (key) => parseFloat(css[key]);
    const art = stage.querySelector(".art");
    const artRoom = art && innerWidth > 700 ? art.getBoundingClientRect().width + innerWidth * 0.04 : 0;
    const roomH = stage.clientHeight - px("paddingTop") - px("paddingBottom");
    const roomW = stage.clientWidth - px("paddingLeft") - px("paddingRight") - artRoom;
    const scale = Math.min(1, roomH / box.scrollHeight, roomW / box.scrollWidth);
    box.style.setProperty("--fit", Math.max(scale, 0.3).toFixed(3));
  }
  addEventListener("resize", fit);
  document.fonts?.ready.then(fit);

  function show(i) {
    at = Math.max(0, Math.min(slides.length - 1, i));
    const s = slides[at];
    document.body.classList.remove("red", "ink", "paper", "flip");
    document.body.classList.add(s.theme);
    if (at % 2) document.body.classList.add("flip");

    stage.classList.toggle("has-art", Boolean(s.art));
    stage.innerHTML = `<section class="slide"><div class="fit"><p class="kicker">${s.kicker}</p><h1 class="big">${s.big}</h1>
      <p class="text">${s.text}</p>${s.more ? `<p class="text">${s.more}</p>` : ""}${s.extra || ""}
      ${s.last ? '<button id="again" type="button">Watch again</button>' : ""}</div></section>
      ${s.art ? `<img class="art" src="${s.art}" alt="">` : ""}`;

    // The current bar fills over the reading time, then the story moves on by itself
    bars.innerHTML = slides.map((_, n) => {
      const pill = n < at || (n === at && s.last) ? '<i class="done"></i>'
        : n === at && s.gate && !started ? "<i></i>"
        : n === at ? `<i><b style="--ms:${readMs(s)}ms"></b></i>` : "<i></i>";
      return `<button type="button" data-n="${n}" aria-label="Go to slide ${n + 1}">${pill}</button>`;
    }).join("");
    bars.querySelector("b")?.addEventListener("animationend", () => show(at + 1));

    fit();
    document.getElementById("prev").disabled = at === 0;
    document.getElementById("next").disabled = at === slides.length - 1;
    document.getElementById("again")?.addEventListener("click", () => show(0));
  }

  let muted = false;
  try { muted = localStorage.getItem("wrapped-muted") === "1"; } catch {}
  const begin = (to = 1) => {
    started = true; music.start();
    const button = document.getElementById("sound");
    button.hidden = false;
    if (muted) { music.toggle(); button.textContent = "🔇"; button.setAttribute("aria-label", "Play music"); }
    show(to);
  };
  const go = (to) => (!started && at === 0 && to > 0 ? begin(to) : show(to));

  // Tap the left 30% to go back, the rest to go forward. Press and hold to pause.
  let downAt = 0;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    downAt = Date.now(); holding = true; syncPause();
  });
  const release = (e, tap) => {
    if (!holding) return;
    holding = false; syncPause();
    if (tap && Date.now() - downAt < 250) go(at + (e.clientX < innerWidth * 0.3 ? -1 : 1));
  };
  stage.addEventListener("pointerup", (e) => release(e, true));
  stage.addEventListener("pointercancel", (e) => release(e, false));
  stage.addEventListener("pointerleave", (e) => release(e, false));

  bars.addEventListener("click", (e) => {
    const pill = e.target.closest("button");
    if (pill) go(Number(pill.dataset.n));
  });

  document.getElementById("prev").addEventListener("click", () => show(at - 1));
  document.getElementById("next").addEventListener("click", () => go(at + 1));
  toggle.addEventListener("click", () => { userPaused = !userPaused; syncPause(); });
  document.addEventListener("visibilitychange", () => { syncPause(); music.visible(!document.hidden); });
  document.getElementById("sound").addEventListener("click", (e) => {
    const on = music.toggle();
    try { localStorage.setItem("wrapped-muted", on ? "0" : "1"); } catch {}
    e.currentTarget.textContent = on ? "🔊" : "🔇";
    e.currentTarget.setAttribute("aria-label", on ? "Mute music" : "Play music");
  });
  addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") go(at + 1);
    if (e.key === "ArrowLeft") show(at - 1);
    if (e.key === " ") { e.preventDefault(); if (!started) begin(); else { userPaused = !userPaused; syncPause(); } }
    if (e.key === "Escape") location.href = "index.html";
  });

  // Background: a pixel mosaic like the PnL card, soft glows and drifting naira signs
  const rand = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  document.getElementById("bg").innerHTML =
    '<div class="glow one"></div><div class="glow two"></div><div class="grid">' +
    Array.from({ length: 64 }, () => `<i style="--o:${rand(0.15, 0.85)};--d:${rand(0, 6)}s;--t:${rand(3, 8)}s"></i>`).join("") +
    "</div>" +
    Array.from({ length: 8 }, () =>
      `<span class="drift" style="left:${rand(0, 95)}%;--s:${rand(28, 90)}px;--t:${rand(14, 26)}s;--d:-${rand(0, 20)}s">₦</span>`).join("");

  show(0);
}
