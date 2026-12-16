const el = (id) => document.getElementById(id),
  fields = ["result", "due", "notes", "when"];
let i = 0,
  visible = [],
  cache = {};
const numberOf = (r) => r[5].replace(/\D/g, "").slice(-10);
function slot(j) {
  const r = rows[j],
    n = numberOf(r),
    a = roster[n];
  return a &&
    a[0] === r[3] &&
    rows.filter((v) => numberOf(v) === n).length === 1
    ? a[1]
    : -1;
}
const identity = (j) =>
  slot(j) < 0 ? null : "demo-card:" + numberOf(rows[j]) + ":" + slot(j);
const key = (j = i) =>
  slot(j) < 0
    ? "unresolved:" + numberOf(rows[j]) + ":" + rows[j][3]
    : "demo-card-" + rows[j][5];
function preventDial(j) {
  if (slot(j) < 0) return true;
  try {
    return (
      ["Do not call", "Wrong number", "Not interested"].includes(
        JSON.parse(localStorage.getItem(key(j)) || "{}").result,
      ) || !!globalThis.delivery?.held(j)
    );
  } catch {
    return true;
  }
}
function phoneLink(a, j) {
  a.textContent = rows[j][5];
  a.removeAttribute("href");
}
function inScope(j) {
  const scope = el("scope").value,
    r = rows[j];
  return (
    !scope || (scope === "hosting" ? r[1] === "Hosting" : r[1] === "Rental")
  );
}
el("scope").onchange = () => {
  stop();
  el("search").value = "";
  draw();
  if (visible.length) show(visible[0]);
};
function draw() {
  const hidden = el("hideCalled").checked,
    today = day();
  const called = new Set(),
    legacy = new Set();
  for (const x of log) {
    if (!x || x.day !== today || !x.out) continue;
    if (x.card) called.add(x.card);
    else legacy.add(x.j);
  }
  let filtered = 0;
  visible = [];
  el("list").replaceChildren();
  rows.forEach((r, j) => {
    if (!inScope(j)) return;
    let q = el("search").value.toLowerCase();
    if (
      !r.join(" ").toLowerCase().includes(q) &&
      (!/\d/.test(q) || !r[5].replace(/\D/g, "").includes(q.replace(/\D/g, "")))
    )
      return;
    if (
      hidden &&
      (called.has(identity(j)) || (slot(j) >= 0 && legacy.has(slot(j))))
    ) {
      filtered++;
      return;
    }
    visible.push(j);
    let b = document.createElement("div"),
      pick = document.createElement("button"),
      link = document.createElement("a");
    pick.textContent =
      "#" +
      (j + 1) +
      " · " +
      r[1] +
      (j < 11 ? " pts · " : " · ") +
      r[2].split("<")[0] +
      "\n" +
      r[3];
    const recent = lastCall(j);
    if (recent) pick.textContent += "\n" + recent;
    pick.style.whiteSpace = "pre-line";
    pick.className = i === j ? "active" : "";
    pick.onclick = () => show(j);
    phoneLink(link, j);
    b.append(pick, link, " · " + r[7]);
    b.style.marginBottom = "12px";
    el("list").append(b);
  });
  el("filterCount").textContent =
    visible.length + " shown" + (hidden ? " · " + filtered + " hidden" : "");
  if (!visible.length)
    el("list").textContent = filtered
      ? "All matches called today. Turn off the filter to see them."
      : "No matches";
  el("prev").disabled = !visible.some((j) => j < i);
  el("next").disabled = !visible.some((j) => j > i);
}
function show(j) {
  if (j == null || globalThis.delivery?.leave() === false) return;
  if (!inScope(j)) el("scope").value = "";
  i = j;
  let pos = slot(i),
    r = rows[i];
  draw();
  document.querySelector(".active")?.scrollIntoView({ block: "nearest" });
  for (let [id, v] of Object.entries({
    rank: "#" + (i + 1) + " · " + r[1] + (i < 11 ? " points" : ""),
    who: r[2].replace(/<br.*?>/, " · "),
    addr: r[3],
    num: r[5],
    flag: r[7],
    why: r[4],
  }))
    el(id).textContent = v;
  const brief = research[pos] || {
    fact: "Check identity before continuing",
    info: "",
    q: "",
  };
  el("why").textContent = r[4].split("; Ohio")[0].split("; western")[0];
  if (pos >= 11 && r[1] !== "Hosting")
    el("why").textContent =
      "Rental ad · Confirm owner and whether the unit is still listed.";
  el("fact").textContent = brief.fact;
  el("history").textContent = brief.info;
  el("ask").textContent = brief.q;
  el("record").hidden = !brief.url;
  el("record").href = brief.url || r[8];
  el("record").textContent =
    r[1] === "Hosting"
      ? "Second listing ↗"
      : pos === 28
        ? "Alternate rental ad ↗"
        : "Research source ↗";
  let investor = [6, 8, 9, 10].includes(slot(i));
  el("eq").textContent = investor
    ? "No single property identified."
    : "Equity unknown · No verified payoff. Prior prices and asking rents do not establish equity.";
  el("equity").hidden = investor;
  el("equity").open = false;
  el("val").value = el("debt").value = "";
  el("balance").textContent = "";
  el("val").oninput = el("debt").oninput = () => {
    let a = el("val"),
      b = el("debt");
    el("balance").textContent = [a, b].every(
      (x) => x.value !== "" && x.validity.valid,
    )
      ? "Gross equity before sale costs: " +
        (a.value - b.value).toLocaleString("en-US", {
          style: "currency",
          currency: "USD",
        })
      : "Enter both amounts.";
  };
  phoneLink(el("num"), j);
  el("phoneQR").hidden = true;
  coachFor(r);
  let d = cache[key()] || {};
  el("statusMsg").textContent = "";
  try {
    d = cache[key()] || JSON.parse(localStorage.getItem(key()) || "{}");
  } catch {
    el("statusMsg").textContent = "Storage unavailable";
  }
  fields.forEach(
    (f) => (el(f).value = d[f] || (f === "result" ? "On hold" : "")),
  );
  syncPhone();
  loaded();
}
function syncPhone() {
  el("scan").disabled =
    slot(i) < 0 ||
    ["Do not call", "Wrong number", "Not interested"].includes(
      el("result").value,
    );
  if (el("scan").disabled) el("phoneQR").hidden = true;
}
fields.forEach(
  (f) =>
    (el(f).oninput = () => {
      syncPhone();
      let d = Object.fromEntries(fields.map((x) => [x, el(x).value]));
      try {
        localStorage.setItem(key(), JSON.stringify(d));
        cache[key()] = d;
        el("statusMsg").textContent = "Saved locally";
      } catch {
        el("statusMsg").textContent =
          "Session only — copy to CRM before closing";
      }
    }),
);
el("next").onclick = () => show(visible.find((j) => j > i));
el("prev").onclick = () => show(visible.findLast((j) => j < i));
el("search").oninput = () => {
  draw();
  show(visible[0]);
};
const routes = [
  [
    "Seller",
    "I saw your listing at @. Can I ask one quick question about the sale?",
    [
      "“Sure, go ahead.”",
      "Are you planning to sell it as it sits, or is there anything you’re debating fixing first?",
      "Pause. If they mention work, ask what made them consider it.",
      "Would it help to see what you might walk away with either way on one page?",
    ],
  ],
  [
    "Investor",
    "I work in the area. Can I ask what kind of property you’d actually want to see right now?",
    [
      "“Depends on the deal.”",
      "What’s the last property you passed on, and what killed the deal?",
      "Listen for area, price, repair budget or resale risk.",
      "If I find something that fits, how would you like me to reach you?",
    ],
  ],
  [
    "Landlord",
    "I saw your rental listing at @. I’m calling about your plans as the owner. Mind if I ask a quick question?",
    [
      "“What’s up?”",
      "Are you set on renting it again, or would you consider selling if the numbers worked?",
      "If keeping it, respect that. Ask about turnover only if relevant.",
      "If open to selling, ask “Would a rent-versus-sale comparison help before you commit to another lease?”",
    ],
  ],
];
const common = [
  [
    "“I might sell if the price is right.”",
    "What would you need to walk away with for a move to make sense?",
    "Clarify whether they mean sale price or proceeds.",
    "Would you have ten minutes this week to go over a few nearby sales?",
  ],
  [
    "“I don’t want to pay an agent.”",
    "I hear you. Is the main goal keeping more of the sale price, or handling the sale yourself?",
    "If they want to handle it alone, thank them and stop.",
    "If proceeds matter, ask “Would you want to compare both options after fees?”",
  ],
  [
    "“It needs work.”",
    "Which project are you least sure is worth doing before you sell?",
    "Ask what they’ve priced and how long the work would take.",
    "What if we compare selling today with doing just that project, including the extra time?",
  ],
  [
    "“I’m keeping it.”",
    "Got it. Thanks for taking a minute.",
    "Respect the decision.",
    "End here unless they ask for help.",
  ],
  [
    "“Just send me something.”",
    "What would be useful to see?",
    "Confirm exactly what they want and the channel.",
    "Where should I send that? Would you like me to follow up or leave it with you?",
  ],
  [
    "“I already have an agent.”",
    "Thanks for letting me know. I’ll leave you to it.",
    "End the pitch. Record representation.",
    "",
  ],
  [
    "“Not interested.”",
    "Understood. Thanks for your time.",
    "End the call. Record their preference.",
    "",
  ],
  [
    "“Take me off your list.”",
    "Of course. I’ll mark that down now.",
    "Stop. Record do_not_call in the CRM. Private notes do not sync.",
    "",
  ],
];
let options;
function respond(practice = false) {
  let a = options[el("reply").selectedIndex];
  el("answer").hidden = practice;
  el("reveal").hidden = !practice;
  ["say", "cue", "closeLine"].forEach((x, k) => (el(x).textContent = a[k + 1]));
}
function coachFor(r) {
  let t = slot(i) >= 11 ? 2 : [6, 8, 9, 10].includes(slot(i)) ? 1 : 0,
    route = routes[t];
  el("lane").textContent = route[0];
  el("pitch").textContent =
    "Hi, this is [name], a real estate agent with [brokerage]. " +
    route[1].replace("@", r[3]);
  if (slot(i) === 7)
    el("pitch").textContent =
      "Hi, this is [name], a real estate agent with [brokerage]. Are you still selling the lot on Example Avenue?";
  options = [
    slot(i) === 7
      ? [
          "“Yes.”",
          research[i].q,
          "Confirm parcel and representation before discussing value.",
          "Would a review of nearby land sales help?",
        ]
      : route[2],
    ...common.filter((a, j) => t !== 1 || j >= 4),
  ];
  if (t === 2 && r[1] !== "Hosting") {
    el("lane").textContent = "Rental · availability and role";
    el("pitch").textContent =
      "Hi, this is [name], a real estate agent with [brokerage]. I’m calling to see if you need help renting " +
      r[3] +
      ". Is it still available?";
    el("ask").textContent =
      "Confirm their role first. With an owner, ask “What are you hoping to have sorted out next?” Let them finish. Match their pace.";
    options = [
      [
        "“It’s available.”",
        "Thanks. Are you the owner or helping with the listing?",
        "Only explore a need if they’re open to talking.",
        "With the owner, ask “When would you like someone to move in?”",
      ],
      [
        "“I’m the owner.”",
        "How are you handling the rental right now?",
        "Listen for what works before offering anything.",
        "If they mention a problem, ask “What happened last time?”",
      ],
      [
        "“Already rented.”",
        "Glad you found someone.",
        "If rushed, thank them and end the call. A tenant alone doesn’t signal interest.",
        "Only with an engaged owner who welcomes a question, ask “When does the lease come up for renewal?”",
      ],
      [
        "“I manage it myself.”",
        "How’s that going for you?",
        "Pause. If it works well, let it stand.",
        "If they mention a burden, repeat their words and ask “Would you like help with that?”",
      ],
      [
        "“I have other units.”",
        "How do you handle turnover across them?",
        "Capture what they actually manage. More units alone don’t signal interest.",
        "If they want help later, ask “When would it be useful for me to check back?”",
      ],
      [
        "“Maybe at renewal.”",
        "Would you like me to check back before then?",
        "Only schedule if invited. Save their words in call memory.",
        "If yes, agree on a date and channel.",
      ],
      [
        "“I’m the agent or manager.”",
        "Thanks for clarifying. I’ll leave it with you.",
        "Record the role. Do not mark them as the owner.",
        "",
      ],
      [
        "“I’m busy.”",
        "Understood. I’ll let you go. Thanks for your time.",
        "End here. Only log a callback if they requested one.",
        "",
      ],
      ...common.slice(4),
    ];
  }
  if (r[1] === "Hosting") {
    el("lane").textContent = "Listing agent · Hosting";
    el("pitch").textContent =
      "Hi, this is [name] with [brokerage]. I’m calling about " +
      r[3] +
      ". Are you looking for another agent to host an open house, or is coverage already set?";
    options = [
      [
        "“We may need coverage.”",
        research[slot(i)].q,
        "Confirm the listing agent’s approval before making plans.",
        "Would it help if I sent over my availability?",
      ],
      [
        "“It’s covered.”",
        "Thanks for letting me know. Have a good event!",
        "End the conversation.",
        "",
      ],
      ...common.slice(-2),
    ];
  }
  el("reply").replaceChildren(...options.map((a) => new Option(a[0])));
  el("reply").selectedIndex = 0;
  respond();
  el("calc").open = false;
  inputs.forEach((x) => (x.value = ""));
  compute();
}
el("reply").onchange = () => respond();
el("reveal").onclick = () => respond();
el("drill").onclick = () => {
  let x = el("reply");
  x.selectedIndex =
    (x.selectedIndex + 1 + Math.floor(Math.random() * (options.length - 1))) %
    options.length;
  respond(true);
};
const inputs = Array.from(document.querySelectorAll("#math input"));
function compute() {
  let o = el("gain");
  if (inputs.some((x) => x.value === "" || !x.validity.valid)) {
    o.textContent = "Enter all six amounts to compare.";
    return;
  }
  let [a, b, c, d, e, f] = inputs.map((x) => Number(x.value)),
    now = a - e,
    later = b - c - d - f;
  let usd = (x) =>
    x.toLocaleString("en-US", { style: "currency", currency: "USD" });
  o.textContent =
    "As-is " +
    usd(now) +
    " · After work " +
    usd(later) +
    " · Change " +
    usd(later - now);
}
inputs.forEach((x) => (x.oninput = compute));

el("practiceJump").onclick = () => el("trainBtn").click();
