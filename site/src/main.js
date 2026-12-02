import { REPO_URL } from "./config.js";
import { connectWallet, read, write } from "./contract.js";

const app = document.getElementById("app");
const walletBtn = document.getElementById("wallet");
document.getElementById("repo").href = REPO_URL;

let account = null;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");

const today = () => new Date().toISOString().slice(0, 10);

const nextDay = (d) => {
  const t = new Date(d + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
};

const chip = (c) => {
  const s = c.status || "OPEN";
  const retry = s === "OPEN" && c.last_attempt === "UNCLEAR";
  const label = retry ? "RETRY" : s;
  const cls = retry ? "unclear" : s.toLowerCase();
  return `<span class="chip ${cls}">${esc(label)}</span>`;
};

const claimCard = (c) => `
  <article class="card">
    <div class="row">${chip(c)}<span class="muted">deadline ${esc(c.deadline)}</span></div>
    <p class="text">${esc(c.text)}</p>
    <div class="row">
      <span class="muted">by <a href="#/profile/${esc(c.author)}">${esc(short(c.author))}</a></span>
      <a href="#/claim/${esc(c.id)}">open →</a>
    </div>
  </article>`;

async function feed() {
  app.innerHTML = `<h1>Recent claims</h1><p class="muted">Loading…</p>`;
  const claims = await read("get_recent", [20]);
  app.innerHTML =
    `<h1>Recent claims</h1>` +
    (claims.length
      ? claims.map(claimCard).join("")
      : `<div class="empty">No claims yet. <a href="#/new">Write the first one.</a></div>`);
}

async function claim(id) {
  app.innerHTML = `<p class="muted">Loading…</p>`;
  const c = await read("get_claim", [id]);
  if (!c) {
    app.innerHTML = `<p class="error">Claim not found.</p>`;
    return;
  }
  app.innerHTML = `
    <a href="#/">← feed</a>
    <h1>Claim #${esc(c.id)}</h1>
    <div class="row">${chip(c)}<span class="muted">deadline ${esc(c.deadline)} (end of day UTC)</span></div>
    <p class="text big">${esc(c.text)}</p>
    <h2>Criterion</h2><p>${esc(c.criterion)}</p>
    <h2>Source</h2><p><a href="${esc(c.source_url)}" target="_blank" rel="noreferrer">${esc(c.source_url)}</a></p>
    ${c.reason ? `<h2>Reason</h2><p>${esc(c.reason)}</p>` : ""}
    <p class="muted">by <a href="#/profile/${esc(c.author)}">${esc(c.author)}</a></p>
    <div id="action"></div>`;

  const action = document.getElementById("action");
  if (c.status !== "OPEN") {
    action.innerHTML = `<p class="muted">Final verdict: ${esc(c.status)}.</p>`;
    return;
  }
  if (today() <= c.deadline) {
    action.innerHTML = `<p class="muted">Resolvable from ${esc(nextDay(c.deadline))} UTC.</p>`;
    return;
  }
  action.innerHTML = `
    <button id="resolve" class="primary" type="button">Resolve now</button>
    <p id="status" class="muted"></p>`;
  document.getElementById("resolve").onclick = async () => {
    const btn = document.getElementById("resolve");
    const status = document.getElementById("status");
    btn.disabled = true;
    status.textContent = "Waiting for consensus…";
    try {
      await write("resolve", [id], (hash) => {
        status.textContent = `Sent ${short(hash)}, waiting for consensus…`;
      });
      route();
    } catch (err) {
      btn.disabled = false;
      status.textContent = err.message;
    }
  };
}

async function profile(addr) {
  if (!addr) {
    app.innerHTML = `<p class="error">Missing address.</p>`;
    return;
  }
  app.innerHTML = `<p class="muted">Loading…</p>`;
  const [p, claims] = await Promise.all([
    read("get_profile", [addr]),
    read("get_author_claims", [addr]),
  ]);
  const decided = p.hit + p.miss;
  const rate = decided ? Math.round((p.hit / decided) * 100) : null;
  app.innerHTML = `
    <a href="#/">← feed</a>
    <h1>${esc(short(p.address))}</h1>
    <p class="muted mono">${esc(p.address)}</p>
    <div class="stats">
      <div><b>${esc(p.hit)}</b><span>HIT</span></div>
      <div><b>${esc(p.miss)}</b><span>MISS</span></div>
      <div><b>${esc(p.unclear)}</b><span>UNCLEAR</span></div>
      <div><b>${rate === null ? "—" : rate + "%"}</b><span>hit rate</span></div>
    </div>
    <h2>Claims</h2>
    ${claims.length ? claims.map(claimCard).join("") : `<p class="muted">No claims yet.</p>`}`;
}

function newClaim() {
  app.innerHTML = `
    <h1>New claim</h1>
    <p class="muted">Write a dated claim and the exact criterion that decides it. No claims about named private individuals.</p>
    <form id="form">
      <label>Claim (max 280)<textarea name="text" maxlength="280" required rows="3"></textarea></label>
      <label>Criterion (max 280)<input name="criterion" maxlength="280" required placeholder="What exactly decides it?" /></label>
      <label>Source link<input name="source_url" type="url" required placeholder="https://…" /></label>
      <label>Deadline (resolves after this day, UTC)<input name="deadline" type="date" required /></label>
      <button class="primary" type="submit">Submit claim</button>
      <p id="status" class="muted"></p>
    </form>`;
  document.getElementById("form").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const status = document.getElementById("status");
    const btn = e.target.querySelector("button");
    if (!account) {
      status.textContent = "Connect your wallet first.";
      return;
    }
    btn.disabled = true;
    status.textContent = "Waiting for consensus…";
    try {
      await write(
        "submit_claim",
        [f.get("text"), f.get("criterion"), f.get("source_url"), f.get("deadline")],
        (hash) => {
          status.textContent = `Sent ${short(hash)}, waiting for consensus…`;
        },
      );
      location.hash = "#/";
    } catch (err) {
      btn.disabled = false;
      status.textContent = err.message;
    }
  };
}

async function route() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  try {
    if (parts[0] === "new") return newClaim();
    if (parts[0] === "claim") return claim(decodeURIComponent(parts[1] || ""));
    if (parts[0] === "profile") return profile(decodeURIComponent(parts[1] || ""));
    return feed();
  } catch (err) {
    app.innerHTML = `<p class="error">${esc(err.message)}</p>`;
  }
}

walletBtn.onclick = async () => {
  try {
    account = await connectWallet();
    walletBtn.textContent = short(account);
    walletBtn.disabled = true;
  } catch (err) {
    alert(err.message);
  }
};

window.addEventListener("hashchange", route);
route();
