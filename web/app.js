// Draws one card for all time and one per month, using data.js

const money = (value) =>
  (value < 0 ? "-" : "") +
  "₦" +
  Math.abs(value).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// A naira note, placed at x,y and tilted by `turn` degrees
const note = (x, y, turn = 0) => `
  <g transform="translate(${x} ${y}) rotate(${turn})">
    <rect width="110" height="56" rx="6" fill="#178a49" stroke="#0a0a0a" stroke-width="3"/>
    <rect x="8" y="8" width="94" height="40" rx="4" fill="none" stroke="#bff3d0" stroke-width="2"/>
    <circle cx="55" cy="28" r="15" fill="#bff3d0"/>
    <text x="55" y="35" text-anchor="middle" font-size="20" font-weight="700" fill="#0b4d29">₦</text>
  </g>`;

// A note flying away, with a wing on each side
const flying = (x, y, turn) => `
  <g transform="translate(${x} ${y}) rotate(${turn})" fill="#fff">
    <path d="M8 20 C-20 -14 -42 4 -34 8 C-46 14 -30 22 -24 20 C-30 32 -6 34 8 32Z"/>
    <path d="M102 20 C130 -14 152 4 144 8 C156 14 140 22 134 20 C140 32 116 34 102 32Z"/>
    ${note(0, 0)}
  </g>`;

// Profit: a growing pile of money. Loss: money flying off.
function art(isWin) {
  let drawing = "";
  if (isWin) {
    [3, 5, 8].forEach((height, column) => {
      for (let i = 0; i < height; i++) {
        drawing += note(column * 70 - 5, 210 - i * 18 - (column === 1 ? -6 : 0));
      }
    });
    drawing += note(10, 60, -18);
  } else {
    drawing = flying(95, 20, 14) + flying(35, 105, -16) + flying(92, 190, 8);
  }
  return `<svg viewBox="-20 0 280 280" aria-hidden="true">${drawing}</svg>`;
}

function card(title, { staked, returned, bets }) {
  const profit = returned - staked;
  const percent = staked ? (profit / staked) * 100 : 0;
  const isWin = profit >= 0;
  const colour = isWin ? "win" : "loss";
  const sign = percent > 0 ? "+" : "";

  return `
    <article class="card">
      <div class="inside">
        <div>
          <h2>${title}</h2>
          <p class="percent ${colour}">${sign}${Math.round(percent).toLocaleString("en-NG")}%</p>
          <dl>
            <div><dt>Staked</dt><dd>${money(staked)}</dd></div>
            <div><dt>Returned</dt><dd>${money(returned)}</dd></div>
            <div><dt>Profit</dt><dd class="${colour}">${money(profit)}</dd></div>
            <div><dt>Bets</dt><dd>${bets}</dd></div>
          </dl>
          <p class="line">${isWin ? "In the green. For now." : "The bookie says thank you."}</p>
        </div>
        ${art(isWin)}
      </div>
    </article>`;
}

function render({ months, count, total, duplicates, open }) {
  const all = { staked: 0, returned: 0, bets: count };
  for (const month of months) {
    all.staked += month.staked;
    all.returned += month.returned;
  }

  const partial = total && count < total;
  document.getElementById("cards").innerHTML =
    card(partial ? "Captured so far" : "All time", all) +
    months.map((month) => card(month.name, month)).join("");

  if (partial) {
    const warning = document.getElementById("warning");
    warning.textContent = `Only ${count} of ${total} settled bets captured. These figures are partial.`;
    warning.hidden = false;
  }

  document.getElementById("summary").textContent =
    `${duplicates} duplicates removed. ${open} unsettled bets left out.`;
}

if (window.PNL) render(window.PNL);
