(() => {
  const box = document.createElement("details");
  box.id = "rentalReview";
  box.style.cssText =
    "margin:10px 0;padding:10px;background:#eff6f2;border-radius:8px";
  el("flow").after(box);
  box.ontoggle = () => {
    if (box.open) stop();
  };
  function add(parent, tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  const intro = ["Named my role and real reason for calling"];
  const exit = [
    "Acknowledged their answer",
    "Ended promptly without another pitch or retry",
  ];
  const skills = [
    ...intro,
    "Asked one question and waited",
    "Matched their pace",
    "Explored their need before proposing help",
    "Used their words",
    "Agreed on a next step or respected the exit",
  ];
  const facts = [
    "Decision maker confirmed",
    "A specific need they want help with",
    "Timing confirmed",
    "A service fits their stated need",
    "They invited a next step",
  ];
  let previous;
  globalThis.rentalReview = () => {
    const card = identity(i);
    const entry =
      card &&
      slot(i) >= 11 &&
      rows[i][1] !== "Hosting" &&
      log
        .slice()
        .reverse()
        .find((x) => x?.card === card && x.id && Number.isFinite(x.at));
    const restricted =
      blocked.includes(rec(i).result) || blocked.includes(entry?.out);
    const token = JSON.stringify([card, entry?.id, entry?.out, restricted]);
    if (previous === token) return;
    previous = token;
    box.open = false;
    box.replaceChildren();
    box.hidden =
      !entry || !(talk.includes(entry.out) || entry.out === "Voicemail");
    if (box.hidden) return;
    const key = "rental.review.v1." + card + "." + entry.id;
    const answers = { ...read(key, {}) };
    const title = add(box, "summary", "Rental self-review · " + entry.out);
    title.style.cursor = "pointer";
    add(
      box,
      "small",
      callDate.format(entry.at) +
        " · Private to this browser. Leave anything you couldn’t assess blank.",
    );
    const voice = entry.out === "Voicemail";
    const groups = [];
    function section(name, fields, prefix) {
      const heading = add(box, "h4", name);
      groups.push(() => {
        const values = fields
          .map((_, j) => answers[prefix + j])
          .filter((v) => v === "Yes" || v === "No");
        heading.textContent =
          name +
          " · " +
          (values.length
            ? values.filter((v) => v === "Yes").length +
              " yes / " +
              values.length +
              " assessed"
            : "Unscored");
      });
      fields.forEach((label, j) => {
        const row = add(box, "label", label);
        row.style.cssText =
          "display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0";
        const select = add(row, "select", "");
        select.style.cssText = "width:110px;flex:none;min-height:44px";
        select.add(new Option("Unknown", ""));
        for (const v of ["Yes", "No"]) select.add(new Option(v, v));
        const field = prefix + j;
        select.value = answers[field] || "";
        select.onchange = () => {
          const next = { ...answers, [field]: select.value };
          if (save(key, next)) {
            answers[field] = select.value;
            groups.forEach((fn) => fn());
          } else select.value = answers[field] || "";
        };
      });
    }
    if (voice)
      section(
        "Voicemail",
        [...intro, "Kept to one clear reason", "Left a callback number"],
        "v",
      );
    else if (restricted) section("Respectful exit", exit, "e");
    else {
      section("Call skills", skills, "s");
      section("Opportunity evidence", facts, "f");
      add(
        box,
        "small",
        "Keep lease dates, management arrangements and other units in call memory. Only an explicit invitation counts toward a next step. This review never schedules outreach.",
      );
    }
    groups.forEach((fn) => fn());
  };
  globalThis.rentalReview();
})();
