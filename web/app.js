// Shows one PnL card for the month picked in the dropdown

const money = (value) =>
  (value < 0 ? "-" : "") + "₦" +
  Math.abs(value).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Pixel background: 10 rows of 10 colours, taken from the card design
const pixels = `
220104 320005 3d0008 c21e2e 68030e 800313 cd1d2f 8a0512 79020f a10b1c
200003 330005 54020a 770310 970c1a e52a3d af0a1b c40f22 fe7681 850511
280003 620710 6b030e df2638 b61521 d51526 f94254 de1528 ce1121 dc2533
2d0003 52030b fe3c4c b91422 d81a2a dc1b2e d91a2a e01a2c d01728 c10f1d
290104 52020b 930c18 ce1827 f83f51 ec1f33 a62128 ef1e34 e31a2c fa4451
200004 a01322 910a1b bf1221 e5515d ef1e33 f72238 ff596b e71b2e d41120
270005 490109 870a14 ba1523 cb1825 fe4356 f12236 ea1f32 f73447 c10d1e
230105 b02633 700610 dc2435 b81221 ae1321 c51a2a 9e2028 b8182d db2133
240103 330006 56000b 760610 fd7380 ab101d aa101f ab0d1c fa626e 840511
1e0003 330105 3e0107 96121f 6f0310 860611 e82e40 8c0514 7d030f 72010e`
  .trim()
  .split(/\s+/)
  .map((colour) => `<i style="background:#${colour}"></i>`)
  .join("");

const { months = [], scan, count, total } = window.PNL || {};
const partial = scan ? scan.state !== "COMPLETE" : count < total;

function card(title, chosen) {
  const sum = (key) => chosen.reduce((all, month) => all + month[key], 0);
  const staked = sum("staked");
  const returned = sum("returned");
  const profit = returned - staked;
  const percent = staked ? Math.round((profit / staked) * 100) : 0;
  const isWin = profit >= 0;
  const colour = isWin ? "win" : "loss";
  const art = isWin
    ? '<img class="art stack" src="money_stack.webp" alt="Stacks of naira notes">'
    : '<img class="art flying" src="money.webp" alt="Naira notes flying away">';

  return `
    <article class="summary-card">
      <div class="pixels">${pixels}</div>
      <div class="info">
        <h2>${title}</h2>
        <p class="percent ${colour}">${percent > 0 ? "+" : ""}${percent.toLocaleString("en-NG")}%</p>
        <dl>
          <div><dt>Staked</dt><dd>${money(staked)}</dd></div>
          <div><dt>Returned</dt><dd>${money(returned)}</dd></div>
          <div><dt>Profit</dt><dd class="${colour}">${money(profit)}</dd></div>
          <div><dt>Bets</dt><dd>${sum("bets")}</dd></div>
        </dl>
        <p class="line">${isWin ? "In the green. For now." : "The bookie says thank you."}</p>
        ${partial ? '<p class="partial">Partial data: the last scan did not finish</p>' : ""}
      </div>
      ${art}
    </article>`;
}

const holder = document.getElementById("card");
const select = document.getElementById("month");

if (months.length) {
  holder.className = "frame";
  months.forEach((month, index) => select.add(new Option(month.name, index)));
  select.add(new Option("All months", "all"));

  const show = () => {
    holder.innerHTML = select.value === "all"
      ? card("All months", months)
      : card(months[select.value].name, [months[select.value]]);
  };

  select.addEventListener("change", show);
  show();
} else {
  select.hidden = true;
  if (window.PNL) holder.textContent = "No bets to show. Check the scan and run python pnl.py again.";
}
