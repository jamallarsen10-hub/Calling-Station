/* Local, per-property drafts. Customer sheets use a separate allowlist below. */
(() => {
  const node = (tag, txt) => {
    const n = document.createElement(tag);
    if (txt != null) n.textContent = txt;
    return n;
  };
  const button = (title, fn) => {
    const b = node("button", title);
    b.type = "button";
    b.onclick = () => {
      stop();
      fn();
    };
    return b;
  };
  const box = node("section");
  box.id = "memory";
  box.innerHTML = `
 <div class="cap">CALL MEMORY <small id="saved" role="status"></small></div>
 <div id="lastCall" role="status"></div><div id="recap"></div><div id="choices"></div>
 <details id="editMemory"><summary>Capture a takeaway</summary>
 <label>What they said<input maxlength="400" id="said" placeholder="Their words or your verified summary"></label>
 <label>What I promised<input maxlength="220" id="promise" placeholder="Leave blank if nothing was agreed"></label>
 <div class="pair"><label>Due date<input type="date" id="promiseDue"></label><label>Time, if agreed<input type="time" id="promiseTime"></label></div>
 <button id="useSheet" type="button">Use worksheet title</button><br><button id="approve">Save takeaway</button> <button id="discard">Cancel edits</button>
 </details>
 <div id="syncMemory"></div><details id="past" hidden><summary>Earlier conversations</summary><div></div></details>
 <div id="problem" role="alert"></div>`;
  el("flag").parentElement.insertBefore(box, el("syncState").parentElement);
  el("syncMemory").before(el("privateNotes"));
  function noteLabel() {
    el("privateNotes").querySelector("summary").textContent = el(
      "notes",
    ).value.trim()
      ? "Private notes · view or edit"
      : "Private notes";
  }
  el("notes").addEventListener("input", noteLabel);
  el("privateNotes").addEventListener("toggle", () => {
    if (el("privateNotes").open) stop();
  });
  globalThis.noteLabel = noteLabel;
  const props = ["said", "promise", "promiseDue", "promiseTime"];
  const getDraft = () =>
    Object.fromEntries(props.map((p) => [p, el(p).value.trim()]));
  const storage = (j) => "delivery.v1." + identity(j);
  function get(j) {
    const id = identity(j);
    if (!id)
      throw Error(
        "Ambiguous or changed contact. Verify the number and property first.",
      );
    const a = JSON.parse(localStorage.getItem(storage(j)) || "null");
    if (
      a &&
      (a.card !== id ||
        !a.sheets ||
        !Array.isArray(a.history) ||
        !Number.isInteger(a.rev))
    )
      throw Error("Check saved data before continuing.");
    return a || { card: id, rev: 0, sheets: {}, history: [] };
  }
  let state = null,
    dirty = false,
    conflict = false,
    match = null;
  const isDue = (date, time) =>
    date < day() ||
    (date === day() && !!time && time < new Date().toTimeString().slice(0, 5));
  const warn = (t) => {
    el("problem").textContent = t;
    stop();
    return false;
  };
  function store(next = state) {
    if (!next || conflict) return false;
    try {
      const old = get(i);
      if (old.rev !== next.rev || old.card !== next.card) {
        conflict = true;
        return warn(
          "Changed in another tab. Copy your edits before refreshing.",
        );
      }
      const v = { ...next, rev: next.rev + 1 };
      localStorage.setItem(storage(i), JSON.stringify(v));
      state = v;
      dirty = false;
      el("saved").textContent = "Saved here";
      el("problem").textContent = "";
      return true;
    } catch {
      dirty = true;
      return warn(
        "Storage unavailable. Keep this card open and copy edits before leaving.",
      );
    }
  }
  function held(j) {
    try {
      const saved = JSON.parse(localStorage.getItem(key(j)) || "{}");
      return (
        get(j).hold ||
        blocked.includes(saved.result) ||
        blocked.includes(rec(j).result)
      );
    } catch {
      return true;
    }
  }
  function lock() {
    const pause = held(i);
    for (const b of box.querySelectorAll("button,input")) b.disabled = pause;
    for (const b of el("actions").children) b.disabled = pause;
    for (const name of ["result", "timer", "recordOK", "scan"])
      el(name).disabled = pause;
    if (pause) {
      if (el("customer")?.open) el("customer").close();
      el("num").removeAttribute("href");
      el("recordOK").checked = false;
      el("phoneQR").hidden = true;
      el("finish").disabled = true;
      el("problem").textContent = state
        ? "Outreach paused · " +
          (state.hold || rec(i).result) +
          ". Check the CRM."
        : el("problem").textContent;
    }
  }
  function rememberHold() {
    const outcome = el("result").value;
    if (blocked.includes(outcome) && state && !state.hold) {
      store({ ...state, hold: outcome });
      // The outcome itself can still be logged once.
      lock();
      el("finish").disabled = false;
      queue();
    }
  }
  el("result").addEventListener("input", rememberHold);
  const ordered = [
    "Overdue",
    "Scheduled callbacks",
    "Pending review",
    "Future opportunities",
  ];
  function queue() {
    const list = el("review");
    list.replaceChildren();
    const groups = ordered.map(() => []);
    rows.forEach((r, j) => {
      if (held(j)) return;
      const a = get(j),
        d = rec(j),
        p = a.last;
      const active = p?.task && !p.done;
      const callback =
        ["Appointment", "Callback requested"].includes(d.result) && !p?.done;
      const pending = a.draft || a.idea;
      const due = active
        ? p.due
        : callback
          ? d.due
          : pending
            ? a.idea?.due
            : d.due;
      const when = active ? p.time : d.when;
      const label = active
        ? p.task
        : callback
          ? d.result
          : a.draft
            ? "Finish takeaway"
            : a.idea?.task || d.result;
      if (
        !active &&
        !callback &&
        !pending &&
        ((!d.due &&
          !["No answer", "Voicemail", "Needs work", "Interested"].includes(
            d.result,
          )) ||
          p?.done ||
          a.dismissed === JSON.stringify(d))
      )
        return;
      const group =
        (active || callback) && due && isDue(due, when)
          ? 0
          : (callback || (active && due === day())) && due
            ? 1
            : pending || !due
              ? 2
              : 3;
      groups[group].push({ j, due, when, label, active, callback });
    });
    const count = groups.flat().length;
    list.parentElement.querySelector("summary").textContent =
      "Follow-ups · " +
      count +
      (groups[0].length ? "  /  " + groups[0].length + " overdue" : "");
    groups.forEach((g, k) => {
      if (!g.length) return;
      list.append(node("h4", ordered[k]));
      g.sort((a, b) =>
        ((a.due || "9999") + (a.when || "")).localeCompare(
          (b.due || "9999") + (b.when || ""),
        ),
      ).forEach((x) => {
        const r = rows[x.j],
          b = button(
            r[2].split("<")[0] +
              " · " +
              r[3] +
              "\n" +
              [x.due, x.when, x.label].filter(Boolean).join(" · "),
            () => {
              el("search").value = "";
              show(x.j);
              box.scrollIntoView({ block: "nearest" });
            },
          );
        b.className = "reviewRow";
        list.append(b);
      });
    });
    if (!count) list.append(node("p", "Nothing waiting for review."));
  }
  function edit(v = {}) {
    for (const p of props) el(p).value = v?.[p] || "";
    el("approve").textContent = el("promise").value.trim()
      ? "Approve promise"
      : "Save takeaway";
  }
  function render() {
    const a = state,
      p = a?.last,
      r = el("recap"),
      choices = el("choices");
    r.replaceChildren();
    choices.replaceChildren();
    el("past").hidden = !a?.history.length;
    const past = el("past").querySelector("div");
    past.replaceChildren();
    if (!a) {
      el("syncMemory").replaceChildren();
      return;
    }
    for (const h of a.history)
      past.append(
        node(
          "p",
          [h.at.slice(0, 10), h.said, h.task, h.due, h.done ? "Delivered" : ""]
            .filter(Boolean)
            .join(" · "),
        ),
      );
    if (p) {
      if (p.said) r.append(node("p", p.said));
      if (p.task) {
        const line = node(
          "strong",
          p.done
            ? "Delivered · " + p.done
            : "You promised · " + p.due + " " + p.time,
        );
        line.className = p.done
          ? "complete"
          : isDue(p.due, p.time)
            ? "late"
            : "";
        r.append(line, node("div", p.task));
        if (!p.done) {
          choices.append(
            button("Mark delivered", () => complete(true)),
            button("Reschedule", () => {
              edit({
                said: p.said,
                promise: p.task,
                promiseDue: p.due,
                promiseTime: p.time,
              });
              el("editMemory").open = true;
              el("promiseDue").focus();
            }),
          );
        } else choices.append(button("Undo delivery", () => complete(false)));
      }
      if (!held(i) && p.said) {
        const cue = /lease|rent|tenant/i.test(p.said)
          ? "Has anything changed with the rental since we spoke?"
          : /repair|work|renovat/i.test(p.said)
            ? "Where did you land on the work we discussed?"
            : /sell|sale|price/i.test(p.said)
              ? "How are you feeling about selling since we last spoke?"
              : "Has anything changed since our last conversation?";
        r.append(node("p", "Suggested opening · “" + cue + "”"));
      }
    }
    if (a.idea && !held(i)) {
      choices.append(
        node(
          "p",
          "Suggested review · " +
            a.idea.task +
            (a.idea.due ? " · " + a.idea.due : ""),
        ),
        button("Review", () => {
          el("editMemory").open = true;
          el("said").focus();
        }),
        button("Dismiss", () => {
          if (
            store({
              ...state,
              ignored: state.idea.id,
              idea: null,
              dismissed: JSON.stringify(rec(i)),
            })
          ) {
            render();
            queue();
          }
        }),
      );
    }
    const d = rec(i);
    if (
      !a.idea &&
      !a.draft &&
      !held(i) &&
      !p?.task &&
      ["No answer", "Voicemail", "Interested", "Needs work"].includes(
        d.result,
      ) &&
      a.dismissed !== JSON.stringify(d)
    ) {
      choices.append(
        button("Dismiss review", () => {
          if (store({ ...state, dismissed: JSON.stringify(d) })) {
            render();
            queue();
          }
        }),
      );
    }
    el("editMemory").querySelector("summary").textContent = a.draft
      ? "Review your takeaway"
      : p
        ? "Update takeaway"
        : "Capture a takeaway";
    syncView();
    lock();
  }
  function stamp(p) {
    return {
      ...p,
      version: (p.version || 0) + 1,
      updated: new Date().toISOString(),
    };
  }
  function commit(next) {
    if (!store(next)) return false;
    if (
      state.last?.task &&
      !state.last.done &&
      ["Callback requested", "Appointment"].includes(el("result").value) &&
      !el("due").value
    ) {
      el("due").value = state.last.due;
      el("when").value = state.last.time;
      el("due").oninput();
    }
    edit();
    el("editMemory").open = false;
    render();
    queue();
    void 0;
    return true;
  }
  function complete(done) {
    if (state.draft) return warn("Finish or cancel your edits first.");
    const p = state.last;
    commit({ ...state, last: stamp({ ...p, done: done ? day() : null }) });
  }
  function draft() {
    if (!state || held(i)) return;
    const d = getDraft();
    state.draft = Object.values(d).some(Boolean) ? d : null;
    el("approve").textContent = d.promise ? "Approve promise" : "Save takeaway";
    if (store()) queue();
  }
  props.forEach((k) => el(k).addEventListener("input", draft));
  el("editMemory").addEventListener("toggle", () => {
    if (el("editMemory").open) stop();
  });
  el("discard").onclick = () => {
    if (store({ ...state, draft: null })) {
      edit();
      el("editMemory").open = false;
      render();
      queue();
    }
  };
  el("approve").onclick = () => {
    stop();
    if (!state || held(i)) return;
    const d = getDraft(),
      old = state.last;
    if (!d.said && !d.promise) return warn("Enter a takeaway or a promise.");
    if (d.promise && (!d.promiseDue || !el("promiseDue").validity.valid))
      return warn("Choose the agreed date before approving.");
    if (!d.promise && (d.promiseDue || d.promiseTime))
      return warn("Add the promise or clear the date and time.");
    const moving =
      old?.task &&
      !old.done &&
      old.task === d.promise &&
      old.due === el("due").value &&
      (!old.time || old.time === el("when").value);
    if (
      !moving &&
      d.promise &&
      ["Callback requested", "Appointment"].includes(el("result").value) &&
      el("due").value &&
      (d.promiseDue !== el("due").value ||
        (d.promiseTime &&
          el("when").value &&
          d.promiseTime !== el("when").value))
    )
      return warn(
        "The callback and promise disagree. Check the dates and times first.",
      );
    const open = old?.task && !old.done;
    if (
      open &&
      d.promise &&
      old.task !== d.promise &&
      !confirm(
        "Replace the open promise? Its earlier wording stays in history.",
      )
    )
      return;
    const p = stamp({
      id: open ? old.id : crypto.randomUUID(),
      version: open ? old.version : 0,
      at: new Date().toISOString(),
      said: d.said || old?.said || "",
      task: d.promise || (open ? old.task : ""),
      due: d.promiseDue || (open ? old.due : ""),
      time: d.promise ? d.promiseTime : open ? old.time : "",
      done: null,
    });
    if (
      moving &&
      ["Callback requested", "Appointment"].includes(el("result").value)
    ) {
      if (!confirm("Move the matching callback and promise together?")) return;
      el("due").value = p.due;
      el("when").value = p.time;
      el("due").oninput();
      if (el("statusMsg").textContent !== "Saved locally")
        return warn("Could not save callback. Check storage.");
    }
    commit({
      ...state,
      last: p,
      draft: null,
      ignored: state.idea?.id || state.ignored,
      idea: null,
      history: old ? [old, ...state.history] : state.history,
    });
  };
  function suggest(idea) {
    if (
      !state ||
      held(i) ||
      state.ignored === idea.id ||
      state.idea?.id === idea.id
    )
      return;
    if (store({ ...state, idea })) {
      render();
      queue();
    }
  }
  function syncView() {
    el("syncMemory").textContent = state?.last ? "Saved in this browser" : "";
  }
  function load() {
    el("privateNotes").open = false;
    noteLabel();
    match = null;
    dirty = false;
    conflict = false;
    state = null;
    el("saved").textContent = "";
    el("problem").textContent = "";
    try {
      state = get(i);
    } catch (e) {
      warn(e.message);
    }
    edit(state?.draft);
    el("editMemory").open = !!state?.draft;
    el("past").open = false;
    render();
    lock();
    restoreSheets();
  }
  function beforeFinish() {
    if (!state || dirty || conflict)
      return warn("Check saved data before logging.");
    if (blocked.includes(el("result").value)) {
      rememberHold();
      return true;
    }
    if (held(i)) return false;
    const p = state.last;
    if (
      p?.task &&
      !p.done &&
      ["Callback requested", "Appointment"].includes(el("result").value) &&
      el("due").value &&
      (p.due !== el("due").value ||
        (p.time && el("when").value && p.time !== el("when").value))
    )
      return warn(
        "Callback differs from the open promise. Review both dates before logging.",
      );
    if (state.draft) {
      el("editMemory").open = true;
      box.scrollIntoView({ block: "center" });
      return warn("Save or cancel your takeaway before logging.");
    }
    return true;
  }
  addEventListener("beforeunload", (e) => {
    if (
      dirty ||
      conflict ||
      el("statusMsg").textContent.startsWith("Session only")
    ) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  addEventListener("storage", (e) => {
    if (e.key === storage(i) || e.key === key()) {
      conflict = true;
      warn("Changed in another tab. Refresh before continuing.");
      lock();
    }
  });
  globalThis.delivery = {
    load,
    queue,
    held,
    suggest,
    beforeFinish,
    leave: () =>
      !dirty &&
      !conflict &&
      (!el("statusMsg").textContent.startsWith("Session only") ||
        warn("Save your notes before leaving.")),
  };
  // Only worksheet fields appear on a client copy. No notes, contact details or coaching.
  const sheets = [
    [
      "Lease timeline",
      ["Lease ends", "Planning lead time (days)", "Preferred decision date"],
      ["date", "number", "date"],
    ],
    [
      "Repair or sell",
      [
        "As-is sale price",
        "Sale price after work",
        "Repair estimate",
        "Extra carrying costs",
        "As-is selling costs",
        "Selling costs after work",
      ],
    ],
    [
      "Target sale price",
      [
        "Desired proceeds",
        "Loan payoff",
        "Other fixed selling costs",
        "Variable selling costs (%)",
      ],
    ],
    [
      "Rent or sell",
      [
        "Monthly rent",
        "Vacant months per year",
        "Annual operating costs",
        "Annual debt payments",
        "Sale price",
        "Selling costs",
        "Loan payoff",
      ],
    ],
    [
      "Buying criteria",
      [
        "Areas",
        "Property type",
        "Maximum purchase price",
        "Repair budget",
        "Minimum return (%)",
        "Deal breakers",
      ],
      ["text", "text", "number", "number", "number", "text"],
    ],
  ];
  const calc = el("calc");
  calc.querySelector("summary").textContent = "Prepare a customer worksheet";
  calc.addEventListener("toggle", () => {
    if (calc.open) stop();
  });
  const picker = node("select");
  picker.id = "sheet";
  picker.setAttribute("aria-label", "Worksheet");
  sheets.forEach(([name], k) => picker.add(new Option(name, k)));
  calc.querySelector("summary").after(picker);
  const grid = node("div");
  grid.id = "params";
  el("math").after(grid);
  const result = node("div");
  result.id = "answerSheet";
  result.setAttribute("aria-live", "polite");
  function useSheet() {
    if (!state || held(i)) return;
    stop();
    if (!el("promise").value.trim())
      el("promise").value = [
        "Prepare a lease timeline",
        "Compare selling as-is with repairs",
        "Calculate the target sale price",
        "Prepare a rent or sell comparison",
        "Confirm buying criteria",
      ][Number(picker.value)];
    if (
      ["Callback requested", "Appointment"].includes(el("result").value) &&
      el("due").value &&
      !el("promiseDue").value
    ) {
      el("promiseDue").value = el("due").value;
      el("promiseTime").value = el("when").value;
    }
    draft();
    el("editMemory").open = true;
    el("promiseDue").focus();
    box.scrollIntoView({ block: "center" });
  }
  el("useSheet").onclick = useSheet;
  const preview = button("Preview customer copy", openCopy);
  preview.id = "preview";
  calc.append(result, preview, button("Draft next step", useSheet));
  const shortcut = button("Worksheet ↗", () => {
    el("liveBtn")?.click();
    calc.open = true;
    calc.scrollIntoView({ block: "start" });
    picker.focus({ preventScroll: true });
  });
  el("rank").after(shortcut);
  const money = (x) =>
    x.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  function calculate(k, values) {
    const [title, labels, types] = sheets[k];
    const missing = labels.filter((_, j) => !values[j]?.trim());
    if (missing.length) return "Still needed · " + missing.join(", ");
    const nums = values.map(Number);
    if (
      values.some(
        (v, j) =>
          (types?.[j] || "number") === "number" &&
          (!Number.isFinite(nums[j]) || nums[j] < 0 || nums[j] > 1e12),
      )
    )
      return "Check amounts. Use nonnegative numbers.";
    const [a, b, c, d, e, f, g] = nums;
    switch (k) {
      case 0: {
        const date = new Date(values[0] + "T12:00:00Z");
        if (!Number.isInteger(b) || b > 3650 || values[2] > values[0])
          return "Check planning days and decision date. Decide before the lease ends.";
        date.setUTCDate(date.getUTCDate() - b);
        return (
          "Start planning by " +
          date.toISOString().slice(0, 10) +
          " · Decide by " +
          values[2] +
          " · Lease ends " +
          values[0] +
          ".\nCompare renewal terms, turnover work and a possible sale. Verify notice requirements separately."
        );
      }
      case 1: {
        const now = a - e,
          later = b - c - d - f,
          limit = b - d - f - now;
        return (
          "As-is " +
          money(now) +
          " · After work " +
          money(later) +
          "\nChange " +
          money(later - now) +
          " · " +
          (limit < 0
            ? "Even free repairs fall short by " + money(-limit)
            : "Break-even repair budget " + money(limit)) +
          "\nBefore payoff and taxes. Includes the entered carrying and selling costs."
        );
      }
      case 2:
        if (d >= 100)
          return "Check the variable cost percentage. It must be under 100%.";
        return (
          "Target sale price " +
          money(Math.ceil(((a + b + c) * 100) / (1 - d / 100)) / 100) +
          "\nTarget includes payoff, fixed charges and the entered percentage of sale price. Before taxes."
        );
      case 3: {
        if (b > 12) return "Check vacancy. Use 0 to 12 months.";
        const cash = a * (12 - b) - c - d,
          net = e - f - g;
        return (
          "Keep · " +
          money(cash) +
          " per year after expenses and debt\nSell · " +
          money(net) +
          " once after costs and payoff\n" +
          (net > 0
            ? "Annual cash flow ÷ sale proceeds: " +
              ((cash / net) * 100).toFixed(2) +
              "%. "
            : "") +
          "Before taxes. Excludes appreciation, future repairs outside the budget and reinvestment."
        );
      }
      case 4:
        return (
          "Purchase plus repairs ceiling · " +
          money(c + d) +
          "\n□ Check location and use   □ Verify comparable sales   □ Confirm repair bids   □ Recalculate return with financing and carrying costs"
        );
    }
  }
  let fieldsNow = [];
  const vals = () => fieldsNow.map((x) => x.value.trim());
  function highlight(k, values) {
    const [a, b, c, d, e, f] = values.map(Number);
    const box = node("div");
    box.className = "insight";
    if (k === 1) {
      const diff = b - c - d - f - (a - e);
      box.append(
        node("small", "AFTER REPAIRS"),
        node(
          "strong",
          diff === 0
            ? "Break-even"
            : money(Math.abs(diff)) + (diff > 0 ? " more" : " less"),
        ),
      );
      const scale = Math.max(Math.abs(a - e), Math.abs(b - c - d - f), 1);
      for (const [key, n] of [
        ["As-is", a - e],
        ["After work", b - c - d - f],
      ]) {
        const line = node("div", key + " · " + money(n));
        const bar = node("div");
        bar.className = "bar";
        bar.style.width = (Math.abs(n) / scale) * 100 + "%";
        if (n < 0) bar.style.borderColor = "#a4422f";
        line.append(bar);
        box.append(line);
      }
    }
    if (k === 0) {
      const date = new Date(values[0] + "T12:00:00Z");
      date.setUTCDate(date.getUTCDate() - b);
      box.append(
        node("small", "START PLANNING"),
        node(
          "strong",
          date.toLocaleDateString("en-US", {
            timeZone: "UTC",
            month: "long",
            day: "numeric",
            year: "numeric",
          }),
        ),
      );
    }
    return box;
  }
  function refreshSheet() {
    const k = Number(picker.value);
    result.textContent = calculate(k, vals());
    preview.disabled =
      !state ||
      dirty ||
      held(i) ||
      /^(Check |Still needed)/.test(result.textContent) ||
      fieldsNow.some((x) => !x.validity.valid);
  }
  function saveSheet() {
    if (!state) return;
    const k = Number(picker.value);
    state.sheets[k] = vals();
    state.sheet = k;
    store();
    refreshSheet();
  }
  function displaySheet(k) {
    picker.value = String(k);
    grid.replaceChildren();
    el("useSheet").textContent = "Draft next step · " + sheets[k][0];
    el("math").hidden = k !== 1;
    el("gain").hidden = true;
    calc.querySelector("small").hidden = k !== 1;
    const [, labels, types] = sheets[k];
    fieldsNow = labels.map((label, j) => {
      let field = el("m" + j);
      if (k !== 1) {
        const l = node("label", label);
        field = node("input");
        field.type = types?.[j] || "number";
        field.maxLength = 100;
        if (field.type === "number") {
          field.min = "0";
          field.step = "any";
          field.inputMode = "decimal";
        }
        l.append(field);
        grid.append(l);
      }
      field.disabled = !state;
      field.value = state?.sheets[k]?.[j] || "";
      field.oninput = saveSheet;
      return field;
    });
    refreshSheet();
  }
  function selectSheet(k) {
    if (!state || dirty || conflict) {
      picker.value = String(state?.sheet ?? 0);
      return;
    }
    displaySheet(k);
    state.sheet = k;
    store();
  }
  picker.onchange = () => selectSheet(Number(picker.value));
  function restoreSheets() {
    displaySheet(
      state?.sheet ??
        (slot(i) >= 11 ? 0 : [6, 8, 9, 10].includes(slot(i)) ? 4 : 1),
    );
    for (const k of ["debt", "val"]) {
      el(k).value = state?.[k] || "";
      el(k).onchange = null;
      el(k).addEventListener("input", saveEquity);
    }
    if (state?.val || state?.debt) el("val").oninput();
  }
  function saveEquity(e) {
    if (state) {
      state[e.target.id] = e.target.value;
      store();
    }
  }
  el("reply").addEventListener("change", () => {
    const answer = el("reply").selectedOptions[0]?.textContent || "";
    if (/needs work/.test(answer)) selectSheet(1);
    if (/price is right/.test(answer)) selectSheet(2);
    if (/keeping it/.test(answer)) selectSheet(3);
  });
  globalThis.chooseWorksheet = selectSheet;
  globalThis.openLease = () => {
    selectSheet(0);
    shortcut.click();
  };
  const modal = node("dialog");
  modal.id = "customer";
  document.body.append(modal);
  function openCopy() {
    refreshSheet();
    if (preview.disabled) return;
    modal.replaceChildren();
    const k = Number(picker.value),
      [title, labels] = sheets[k];
    modal.append(
      node("small", "DECISION WORKSHEET   /   " + day()),
      node("h2", title),
    );
    if (k === 0 || k === 1) modal.append(highlight(k, vals()));
    labels.forEach((label, j) => {
      const raw = vals()[j],
        kind = sheets[k][2]?.[j] || "number";
      const formatted =
        kind !== "number" || k === 0 || (k === 3 && j === 1)
          ? raw
          : label.includes("%")
            ? raw + "%"
            : money(Number(raw));
      const row = node("p");
      row.append(node("span", label), node("strong", formatted));
      modal.append(row);
    });
    modal.append(
      node(
        "section",
        k === 1
          ? result.textContent.split(" · ").slice(2).join(" · ")
          : result.textContent,
      ),
      node(
        "small",
        "Illustrative scenario using the supplied inputs. Verify figures before relying on them.",
      ),
    );
    const controls = node("footer"),
      confirmLabel = node("label"),
      check = node("input");
    check.type = "checkbox";
    confirmLabel.append(
      check,
      " I checked these inputs and confirmed they can be shared.",
    );
    const printButton = button("Print / Save PDF", () => {
      if (check.checked) window.print();
    });
    printButton.disabled = true;
    check.onchange = () => (printButton.disabled = !check.checked);
    controls.append(
      confirmLabel,
      button("Back to edit", () => modal.close()),
      printButton,
    );
    modal.append(controls);
    modal.showModal();
  }
})();
