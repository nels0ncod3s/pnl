// Shows one PnL card for the month picked in the dropdown

const money = (value) =>
  (value < 0 ? "-" : "") + "₦" +
  Math.abs(value).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Profit art: stacks of naira notes (losses use money.webp)
function stacks() {
  let notes = "";
  [3, 5, 8].forEach((height, column) => {
    for (let i = 0; i < height; i++) {
      notes += `<g transform="translate(${column * 75} ${200 - i * 18})">
        <rect width="100" height="52" rx="6" fill="#178a49" stroke="#0b0b0d" stroke-width="3"/>
        <text x="50" y="34" text-anchor="middle" font-size="24" font-weight="700" fill="#bff3d0">₦</text></g>`;
    }
  });
  return `<svg class="art" viewBox="0 0 250 260" aria-hidden="true">${notes}</svg>`;
}

// Faded pixel squares behind the art, in a fixed pattern
const pixels = Array.from({ length: 64 }, (_, i) =>
  `<i style="opacity:${[0, 0.15, 0.55, 0.3, 0.8][(i * 7 + (i >> 3) * 3) % 5]}"></i>`
).join("");

function card(title, months) {
  const staked = months.reduce((sum, m) => sum + m.staked, 0);
  const returned = months.reduce((sum, m) => sum + m.returned, 0);
  const bets = months.reduce((sum, m) => sum + m.bets, 0);
  const profit = returned - staked;
  const percent = staked ? Math.round((profit / staked) * 100) : 0;
  const isWin = profit >= 0;
  const colour = isWin ? "win" : "loss";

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
          <div><dt>Bets</dt><dd>${bets}</dd></div>
        </dl>
        <p class="line">${isWin ? "In the green. For now." : "The bookie says thank you."}</p>
      </div>
      ${isWin ? stacks() : '<img class="art" src="money.webp" alt="Naira notes flying away">'}
    </article>`;
}

if (window.PNL) {
  const { months } = window.PNL; // newest month first
  const select = document.getElementById("month");

  months.forEach((month, index) => select.add(new Option(month.name, index)));
  select.add(new Option("All months", "all"));

  const show = () => {
    const all = select.value === "all";
    document.getElementById("card").innerHTML = all
      ? card("All months", months)
      : card(months[select.value].name, [months[select.value]]);
  };

  select.addEventListener("change", show);
  show();
}
