// All characters, properties and scenarios are fictional. The dialer is disabled.
const scenarios = [
  [
    "Alex R.",
    "Maple House",
    "The owner is considering repairs before listing.",
    "Which project are you least sure about?",
  ],
  [
    "Jules F.",
    "Juniper Cottage",
    "An upcoming move makes timing important.",
    "What timing would be most helpful?",
  ],
  [
    "Sam D.",
    "Cedar Place",
    "The owner is comparing two approaches to selling.",
    "What would make the decision easier?",
  ],
  [
    "Rory K.",
    "River View",
    "The owner wants a simple process.",
    "What would a smooth move look like?",
  ],
  [
    "Jamie C.",
    "Harbor Walk",
    "Another agent may already be involved.",
    "Are you working with an agent already?",
  ],
  [
    "Pat S.",
    "Terrace House",
    "The owner is still deciding where to move.",
    "What do you need in the next home?",
  ],
  [
    "Theo A.",
    "First investment",
    "A new buyer is comparing property types.",
    "What have you ruled out?",
  ],
  [
    "Morgan P.",
    "Example Avenue",
    "A lot was previously offered for sale.",
    "Are you still considering a sale?",
  ],
  [
    "Quinn B.",
    "Small multifamily",
    "An investor wants a manageable renovation.",
    "How much work would you take on?",
  ],
  [
    "Lee H.",
    "Long-term rental",
    "An investor is exploring different locations.",
    "What draws you to this area?",
  ],
  [
    "Taylor W.",
    "Second purchase",
    "An investor wants a shorter search.",
    "What would make a deal worth a visit?",
  ],
  [
    "Casey N.",
    "Orchard Flats",
    "The listing might be out of date.",
    "Is it still available?",
  ],
  [
    "Hayden L.",
    "Garden Studio",
    "A tenant may have signed recently.",
    "How did the search go?",
  ],
  [
    "Jordan T.",
    "Lake House",
    "A listing agent may need open-house coverage.",
    "Which dates and approvals would work?",
  ],
];
const rows = scenarios.map(([name, property, fact], i) => [
  "",
  i === 13 ? "Hosting" : i >= 11 ? "Rental" : String(95 - i),
  name,
  property,
  fact,
  "(202) 555-01" + String(i).padStart(2, "0"),
  "",
  "Practice only",
  "",
]);
const roster = Object.fromEntries(
  rows.map((r, i) => [r[5].replace(/\D/g, ""), [r[3], i]]),
);
const research = scenarios.map(([, , fact, q]) => ({
  fact,
  info: "Fictional scenario for practice.",
  q,
}));
