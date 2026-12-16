(() => {
  function monthLater(date) {
    const d = new Date(date + "T12:00:00Z"),
      n = d.getUTCDate();
    d.setUTCMonth(d.getUTCMonth() + 1, 1);
    const last = new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
    ).getUTCDate();
    d.setUTCDate(Math.min(n, last));
    return d.toISOString().slice(0, 10);
  }
  function angle(text, date) {
    const lines = text
      .split(/[.!?\n]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (
      /\b(?:do not|don['’]?t|never) (?:want (?:you )?to )?(?:call|contact|text|reach out|follow up)|no further contact|stop (?:calling|contacting|texting)|unsubscribe|remove me|not interested/i.test(
        text,
      )
    )
      return null;
    const rental = lines.find(
      (x) =>
        /\b(?:(?:have|has|had|got|found|secured|signed|with) (?:already )?(?:(?:a|an|the|new|current|another|existing) )*(?:renter|tenant)s?\b|(?:already|just|recently|currently) (?:been )?(?:rented|leased)\b|(?:unit|property|apartment|place|home|house|it) (?:is|was|has been) (?:now )?(?:rented|leased)\b|(?:tenant|renter) (?:in place|moved in|is in place|is moving in|renewed))/.test(
          x.toLowerCase(),
        ) &&
        !/\b(?:if|whether|might|hoping|looking for|not|no|never|haven['’]?t|hasn['’]?t|didn['’]?t|don['’]?t|doesn['’]?t|used to|previously|no longer|moved out|fell through)\b/i.test(
          x,
        ),
    );
    const due = monthLater(date);
    if (rental) {
      const known =
        /\b(?:moved in|lease (?:started|began|ends|expires)|move.in (?:date|was)) (?:on |in )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|last |this |\d)/i.test(
          text,
        );
      return {
        due,
        why: "The place is rented. The next decision may be renewal or finding another tenant.",
        task: known
          ? "Ask how they plan to handle the next renewal."
          : "Ask when the renter moved in. Save the lease end date if offered.",
        draft: known
          ? "Last time we spoke, you mentioned you had a renter. When the lease comes up, are you hoping they’ll renew?"
          : "I remember you mentioned you’d found a renter. How’s that working out? Did they move in recently?",
        later:
          "If they’re open to talking, ask “If they decide to move out, would you rent it again or consider selling?” Ask when a check-in would be useful.",
      };
    }
    if (
      /\b(?:finishing|waiting (?:on|for)|working on|once (?:we|they) finish) (?:the |some )?(?:repairs|renovations|remodel)\b/i.test(
        text,
      )
    )
      return {
        due,
        why: "Finishing the work may change the owner’s plans.",
        task: "Check progress before asking about timing.",
        draft:
          "You mentioned the work on the property last time we spoke. How’s it coming along?",
        later:
          "If the work is almost done, ask what they’d like to do with the property next.",
      };
    if (
      /\b(?:waiting (?:for|until)|need to find|looking for) (?:a |their |another |our )?(?:new |next )?(?:home|house|place to live)\b/i.test(
        text,
      )
    )
      return {
        due,
        why: "Finding another home may be the first step.",
        task: "Ask how the home search is going.",
        draft:
          "You mentioned looking for another place when we spoke. How’s the search going?",
        later: "Ask what would make the move easier before bringing up a sale.",
      };
    return null;
  }
  globalThis.followUpAngle = angle;
})();
