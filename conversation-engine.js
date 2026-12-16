(() => {
  const words = (s) => s.trim().split(/\s+/).filter(Boolean);
  const busy =
    /\b(?:i(?:'m| am|’m) (?:busy|at work|driving|in a meeting)|bad time|gotta go|have to go|let me go|can't talk|can’t talk|no time|in a hurry|not a good time|call (?:me )?later|need to go|got to run)\b/i;
  const stop =
    /\b(?:do not (?:call|contact|text)|don['’]?t (?:call|contact|text)|stop (?:calling|contacting|texting)|unsubscribe|remove me|not interested|no thanks|no thank you|leave me alone|no more calls)\b|^\s*stop[.! ]*$/i;
  const renter =
    /\b(?:renter|tenant|rented|already renting|leased|lease renewal)\b/i;
  const close =
    /\b(?:let you go|take care|goodbye|bye|have a (?:good|nice|great)|thanks for your time|thank you for your time|i understand|understood|no problem)\b/i;
  const pitch =
    /\b(?:manage|management|making money|make money|sell|offer|what if|but|quick question|really quick|real quick|ten seconds|10 seconds)\b/i;
  const reply = "Got it. I’ll let you go. Thanks for your time.";
  const open = "Are you managing it yourself, or do you have someone helping?";
  const cues = { busy, stop, renter };
  function textReview(text) {
    const n = words(text).length,
      q = (text.match(/\?/g) || []).length,
      notes = [];
    if (!n) return ["Enter a draft to review."];
    if (q > 1)
      notes.push("Choose one question. Save the next one for their reply.");
    if (n > 45)
      notes.push(
        "Lead with the point and move secondary details to a later message.",
      );
    if (
      /everyone says|everybody says|not (?:what|offering what) you think|waste your time|literally everyone/i.test(
        text,
      )
    )
      notes.push("Drop the defense. Acknowledge their specific situation.");
    if (
      /making money|make money|guarantee|passive income|without (?:any )?(?:work|effort)|no hassle/i.test(
        text,
      )
    )
      notes.push(
        "Avoid promising a result. Ask which part of managing the property takes time.",
      );
    if (/just (?:checking|following)|circling back|touching base/i.test(text))
      notes.push("Use the detail they shared instead of a generic check-in.");
    if (/[!?]{2,}|\b[A-Z]{5,}\b/.test(text))
      notes.push(
        "Check emphasis. Repeated punctuation or capitals may read as pressure.",
      );
    if (!notes.length)
      notes.push(
        q
          ? "One clear question. Check it follows their last answer."
          : "No question needed if you’re simply fulfilling a promise.",
      );
    return [
      n + " words · " + q + (q === 1 ? " question mark" : " question marks"),
      ...notes,
    ];
  }
  function turnsOf(segs) {
    const turns = [];
    for (const s of segs) {
      const t = String(s.content || s.text || "").trim();
      if (!t) continue;
      const who = String(s.speaker || s.original_speaker || "Unassigned");
      if (turns.at(-1)?.who === who) turns.at(-1).text += " " + t;
      else turns.push({ who, text: t });
    }
    return turns;
  }
  function analyze(segs, me) {
    const turns = turnsOf(segs),
      speakers = [...new Set(turns.map((x) => x.who))];
    const examples = speakers.map((who) => ({
      who,
      line: turns.find((t) => t.who === who).text.slice(0, 95),
    }));
    const all = turns.map((t) => t.text).join(" ");
    const general = {
      examples,
      scenario: stop.test(all)
        ? "stop"
        : busy.test(all)
          ? "busy"
          : renter.test(all)
            ? "rental"
            : "skeptic",
      turns: turns.length,
    };
    if (
      !speakers.includes(me) ||
      speakers.length !== 2 ||
      speakers.includes("Unassigned")
    )
      return {
        ...general,
        focus:
          "Verify speaker labels before attributing words. Audio tone and stress are unknown.",
      };
    const mine = turns.filter((t) => t.who === me);
    const count = mine.reduce((n, t) => n + words(t.text).length, 0);
    const metrics = {
      share: Math.round((100 * count) / words(all).length),
      questions: 0,
      stacked: 0,
      ack: 0,
      exits: 0,
      continued: 0,
      long: 0,
      expanded: 0,
    };
    const moments = [];
    let scenario = "skeptic";
    const add = (label, t, next, tip) =>
      moments.push({
        label,
        quote: t.text.slice(0, 165),
        response: next?.text.slice(0, 165) || "",
        tip,
      });
    const first = mine[0];
    if (first)
      add(
        "Opening",
        first,
        null,
        /\b(?:calling|property|listing|rent|real estate|agent|home|house)\b/i.test(
          first.text,
        )
          ? "Check whether you identified yourself and gave a specific reason."
          : "Try giving your identity and one concrete reason in the first turn.",
      );
    for (const [i, t] of turns.entries()) {
      const next = turns[i + 1],
        s = t.text;
      if (t.who === me) {
        const q = (s.match(/\?/g) || []).length;
        metrics.questions += q;
        if (q > 1) {
          metrics.stacked++;
          add(
            "Stacked questions",
            t,
            null,
            "Ask one question, then wait for the answer.",
          );
        }
        if (words(s).length > 55) {
          metrics.long++;
          add(
            "Long turn",
            t,
            null,
            "Pause after one idea to make space for a reply.",
          );
        }
        if (q && next && words(next.text).length >= 15) metrics.expanded++;
        continue;
      }
      const exit = stop.test(s) || busy.test(s);
      if (stop.test(s)) scenario = "stop";
      else if (busy.test(s) && scenario !== "stop") scenario = "busy";
      else if (renter.test(s) && scenario === "skeptic") scenario = "rental";
      if (
        next &&
        /\b(?:got it|i hear you|makes sense|understand|sounds like|so you|fair enough|i see)\b/i.test(
          next.text,
        )
      )
        metrics.ack++;
      if (exit) {
        metrics.exits++;
        const push =
          next &&
          (pitch.test(next.text) || next.text.includes("?")) &&
          !/what time|when should i/i.test(next.text);
        if (push) metrics.continued++;
        add(
          stop.test(s) ? "Boundary" : "Time pressure",
          t,
          next,
          push
            ? "Review the extra ask. Try “" + reply + "”"
            : close.test(next?.text || "")
              ? "You acknowledged the exit. Leave the next move with them."
              : "Respect the exit. Do not assume permission to reconnect.",
        );
      } else if (renter.test(s))
        add(
          "Rental context",
          t,
          next,
          "Confirm whether they own or rent. If they own it and want to talk, ask “" +
            open +
            "”",
        );
      else if (
        /text me|email me|prefer|speak (?:in )?|call me (?:on|at|after)/i.test(
          s,
        )
      )
        add(
          "Preference",
          t,
          next,
          "Honor their stated language, channel and timing. Confirm permission before following up.",
        );
    }
    const focus = metrics.continued
      ? "End cleanly when they signal they need to go."
      : metrics.stacked
        ? "Ask one question and leave room."
        : metrics.long
          ? "Break up long explanations."
          : "Build your next question from their last answer.";
    return {
      ...general,
      me,
      scenario,
      metrics,
      focus,
      moments: [
        moments[0],
        ...moments
          .slice(1)
          .sort(
            (a, b) =>
              Number(/Boundary|pressure/.test(b.label)) -
              Number(/Boundary|pressure/.test(a.label)),
          )
          .slice(0, 5),
      ],
    };
  }
  const scenes = {
    busy: [
      "I already have a tenant. I have to go.",
      "Close the conversation without a second pitch.",
    ],
    rental: [
      "It’s already rented. What did you want to know?",
      "Ask one question about who handles the work.",
    ],
    skeptic: [
      "I get calls all day. What exactly are you offering?",
      "Give your real role and one specific reason.",
    ],
    stop: [
      "Please take my number off your list.",
      "Acknowledge and end. Record the opt-out in the source system.",
    ],
    agent: [
      "I’m already working with an agent.",
      "Acknowledge the relationship and end the pitch.",
    ],
    timing: [
      "I might sell once I find a new home.",
      "Learn what would make the move easier.",
    ],
    repairs: [
      "The tenant calls me every time something breaks.",
      "Reflect the burden before suggesting a service.",
    ],
  };
  function practice(scene, s, step = 0) {
    const exit = ["busy", "stop", "agent"].includes(scene) || step === 2;
    if (!s.trim()) return { tip: "Try saying your response first.", step };
    if (exit) {
      const push = pitch.test(s) || s.includes("?") || words(s).length > 25;
      return {
        tip: push
          ? "You extended the conversation. Practice a shorter exit."
          : close.test(s) || /remove|won’t call|will not call/i.test(s)
            ? "Clean exit. Keep that restraint."
            : "Acknowledge the request directly.",
        example:
          scene === "stop"
            ? "Understood. I’ll mark your number do not call."
            : reply,
        step: 3,
      };
    }
    if (step === 1)
      return {
        tip: "They have now set a time limit. Practice ending.",
        next: "Actually, I need to run.",
        step: 2,
      };
    if (
      textReview(s).length > 2 ||
      /everybody says|making money|waste your time|not offering what/i.test(
        s,
      ) ||
      (s.match(/\?/g) || []).length > 1
    )
      return {
        tip: textReview(s).slice(1).join(" "),
        next: "I’m still not sure what you mean.",
        step: 0,
      };
    const hint = {
      rental: open,
      timing: "What would you need to find before moving?",
      repairs:
        "Sounds like the maintenance calls are wearing on you. Which ones take the most time?",
      skeptic:
        "I’m [name], a real estate agent. I’m calling about your rental listing.",
    };
    const relevant = {
      rental: /manag|handle|help|yourself|look after/i,
      repairs: /repair|mainten|call|wear|fix/i,
      timing: /home|move|moving|find|buy/i,
      skeptic: /agent|real estate|listing/i,
    };
    if (!relevant[scene]?.test(s))
      return {
        tip: "Use the detail they gave you.",
        example: hint[scene],
        next: "What do you mean?",
        step: 0,
      };
    return {
      tip: "You stayed with the topic. Listen for the next cue.",
      next: {
        rental: "I do it myself, but repairs are a headache.",
        timing: "I need a smaller place near work.",
        repairs: "It’s the late-night calls.",
        skeptic: "Okay, I have a minute.",
      }[scene],
      step: 1,
    };
  }
  globalThis.PracticeCoach = { analyze, textReview, scenes, practice, cues };
})();
