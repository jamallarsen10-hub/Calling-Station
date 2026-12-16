const outcomes = [
  "No answer",
  "Voicemail",
  "Interested",
  "Callback requested",
  "Appointment",
  "Needs work",
  "Not interested",
  "Wrong number",
  "Do not call",
];
const blocked = ["Wrong number", "Do not call", "Not interested"];
const talk = [
  "Interested",
  "Callback requested",
  "Appointment",
  "Needs work",
  "Not interested",
  "Do not call",
  "Spoke",
];
const read = (k, v) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? v;
  } catch {
    return v;
  }
};
let log = read("station-log-v1", []),
  advance = 0,
  started = 0,
  end = 0,
  remain = 3000;
function save(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    el("guide").textContent =
      "Storage full or blocked. Copy notes before leaving.";
    return false;
  }
}
const day = () => new Date().toLocaleDateString("en-CA");
const rec = (j) => cache[key(j)] || read(key(j), {});
const fmt = (n) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
function byCard(x, j) {
  return (
    identity(j) != null && (x.card ? x.card === identity(j) : slot(j) === x.j)
  );
}
// Log timestamps are outcome/timer end times, not carrier-confirmed calls.
const callDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
function lastCall(j) {
  const card = identity(j);
  if (!card || !Array.isArray(log)) return "";
  const original = slot(j);
  let latest;
  for (const x of log) {
    if (
      !x ||
      !Number.isFinite(x.at) ||
      x.at <= 0 ||
      x.at > Date.now() ||
      !x.out
    )
      continue;
    if (
      (x.card ? x.card === card : x.j === original) &&
      (!latest || x.at >= latest.at)
    )
      latest = x;
  }
  return latest
    ? "Last call logged · " + callDate.format(latest.at) + " · " + latest.out
    : "";
}
function stats() {
  if (el("lastCall"))
    el("lastCall").textContent =
      lastCall(i) ||
      (identity(i) ? "No call logged here" : "Call history unavailable");
  let a = log.filter((x) => x.day === day()),
    n = a.length,
    c = a.filter((x) => talk.includes(x.out)).length;
  el("stats").textContent =
    "Today   " +
    n +
    (n === 1 ? " call" : " calls") +
    " · " +
    c +
    (c === 1 ? " conversation" : " conversations") +
    " · " +
    new Set(
      a
        .filter((x) =>
          ["Interested", "Needs work", "Appointment"].includes(x.out),
        )
        .map((x) => x.card || x.j),
    ).size +
    " interested   ·   " +
    a.filter((x) => x.out === "Appointment").length +
    " booked   ·   " +
    (n ? Math.round((100 * c) / n) : 0) +
    "% contact";
  globalThis.rentalReview?.();
  if (globalThis.delivery) return delivery.queue();
  el("review").replaceChildren();
  rows.forEach((r, j) => {
    let d = rec(j);
    if (
      blocked.includes(d.result) ||
      (!d.due &&
        ![
          "No answer",
          "Voicemail",
          "Callback requested",
          "Appointment",
          "Needs work",
          "Interested",
        ].includes(d.result))
    )
      return;
    let b = document.createElement("button");
    b.textContent =
      "#" +
      (j + 1) +
      " " +
      d.result +
      " · " +
      (d.due || "Review") +
      " " +
      (d.when || "");
    b.onclick = () => {
      el("search").value = "";
      show(j);
    };
    el("review").append(b);
  });
}
function stop() {
  advance = 0;
  el("cancel").hidden = true;
  el("guide").textContent = "";
}
function queue() {
  stop();
  let next = nextCard();
  if (next == null) {
    el("guide").textContent = "No more unreviewed matches.";
    return;
  }
  advance = Date.now() + 10000;
  el("cancel").hidden = false;
  tick();
}
function nextCard() {
  return visible.find(
    (j) =>
      j > i &&
      slot(j) >= 0 &&
      !globalThis.delivery?.held(j) &&
      !blocked.includes(rec(j).result) &&
      (!rec(j).result || rec(j).result === "On hold") &&
      !log.some((x) => byCard(x, j) && x.day === day()),
  );
}
function tick() {
  let now = Date.now();
  if (started)
    el("timer").textContent = "Stop " + fmt(Math.floor((now - started) / 1000));
  if (end) {
    remain = Math.max(0, Math.ceil((end - now) / 1000));
    if (!remain) {
      end = 0;
      stop();
      el("guide").textContent = "50 minutes complete. Take a break.";
    }
  }
  el("focus").textContent =
    (end
      ? "Pause "
      : remain === 3000
        ? "Start "
        : remain
          ? "Resume "
          : "Restart ") + fmt(remain || 3000);
  if (advance) {
    let left = Math.ceil((advance - now) / 1000);
    if (left > 0)
      el("guide").textContent =
        "Next card in " + left + "s · no automatic call";
    else {
      let n = nextCard();
      stop();
      if (n != null) show(n);
    }
  }
}
let pausedSeconds = 0,
  stoppedAt = 0;
