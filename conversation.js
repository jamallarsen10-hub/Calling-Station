(() => {
  const get = (id) => document.getElementById(id);
  const { scenes, practice } = globalThis.PracticeCoach;
  const names = {
    busy: "Rushed landlord",
    rental: "Occupied rental",
    skeptic: "Skeptical owner",
    agent: "Already represented",
    stop: "Explicit stop",
    timing: "Waiting to move",
    repairs: "Maintenance burden",
  };
  const scene = get("scenario"),
    input = get("myLine"),
    tip = get("practiceTip"),
    owner = get("ownerLine"),
    submit = get("tryLine");
  for (const [k, v] of Object.entries(names)) scene.add(new Option(v, k));
  let step = 0;
  function reset() {
    step = 0;
    submit.disabled = false;
    input.value = "";
    const [line, hint] = scenes[scene.value];
    owner.textContent = line;
    tip.textContent = hint;
  }
  scene.onchange = reset;
  get("again").onclick = reset;
  submit.onclick = () => {
    if (!input.value.trim()) {
      input.focus();
      return;
    }
    const result = practice(scene.value, input.value.trim(), step);
    step = result.step;
    tip.textContent =
      result.tip + (result.example ? " Try “" + result.example + "”" : "");
    owner.textContent =
      result.next || (step === 3 ? "Conversation ended." : owner.textContent);
    submit.disabled = step === 3;
    if (!submit.disabled) {
      input.value = "";
      input.focus();
    }
  };
  function tab(training) {
    get("liveCoach").hidden = training;
    get("practiceCoach").hidden = !training;
    get("liveBtn").setAttribute("aria-pressed", String(!training));
    get("trainBtn").setAttribute("aria-pressed", String(training));
    get("scriptPane").scrollTop = 0;
  }
  get("liveBtn").onclick = () => tab(false);
  get("trainBtn").onclick = () => {
    stop();
    tab(true);
  };
  reset();
  tab(false);
})();
