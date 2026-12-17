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

const { months = [], scan } = window.PNL || {};
const el = id => document.getElementById(id);
const select = el("month");
const partial = scan?.state !== "COMPLETE";
const tone = n => n > 0 ? "win" : n < 0 ? "loss" : "flat";
const signed = n => (n > 0 ? "+" : "") + money(n);
const years = new Set(months.map(m => m.name.slice(-4)));
const safe = str => String(str).replace(/[&<>"]/g, c =>
  ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"}[c]));

// Add monetary values in kobo to avoid floating-point residue on the all-month view.
function totals(chosen) {
  const sum = key => chosen.reduce((a, m) => a + m[key], 0);
  const amount = key => chosen.reduce((a, m) => a + Math.round(m[key] * 100), 0) / 100;
  return {staked:amount("staked"), returned:amount("returned"), net:amount("net"),
    winProfit:amount("winProfit"), bets:sum("bets"), won:sum("won"), lost:sum("lost"), even:sum("even")};
}

function card(title, m) {
  const roi = m.staked ? m.net / m.staked * 100 : null;
  const pct = roi === null ? "—" : (roi > 0 ? "+" : "") +
    roi.toLocaleString("en-NG", {maximumFractionDigits: 1}) + "%";
  const line = m.net > 0 ? "In the green. For now." :
    m.net < 0 ? "The bookie says thank you." : "Back where you started.";
  return `<article class="summary-card">
    <div class="pixels" aria-hidden="true">${pixels}</div>
    <img class="art ${m.net < 0 ? "flying" : "stack"}" src="${m.net < 0 ? "money" : "money_stack"}.webp" alt="">
    <div class="info">
      <h2>${safe(title)}</h2>
      <p class="percent ${tone(m.net)}">${pct}<small>ROI</small></p>
      <dl class="money">
        <div><dt>Staked</dt><dd>${money(m.staked)}</dd></div>
        <div><dt>Payout</dt><dd>${money(m.returned)}</dd></div>
        <div><dt>Net P&amp;L</dt><dd class="${tone(m.net)}">${signed(m.net)}</dd></div>
        <div><dt>Profit on wins</dt><dd>${money(m.winProfit)}</dd></div>
      </dl>
      <dl class="counts">
        <div><dt>Played</dt><dd>${m.bets}</dd></div>
        <div><dt>Won</dt><dd class="win">${m.won}</dd></div>
        <div><dt>Lost</dt><dd class="loss">${m.lost}</dd></div>
        <div><dt>Break-even</dt><dd>${m.even}</dd></div>
      </dl>
      <p class="line">${line}</p>
    </div>
  </article>`;
}

function init() {
  if (!months.length) {
    if (scan) el("card").textContent = "No settled bets in this scan.";
    return;
  }
  if (months.some(m => !Number.isFinite(m.net) || m.bets !== m.won + m.lost + m.even)) {
    el("card").textContent = "Run python pnl.py to update your bet counts.";
    return;
  }
  const all = totals(months);
  const max = Math.max(1, ...months.map(m => Math.abs(m.net)));
  el("picker").hidden = false;
  document.querySelector("aside").hidden = false;
  el("card").className = "frame";
  el("year").textContent = years.size === 1 ? [...years][0] : "NGN";
  const buttons = [];
  function show(id) {
    select.value = id;
    const combined = id === "all";
    el("card").innerHTML = card(combined ? "All months" : months[id].name, combined ? all : months[id]);
    buttons.forEach((b,i) => b.setAttribute("aria-pressed", String(id === String(i))));
    el("all").setAttribute("aria-pressed", String(combined));
  }
  months.forEach((m,i) => {
    select.add(new Option(m.name, String(i)));
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "row " + tone(m.net);
    btn.setAttribute("aria-label", m.name + " net " + signed(m.net));
    const label = m.name.slice(0,3) + (years.size > 1 ? " ’" + m.name.slice(-2) : "");
    btn.innerHTML = `<span>${safe(label)}</span><i aria-hidden="true"><b style="width:${Math.abs(m.net)/max*50}%"></b></i><strong>${signed(m.net)}</strong>`;
    btn.onclick = () => show(String(i));
    buttons.push(btn);
    el("list").append(btn);
  });
  select.add(new Option("All months","all"));
  el("all").querySelector("strong").textContent = signed(all.net);
  el("all").onclick = () => show("all");
  select.addEventListener("change", () => show(select.value));
  show("0");
}
if (partial && (months.length || scan)) {
  el("warning").hidden = false;
  el("warning").textContent = "Totals may be partial. " + (scan?.reason || "Scan status unavailable.");
}
init();

const daily = window.PNL?.daily || {};
const dates = Object.keys(daily).sort();
const plot = el("plot");
const dayMs = 86400000;
let metric = "roi", pickPoint = null, active = 0, lastIndex = 0;

function series(range) {
  if (!dates.length) return [];
  const end = Date.parse(dates.at(-1));
  const start = range === "all" ? Date.parse(dates[0]) : end - (Number(range)-1)*dayMs;
  let stake = 0, net = 0;
  const rows = [];
  for(let t=start;t<=end;t+=dayMs) {
    const date = new Date(t);
    const [s,n] = daily[date.toISOString().slice(0,10)] || [0,0];
    stake += s;
    net += n;
    rows.push({date, profit:net/100, roi:stake ? 100*net/stake : null});
  }
  return rows;
}

function renderGraph() {
  if (el("graphPanel").hidden) return;
  const rows = series(el("range").value);
  const w = plot.clientWidth, h = plot.clientHeight;
  if (!w || !h) return;
  plot.setAttribute("viewBox", "0 0 "+w+" "+h);
  if (!rows.length) {
    el("date").textContent = "Run python pnl.py to load daily results.";
    el("value").textContent = "—";
    plot.replaceChildren();
    return;
  }
  const small = w < 550;
  const left = small ? 59 : 85, right = w-12, top = 14, bottom = h-32;
  const vals = rows.map(row => row[metric] ?? 0);
  const min = Math.min(0,...vals), max = Math.max(0,...vals);
  const pad = (max-min || 1)*.06;
  const lo = min-pad, hi = max+pad;
  lastIndex = rows.length-1;
  const x = i => lastIndex ? left+(right-left)*i/lastIndex : right;
  const y = v => top + (hi-v)/(hi-lo)*(bottom-top);
  const label = (i, full=false) => rows[i].date.toLocaleDateString("en-GB", {
    day:"2-digit",month:"short",year:full?"numeric":undefined,timeZone:"UTC"
  });
  const compact = v => v.toLocaleString("en-NG",{notation:"compact",maximumFractionDigits:1});
  const ticks = h < 280 ? 4 : 6;
  const raw = (hi-lo)/ticks, base = 10**Math.floor(Math.log10(raw));
  const step = [1,2,2.5,5,10].find(k=>k*base>=raw)*base;
  let grid = "";
  for(let k=Math.ceil(lo/step);k<=Math.floor(hi/step);k++) {
    const v = k*step, py = y(v);
    const tick = metric==="roi" ? compact(v)+"%" : "₦"+compact(v);
    grid += `<path d="M${left} ${py}H${right}" stroke="${k===0?"#545456":"#323234"}" stroke-dasharray="${k===0?"none":"3 4"}"/>
      <text x="${left-12}" y="${py+4}" text-anchor="end">${tick}</text>`;
  }
  const count = Math.min(lastIndex,small?2:5);
  for(let k=0;k<=count;k++){
    const i=count?Math.round(k*lastIndex/count):0;
    grid += `<text x="${x(i)}" y="${h-5}" text-anchor="${k===count?"end":k?"middle":"start"}">${label(i)}</text>`;
  }
  const path = vals.map((v,i)=>(i?"L":"M")+x(i)+" "+y(v)).join(" ");
  plot.innerHTML = `<defs><linearGradient id="fade" x2="0%" y2="100%">
      <stop stop-color="#fa263b" stop-opacity=".64"/><stop offset="1" stop-color="#e41827" stop-opacity=".02"/>
    </linearGradient></defs>${grid}
    <path d="${path} L${right} ${bottom} H${x(0)} Z" fill="url(#fade)"/>
    <path d="${path}" stroke="#ff4858" stroke-width="2.5" stroke-linejoin="round" fill="none"/>
    <line id="guide" y1="${top}" y2="${bottom}" stroke="#ffc4cb" stroke-dasharray="3 4"/>
    <circle id="dot" r="6" stroke="#111" stroke-width="3" fill="#fff"/>`;
  plot.setAttribute("aria-valuemax",lastIndex);
  function highlight(i){
    active = Math.min(lastIndex,Math.max(0,i));
    const px=x(active), v=rows[active][metric];
    const value = v===null ? "—" : metric==="profit" ? signed(v) : (v>0?"+":"")+v.toFixed(2)+"%";
    el("date").textContent=label(active,true);
    el("value").textContent=value;
    el("guide").setAttribute("x1",px);
    el("guide").setAttribute("x2",px);
    el("dot").setAttribute("cx",px);
    el("dot").setAttribute("cy",y(v??0));
    plot.setAttribute("aria-valuenow",active);
    plot.setAttribute("aria-valuetext",label(active,true)+" "+value);
  }
  pickPoint = highlight;
  plot.onpointermove = plot.onpointerdown = e => {
    const offset=e.clientX-plot.getBoundingClientRect().left-left;
    highlight(Math.round(offset/(right-left)*lastIndex));
  };
  plot.onpointerleave = e => { if(e.pointerType==="mouse") highlight(lastIndex); };
  highlight(lastIndex);
}
plot.onkeydown = e => {
  const index = {ArrowLeft:active-1,ArrowRight:active+1,Home:0,End:lastIndex}[e.key];
  if(index!==undefined && pickPoint){e.preventDefault();pickPoint(index);}
};
for(const mode of ["roi","profit"]) {
  el(mode).onclick = () => {
    metric = mode;
    for(const id of ["roi","profit"]) el(id).setAttribute("aria-pressed",String(mode===id));
    renderGraph();
  };
}
el("range").onchange = renderGraph;
function navigate(){
  const analytics = location.hash === "#analytics";
  el("title").textContent=analytics?"Analytics":"Performance";
  document.title=el("title").textContent+" · SportyBet PnL";
  el("overviewPanel").hidden=analytics;
  el("graphPanel").hidden=!analytics;
  el("range").hidden=!analytics;
  el("picker").hidden=analytics || !select.options.length;
  el("homeLink").setAttribute("aria-current",analytics?"false":"page");
  el("analyticsLink").setAttribute("aria-current",analytics?"page":"false");
  renderGraph();
}
window.addEventListener("hashchange",navigate);
new ResizeObserver(renderGraph).observe(plot);
navigate();