function resetTimer() {
  started = 0;
  el("timer").textContent = "Start call timer";
}
el("timer").onclick = () => {
  stop();
  if (started) {
    stoppedAt = Date.now();
    pausedSeconds = Math.floor((Date.now() - started) / 1000);
    resetTimer();
  } else {
    pausedSeconds = stoppedAt = 0;
    el("finish").disabled = false;
    started = Date.now();
  }
  tick();
};
el("focus").onclick = () => {
  if (end) {
    end = 0;
    stop();
  } else end = Date.now() + (remain || 3000) * 1000;
  tick();
};
el("cancel").onclick = stop;
function finish() {
  if (el("finish").disabled || globalThis.delivery?.beforeFinish() === false)
    return;
  let out = el("result").value;
  if (out === "On hold") return;
  if (["Callback requested", "Appointment"].includes(out) && !el("due").value) {
    el("guide").textContent = "Choose a date, then save.";
    el("due").focus();
    return;
  }
  el("result").oninput();
  if (el("statusMsg").textContent !== "Saved locally") return;
  let entry = {
    id: globalThis.crypto?.randomUUID() || String(Date.now()),
    card: identity(i),
    day: day(),
    j: i,
    out,
    at: stoppedAt || Date.now(),
    seconds: started
      ? Math.floor((Date.now() - started) / 1000)
      : pausedSeconds || null,
  };
  try {
    log = JSON.parse(localStorage.getItem("station-log-v1") || "[]");
    if (!Array.isArray(log)) throw Error();
  } catch {
    el("guide").textContent = "Cannot read call history. Log paused.";
    return;
  }
  if (!save("station-log-v1", [...log, entry])) return;
  globalThis.noteLabel?.();
  pausedSeconds = stoppedAt = 0;
  log.push(entry);
  resetTimer();
  stats();
  draw();
  el("finish").disabled = true;
  if (el("auto").checked) queue();
  else el("guide").textContent = "Saved · select Next when ready.";
}
el("finish").onclick = finish;
const prompts = [
  "Review later. Check permission before retrying.",
  "If authorized, leave your name, brokerage, reason and callback number.",
  "What would make a move worthwhile, and when?",
  "Confirm date, time and contact channel.",
  "Confirm time, attendees and what to prepare.",
  "Which work affects your decision to sell? Ask permission before any introduction.",
  "Thank them and end the call.",
  "Verify the record. Do not retry this number.",
  "Stop contact. Record do_not_call in Lead Pipeline too.",
];
function choose(k) {
  if (globalThis.delivery?.held(i) || slot(i) < 0) return;
  if (
    el("finish").disabled &&
    el("result").value === outcomes[k] &&
    !started &&
    !pausedSeconds
  )
    return;
  stop();
  el("result").value = outcomes[k];
  el("result").oninput();
  const rental = slot(i) >= 11 && rows[i][1] !== "Hosting";
  el("guide").textContent =
    rental && [2, 5].includes(k)
      ? "Capture their exact words, timing and any next step they agreed to."
      : prompts[k];
  el("finish").disabled = false;
  if (k === 3 || k === 4) el("due").focus();
  if (globalThis.delivery && [2, 3, 4, 5].includes(k)) {
    el("editMemory").open = true;
    if (k === 5) globalThis.chooseWorksheet?.(1);
  }
  if ([0, 6, 7, 8].includes(k)) finish();
}
outcomes.forEach((out, k) => {
  if (!Array.from(el("result").options).some((o) => o.value === out))
    el("result").add(new Option(out, out));
  let b = document.createElement("button");
  b.textContent = k + 1 + " " + out;
  b.onclick = () => choose(k);
  el("actions").append(b);
});
function loaded() {
  pausedSeconds = stoppedAt = 0;
  stop();
  resetTimer();
  save("station-index", i);
  save("station-current-v2", identity(i));
  globalThis.delivery?.load();
  el("finish").disabled = log.some(
    (x) => byCard(x, i) && x.day === day() && x.out === el("result").value,
  );
  stats();
  if (slot(i) < 0 || globalThis.delivery?.held(i)) el("finish").disabled = true;
  el("desk").scrollTop = 0;
  el("scriptPane").scrollTop = 0;
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    stop();
    return;
  }
  if (globalThis.delivery && document.querySelector("dialog[open]")) return;
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.repeat ||
    /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
  )
    return;
  if (/^[1-9]$/.test(e.key)) choose(Number(e.key) - 1);
});
document.addEventListener("input", () => stop(), true);
el("result").addEventListener("input", () => (el("finish").disabled = false));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
const filterPreference = "station-hide-called-today-v1";
el("hideCalled").checked = read(filterPreference, false) === true;
el("hideCalled").onchange = () => {
  stop();
  save(filterPreference, el("hideCalled").checked);
  // Only rebuild the list. Changing the open card would clear the call timer and consent.
  draw();
};
let listDay = day();
function refreshDay() {
  const now = day();
  if (now !== listDay) {
    listDay = now;
    draw();
    stats();
  }
}
setInterval(refreshDay, 15000);
document.addEventListener("visibilitychange", refreshDay);
setInterval(tick, 300);
tick();
const resume = rows.findIndex(
  (_, j) => identity(j) && identity(j) === read("station-current-v2", null),
);
show(
  resume >= 0
    ? resume
    : Math.max(
        0,
        Math.min(rows.length - 1, Number(read("station-index", 0)) || 0),
      ),
);
