import type { SiteDeck } from './buildSite';

const escapeJson = (data: unknown): string =>
  JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

export const renderPage = (decks: SiteDeck[], intervals: number[], maxBox: number): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Study Deck</title>
<meta name="description" content="Flashcards that remember what you keep missing.">
<meta name="theme-color" content="#11131a">
<link rel="icon" href="data:image/svg+xml,&lt;svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'&gt;&lt;text y='13' font-size='13'&gt;🗂️&lt;/text&gt;&lt;/svg&gt;">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap">
<style>
  *, *::before, *::after { box-sizing: border-box; }
  :root {
    --ground:#11131a; --raise:#191c25; --edge:#262b38;
    --ink:#eef1f7; --soft:#949db4;
    --warm:#f2a93b; --go:#4ade9b; --no:#f2866b;
    --radius:16px;
  }
  html, body { margin:0; height:100%; }
  body {
    background:var(--ground); color:var(--ink);
    font-family:Inter,ui-sans-serif,system-ui,sans-serif;
    -webkit-text-size-adjust:100%;
    display:flex; flex-direction:column; align-items:center;
    padding:20px 16px calc(32px + env(safe-area-inset-bottom));
  }
  .wrap { width:100%; max-width:580px; display:flex; flex-direction:column; gap:20px; }
  h1 { font-family:Fraunces,Georgia,serif; font-weight:600; font-size:clamp(22px,5vw,30px); margin:0; letter-spacing:-.01em; text-wrap:balance; }
  .sub { color:var(--soft); font-size:13px; margin:4px 0 0; }
  .eyebrow { font-size:10px; letter-spacing:.18em; text-transform:uppercase; color:var(--soft); margin:0 0 6px; }

  button { font:inherit; cursor:pointer; border:0; background:none; color:inherit; }
  button:focus-visible, .deck:focus-visible { outline:2px solid var(--warm); outline-offset:3px; }

  .deck { width:100%; text-align:left; background:var(--raise); border:1px solid var(--edge);
          border-radius:var(--radius); padding:16px 18px; display:flex; align-items:center; gap:14px;
          transition:border-color .15s, transform .1s; }
  .deck:hover { border-color:var(--warm); }
  .deck:active { transform:scale(.995); }
  .deck-main { flex:1; min-width:0; }
  .deck-title { font-weight:600; font-size:15px; }
  .deck-meta { color:var(--soft); font-size:12px; margin-top:3px; }
  .badge { flex:none; font-size:11px; font-weight:600; padding:5px 10px; border-radius:99px;
           background:rgba(242,169,59,.14); color:var(--warm); }
  .badge.rest { background:rgba(148,157,180,.12); color:var(--soft); }

  .bar { height:4px; background:var(--edge); border-radius:99px; overflow:hidden; }
  .bar > i { display:block; height:100%; width:0; background:linear-gradient(90deg,var(--warm),var(--go)); transition:width .35s ease; }
  .status { display:flex; justify-content:space-between; font-size:12px; color:var(--soft); margin-bottom:7px; }
  .tally { display:flex; gap:12px; font-variant-numeric:tabular-nums; }
  .tally .y { color:var(--go); } .tally .n { color:var(--no); }

  .card { position:relative; min-height:280px; border-radius:var(--radius); border:1px solid var(--edge);
          background:var(--raise); padding:34px 28px; display:flex; flex-direction:column;
          align-items:center; justify-content:center; text-align:center; gap:16px; cursor:pointer; }
  .card.back { border-color:rgba(74,222,155,.35); background:linear-gradient(170deg,#152a22,#111d19); }
  .face { font-size:clamp(17px,3.6vw,22px); line-height:1.5; margin:0; max-width:34ch; }
  .card.back .face { font-size:clamp(15px,3.2vw,19px); color:#d6f5e6; }
  .flip-hint { position:absolute; bottom:14px; font-size:10px; letter-spacing:.16em; color:#4c5468; }
  .chapter { position:absolute; top:14px; right:16px; font-size:10px; color:var(--soft); max-width:50%; text-align:right; }

  .row { display:flex; gap:10px; }
  .row > button { flex:1; padding:15px 12px; border-radius:12px; font-weight:600; font-size:14px; border:1px solid; }
  .miss { border-color:rgba(242,134,107,.5); color:var(--no); background:rgba(242,134,107,.08); }
  .got  { border-color:rgba(74,222,155,.5); color:var(--go); background:rgba(74,222,155,.08); }
  .ghost { padding:12px; border-radius:12px; border:1px solid var(--edge); color:var(--soft); font-size:13px; width:100%; }

  .done { text-align:center; padding:44px 24px; background:var(--raise); border:1px solid var(--edge); border-radius:var(--radius); }
  .done h2 { font-family:Fraunces,Georgia,serif; font-weight:600; margin:0 0 8px; color:var(--go); }
  .done p { color:var(--soft); font-size:13px; margin:0 0 22px; }
  .link { color:var(--soft); font-size:13px; text-decoration:underline; text-underline-offset:3px; }
  [hidden] { display:none !important; }
  @media (prefers-reduced-motion: reduce) { * { transition:none !important; animation:none !important; } }
</style>
</head>
<body>
<div class="wrap">

  <header id="home-head">
    <p class="eyebrow">Study deck</p>
    <h1>What are we learning today?</h1>
    <p class="sub" id="home-sub"></p>
  </header>

  <section id="home" style="display:flex;flex-direction:column;gap:10px"></section>

  <section id="study" hidden>
    <button class="link" id="back" style="align-self:flex-start;margin-bottom:14px">&larr; All decks</button>
    <div id="progress" style="margin-bottom:16px">
      <div class="status">
        <span id="count"></span>
        <span class="tally"><span class="y" id="y">0</span><span class="n" id="n">0</span></span>
      </div>
      <div class="bar"><i id="fill"></i></div>
    </div>

    <div id="card" class="card" role="button" tabindex="0" aria-live="polite">
      <span class="chapter" id="chapter"></span>
      <p class="face" id="face"></p>
      <span class="flip-hint" id="hint">TAP OR PRESS SPACE</span>
    </div>

    <div style="margin-top:16px">
      <div class="row" id="grade" hidden>
        <button class="miss" id="miss">Missed it</button>
        <button class="got"  id="got">Got it</button>
      </div>
      <button class="ghost" id="skip">Show answer</button>
    </div>
  </section>

  <section id="done" hidden>
    <div class="done">
      <h2>Deck complete</h2>
      <p id="done-note"></p>
      <button class="got" style="padding:13px 26px;border-radius:12px;border:1px solid rgba(74,222,155,.5)" id="again">Study again</button>
      <div style="margin-top:18px"><button class="link" id="done-back">Back to decks</button></div>
    </div>
  </section>

</div>

<script>
(function () {
  "use strict";
  var DECKS = ${escapeJson(decks)};
  var INTERVALS = ${escapeJson(intervals)};
  var MAX_BOX = ${maxBox};
  var DAY = 86400000;
  var KEY = "quizzer.progress.v1";

  // ---- progress (per device, never leaves the browser) -------------------
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; }
    catch (e) { return {}; }
  }
  function save(p) {
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* private mode */ }
  }
  var progress = load();

  // ---- Leitner scheduling (mirrors server/src/services/scheduler.ts) ------
  function review(prev, recalled, now) {
    if (!recalled) return { box: 1, due: now };
    var box = Math.min((prev ? prev.box : 1) + 1, MAX_BOX);
    return { box: box, due: now + INTERVALS[box - 1] * DAY };
  }
  function isDue(id, now) {
    var p = progress[id];
    return !p || p.due <= now;
  }
  function dueCount(deck) {
    var now = Date.now(), n = 0;
    for (var i = 0; i < deck.cards.length; i++) if (isDue(deck.cards[i].id, now)) n++;
    return n;
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // ---- elements ----------------------------------------------------------
  var $ = function (id) { return document.getElementById(id); };
  var home = $("home"), study = $("study"), doneEl = $("done"), homeHead = $("home-head");
  var faceEl = $("face"), chapterEl = $("chapter"), cardEl = $("card"), hintEl = $("hint");
  var gradeEl = $("grade"), skipEl = $("skip");

  var deck = null, queue = [], idx = 0, flipped = false, tally = { y: 0, n: 0 };

  // ---- deck list ---------------------------------------------------------
  function renderHome() {
    home.innerHTML = "";
    var totalDue = 0;
    DECKS.forEach(function (d) {
      var due = dueCount(d);
      totalDue += due;
      var b = document.createElement("button");
      b.className = "deck";
      b.innerHTML =
        '<span class="deck-main"><span class="deck-title"></span>' +
        '<div class="deck-meta"></div></span>' +
        '<span class="badge' + (due ? '' : ' rest') + '"></span>';
      b.querySelector(".deck-title").textContent = d.title;
      b.querySelector(".deck-meta").textContent =
        d.cards.length + (d.cards.length === 1 ? " card" : " cards");
      b.querySelector(".badge").textContent = due ? due + " due" : "all caught up";
      b.onclick = function () { start(d); };
      home.appendChild(b);
    });
    $("home-sub").textContent = totalDue
      ? totalDue + (totalDue === 1 ? " card" : " cards") + " ready to review"
      : "Nothing due right now — come back tomorrow.";
    show(home, homeHead);
  }

  function show(/* ...els */) {
    [home, homeHead, study, doneEl].forEach(function (el) { el.hidden = true; });
    for (var i = 0; i < arguments.length; i++) arguments[i].hidden = false;
    home.style.display = home.hidden ? "none" : "flex";
  }

  // ---- session -----------------------------------------------------------
  function start(d) {
    deck = d;
    var now = Date.now();
    queue = shuffle(d.cards.filter(function (c) { return isDue(c.id, now); }));
    // Nothing due: let them run the whole deck anyway rather than hit a wall.
    if (queue.length === 0) queue = shuffle(d.cards.slice());
    idx = 0; tally = { y: 0, n: 0 };
    show(study);
    render();
  }

  function render() {
    if (idx >= queue.length) return finish();
    var c = queue[idx];
    flipped = false;
    cardEl.className = "card";
    faceEl.textContent = c.front;
    chapterEl.textContent = c.chapter;
    hintEl.hidden = false;
    gradeEl.hidden = true;
    skipEl.hidden = false;
    $("count").textContent = (idx + 1) + " / " + queue.length;
    $("y").textContent = "\\u2713 " + tally.y;
    $("n").textContent = "\\u2717 " + tally.n;
    $("fill").style.width = (idx / queue.length * 100) + "%";
  }

  function flip() {
    if (flipped || idx >= queue.length) return;
    flipped = true;
    cardEl.className = "card back";
    faceEl.textContent = queue[idx].back;
    hintEl.hidden = true;
    gradeEl.hidden = false;
    skipEl.hidden = true;
  }

  function grade(recalled) {
    if (idx >= queue.length) return;
    var c = queue[idx];
    progress[c.id] = review(progress[c.id], recalled, Date.now());
    save(progress);
    tally[recalled ? "y" : "n"]++;
    // A missed card comes back before the session ends - that is the point.
    if (!recalled) queue.push(c);
    idx++;
    render();
  }

  function finish() {
    $("fill").style.width = "100%";
    $("done-note").textContent =
      tally.y + " known \\u00b7 " + tally.n + " to revisit" +
      (tally.n ? ". The ones you missed will come back sooner." : ". Nicely done.");
    show(doneEl);
  }

  // ---- input -------------------------------------------------------------
  cardEl.onclick = flip;
  cardEl.onkeydown = function (e) {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); }
  };
  skipEl.onclick = flip;
  $("got").onclick = function () { grade(true); };
  $("miss").onclick = function () { grade(false); };
  $("back").onclick = renderHome;
  $("done-back").onclick = renderHome;
  $("again").onclick = function () { start(deck); };

  document.addEventListener("keydown", function (e) {
    if (study.hidden) return;
    if (e.key === " ") { e.preventDefault(); flip(); }
    else if (flipped && (e.key === "1" || e.key.toLowerCase() === "j")) grade(false);
    else if (flipped && (e.key === "2" || e.key.toLowerCase() === "k")) grade(true);
  });

  renderHome();
})();
</script>
</body>
</html>
`;
