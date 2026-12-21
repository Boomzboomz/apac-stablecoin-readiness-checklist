/* Institutional Stablecoin Readiness Checklist
   Zero-dependency vanilla JS. Public regulatory data only, as of 21 Dec 2026.
   Method: hard profile filters, then transparent status counts. No weights. */
(function () {
  "use strict";

  var STORAGE_KEY = "ee-readiness-checklist-v1";
  var AS_OF_ISO = "2026-12-21";
  var SCHEMA = "apac-stablecoin-readiness-checklist";

  /* 1. Profile options
     ======================================================================= */

  var ORGS = [
    { id: "ct", label: "Corporate Treasury" },
    { id: "fi", label: "Bank / FI Product Lead" },
    { id: "psp", label: "PSP / Fintech" }
  ];
  var JURIS = [
    { id: "mas", label: "MAS Singapore" },
    { id: "hkma", label: "HKMA Hong Kong" },
    { id: "jfsa", label: "Japan FSA" },
    { id: "uae", label: "UAE CBUAE / VARA / ADGM" },
    { id: "us", label: "US Cross-Border" }
  ];
  var USES = [
    { id: "xb", label: "Cross-Border B2B Settlement" },
    { id: "ty", label: "Treasury Cash & Tokenised MMF Yield" },
    { id: "co", label: "Client Stablecoin Offering" }
  ];

  var STATUSES = [
    { id: "in-place", label: "In place", cls: "place" },
    { id: "in-progress", label: "In progress", cls: "progress" },
    { id: "gap", label: "Gap", cls: "gap" },
    { id: "na", label: "N/A", cls: "na" }
  ];
  var STATUS_BY_ID = {};
  STATUSES.forEach(function (s) { STATUS_BY_ID[s.id] = s; });

  /* 2. Verified public sources (retrieved 21 Dec 2026)
     ======================================================================= */

  var SOURCES = {
    "mas-p015": {
      short: "MAS Consultation Paper P015-2026",
      group: "Singapore",
      title: "MAS consults on legislative amendments to implement stablecoin regulatory framework (Consultation Paper P015-2026)",
      publisher: "Monetary Authority of Singapore", official: true, date: "1 Sep 2026",
      url: "https://www.mas.gov.sg/news/media-releases/2026/mas-consults-on-legislative-amendments-to-implement-stablecoin-regulatory-framework"
    },
    "mas-psn02": {
      short: "MAS Guidelines to Notice PSN02",
      group: "Singapore",
      title: "Guidelines to Notice PSN02 on Prevention of Money Laundering and Countering the Financing of Terrorism (Digital Payment Token Service)",
      publisher: "Monetary Authority of Singapore", official: true, date: "2 Apr 2024",
      url: "https://www.mas.gov.sg/-/media/mas-media-library/regulation/guidelines/amld/guidelines-to-notice-psn02-on-aml-and-cft---dpt/guidelines-to-psn02-dated-2-april-2024.pdf"
    },
    "mas-trm": {
      short: "MAS Technology Risk Management Guidelines",
      group: "Singapore",
      title: "Technology Risk Management Guidelines",
      publisher: "Monetary Authority of Singapore", official: true, date: "Retrieved 21 Dec 2026",
      url: "https://www.mas.gov.sg/regulation/guidelines/technology-risk-management-guidelines"
    },
    "mas-n30": {
      short: "MAS Notice FSM-N30",
      group: "Singapore",
      title: "Notice FSM-N30 on Technology Risk Management",
      publisher: "Monetary Authority of Singapore", official: true, date: "Retrieved 21 Dec 2026",
      url: "https://www.mas.gov.sg/regulation/notices/fsm-n30-trm"
    },
    "hk-licences": {
      short: "Stablecoin Rulebook: HK first licences",
      group: "Hong Kong",
      title: "Hong Kong Stablecoins Ordinance: first licences",
      publisher: "Stablecoin Rulebook", official: false, date: "Updated 15 Dec 2026",
      url: "https://stablecoinrulebook.com/hong-kong-stablecoins-ordinance-first-licences/"
    },
    "hkma-aml": {
      short: "HKMA AML/CFT Guideline for licensed stablecoin issuers",
      group: "Hong Kong",
      title: "AML/CFT related information for licensed stablecoin issuers (Guideline of 28 Jul 2025)",
      publisher: "Hong Kong Monetary Authority", official: true, date: "28 Jul 2025",
      url: "https://www.hkma.gov.hk/eng/key-functions/banking/anti-money-laundering-and-counter-financing-of-terrorism/aml-cft-related-information-for-licensed-stablecoin-issuers/"
    },
    "jp-routes": {
      short: "Pro-Innovation: Japan issuer routes",
      group: "Japan",
      title: "Japan stablecoin issuer routes 2026",
      publisher: "Pro-Innovation", official: false, date: "23 Sep 2026",
      url: "https://www.pro-innovation.net/blogs/posts/japan-stablecoin-issuer-routes-2026"
    },
    "jp-tax": {
      short: "The Block: Japan trust-type tax reporting",
      group: "Japan",
      title: "Japan’s ruling parties propose easing tax reporting for trust-type stablecoins",
      publisher: "The Block", official: false, date: "18 Dec 2026",
      url: "https://www.theblock.co/news/regulation/2026-12-18-japan-tax-reporting-trust-type-stablecoins-456092"
    },
    "uae": {
      short: "AML Zone: UAE stablecoin licensing",
      group: "United Arab Emirates",
      title: "Stablecoin licence in the UAE: CBUAE, VARA and ADGM",
      publisher: "AML Zone", official: false, date: "Updated 26 Nov 2026",
      url: "https://amlzone.com/blog/stablecoin-licence-uae"
    },
    "us-regwatch": {
      short: "RegWatch: GENIUS Act tracker",
      group: "United States",
      title: "GENIUS Act implementation tracker",
      publisher: "RegWatch", official: false, date: "2 Oct 2026",
      url: "https://www.regwatch.io/blog/genius-act-implementation-tracker"
    },
    "us-fdic": {
      short: "FDIC Board memo: GENIUS Act PPSI",
      group: "United States",
      title: "Board memo: GENIUS Act permitted payment stablecoin issuers",
      publisher: "Federal Deposit Insurance Corporation", official: true, date: "Retrieved 21 Dec 2026",
      url: "https://www.fdic.gov/board/board-memo-genius-ppsi.pdf"
    },
    "bis-1385": {
      short: "BIS Working Paper 1385",
      group: "Cross-border rails",
      title: "Working Paper 1385: Competing rails for crossborder payments: banks, fintechs and stablecoins",
      publisher: "Bank for International Settlements", official: true, date: "19 Oct 2026",
      url: "https://www.bis.org/publications/working-paper-1385-competing-rails-crossborder-payments-banks-fintechs-and-stablecoins"
    },
    "paynow": {
      short: "DollarsAndSense: overseas PayNow guide",
      group: "Cross-border rails",
      title: "Guide to overseas PayNow transfers: DuitNow, PromptPay and UPI",
      publisher: "DollarsAndSense", official: false, date: "Retrieved 21 Dec 2026",
      url: "https://dollarsandsense.sg/duitnow-promptpay-upi-guide-overseas-paynow-transfers/"
    },
    "fasb": {
      short: "Deloitte: FASB stablecoin project",
      group: "Accounting",
      title: "Heads Up: FASB adds stablecoins to its technical agenda (digital asset project)",
      publisher: "Deloitte DART", official: false, date: "Oct 2025",
      url: "https://dart.deloitte.com/USDART/home/publications/deloitte/heads-up/2025/digital-asset-project-fasb-technical-agenda-stablecoins"
    },
    "kpmg-ifrs": {
      short: "KPMG: Digital assets under IFRS",
      group: "Accounting",
      title: "Digital assets under IFRS Accounting Standards",
      publisher: "KPMG", official: false, date: "2024",
      url: "https://kpmg.com/us/en/articles/2024/digital-assets-under-ifrs-accounting-standards.html"
    }
  };
  var SOURCE_GROUPS = ["Singapore", "Hong Kong", "Japan", "United Arab Emirates", "United States", "Cross-border rails", "Accounting"];

  /* 3. Domains and 28 controls
     applies: orgs / juris / uses arrays; null means "all".
     ======================================================================= */

  var DOMAINS = [
    { id: "reg", n: 1, title: "Regulatory Licensing & Jurisdiction Scope" },
    { id: "res", n: 2, title: "Reserve Quality, Issuer Due Diligence & Custody" },
    { id: "rail", n: 3, title: "Payment Rails, On/Off-Ramps & FX Liquidity" },
    { id: "aml", n: 4, title: "Compliance, AML/CFT, Sanctions & FATF Travel Rule" },
    { id: "acc", n: 5, title: "Accounting, Tax, Treasury Controls & Audit Trail" },
    { id: "tech", n: 6, title: "Technology, Key Management, Ops Resilience & Incident Response" }
  ];

  var CONTROLS = [
    /* Domain 1 */
    { id: "REG-01", domain: "reg", title: "Token regime map for every jurisdiction in scope",
      why: "The same token can sit under different rules in each market: in Singapore a non-MAS-regulated stablecoin remains a digital payment token, and in the UAE AED-pegged tokens fall only under the CBUAE while non-AED tokens sit with VARA or ADGM. A written map stops teams treating a token as regulated where it is not.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["mas-p015", "uae"] },
    { id: "REG-02", domain: "reg", title: "Hong Kong issuer licence checked against the HKMA register",
      why: "Since 1 Aug 2025 issuing a fiat-referenced stablecoin in Hong Kong, or an HKD-referenced one anywhere, needs an HKMA licence. Only two had been granted by this date (Anchorpoint Financial and HSBC, 10 Apr 2026), so an unlicensed HKD token is a red flag.",
      applies: { orgs: null, juris: ["hkma"], uses: null }, cites: ["hk-licences"] },
    { id: "REG-03", domain: "reg", title: "MAS-SCS or DPT treatment confirmed for each Singapore token",
      why: "Consultation Paper P015-2026 proposes that only licensed issuers may call a token a ‘MAS-regulated stablecoin’; other tokens stay digital payment tokens with different protections. The framework is still at consultation, so record the assumption and the date you will recheck it.",
      applies: { orgs: null, juris: ["mas"], uses: null }, cites: ["mas-p015"] },
    { id: "REG-04", domain: "reg", title: "US counterparties and tokens checked against the GENIUS Act perimeter",
      why: "From 18 Jan 2027, 28 days after this checklist’s as-of date, payment stablecoins in the US must come from a federally or qualified-state licensed issuer. Tokens used with US counterparties need checking against that perimeter before the date, not after.",
      applies: { orgs: null, juris: ["us"], uses: null }, cites: ["us-regwatch", "us-fdic"] },
    { id: "REG-05", domain: "reg", title: "Own licensing perimeter assessed for the client offering",
      why: "Offering stablecoins to clients can bring your own firm inside a licensing regime. Japan allows issuance only through banks, trust companies or fund transfer service providers, and the UAE splits AED and non-AED tokens across three regulators.",
      applies: { orgs: ["fi", "psp"], juris: null, uses: ["co"] }, cites: ["jp-routes", "uae"] },

    /* Domain 2 */
    { id: "RES-01", domain: "res", title: "Reserve composition and segregation reviewed against 1:1 high-quality liquid assets",
      why: "The GENIUS Act requires 1:1 backing in cash, short-dated US Treasuries, overnight repo and qualifying Treasury money market funds, and the MAS proposal requires segregated reserves. Reserve quality is what keeps a token at par under stress.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["us-regwatch", "mas-p015"] },
    { id: "RES-02", domain: "res", title: "Par redemption rights, timing and minimums documented per token",
      why: "Redemption at par is a core requirement under both the GENIUS Act and the MAS proposal. You need to know whether you hold a direct claim on the issuer, how fast it pays and at what minimum, because that also drives the accounting test in ACC-01.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["us-fdic", "mas-p015"] },
    { id: "RES-03", domain: "res", title: "Monthly reserve attestations received, reviewed and escalated",
      why: "The GENIUS Act requires monthly reserve attestations. Naming a reviewer and an escalation trigger turns a published PDF into an operating control.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["us-regwatch"] },
    { id: "RES-04", domain: "res", title: "Issuer due diligence file held for every approved stablecoin",
      why: "Licence status, regime, reserve disclosures and redemption terms differ by issuer and by market. Hong Kong expects the number of licensed issuers to stay very limited, so the approved list should be short and evidenced.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["hk-licences", "mas-p015"] },
    { id: "RES-05", domain: "res", title: "Yield sourced only from tokenised MMFs or deposits, not from payment stablecoins",
      why: "The GENIUS Act restricts yield and interest on payment stablecoins. Treasury and client products should keep the payment token and the yield instrument separate so neither is misdescribed.",
      applies: { orgs: null, juris: null, uses: ["ty", "co"] }, cites: ["us-regwatch"] },

    /* Domain 3 */
    { id: "RAIL-01", domain: "rail", title: "Rail choice per corridor documented against bank wire and fintech options",
      why: "BIS research finds banks, fintechs and stablecoins now compete on the same corridors, and the stablecoin all-in cost depends on ramp fees and spreads rather than network fees. A per-corridor comparison shows where a stablecoin actually wins.",
      applies: { orgs: null, juris: null, uses: ["xb", "co"] }, cites: ["bis-1385"] },
    { id: "RAIL-02", domain: "rail", title: "Regulated on-ramp and off-ramp partners contracted in each corridor",
      why: "On-chain settlement takes seconds, but converting to and from local currency still runs through banks or licensed providers. Without contracted ramps at both ends, a stablecoin payment cannot complete.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["bis-1385"] },
    { id: "RAIL-03", domain: "rail", title: "Non-USD FX liquidity tested at expected ticket sizes",
      why: "BIS notes that stablecoin liquidity outside USD pairs can remain thin. Testing conversion depth at your real ticket size avoids discovering slippage on a live payment.",
      applies: { orgs: null, juris: null, uses: ["xb"] }, cites: ["bis-1385"] },
    { id: "RAIL-04", domain: "rail", title: "Retail instant-payment links excluded from B2B treasury flows",
      why: "PayNow links to PromptPay, UPI and DuitNow carry a retail cap of SGD 1,000 a day, which rules them out for corporate tickets. Payment policy should route B2B flows elsewhere.",
      applies: { orgs: null, juris: ["mas"], uses: ["xb"] }, cites: ["paynow"] },

    /* Domain 4 */
    { id: "AML-01", domain: "aml", title: "FATF Travel Rule data sent and received on digital payment token transfers",
      why: "MAS PSN02 guidelines apply the FATF Travel Rule to digital payment token transfers, so originator and beneficiary data must travel with the transfer. Without a working solution, counterparties may reject or hold your payments.",
      applies: { orgs: null, juris: ["mas"], uses: null }, cites: ["mas-psn02"] },
    { id: "AML-02", domain: "aml", title: "Controls aligned with the HKMA AML/CFT guideline for licensed stablecoin issuers",
      why: "The HKMA guideline of 28 Jul 2025 sets the AML/CFT expectations for licensed issuers. Firms issuing, distributing or relying on HKD stablecoins should confirm their own controls and their issuer’s meet it.",
      applies: { orgs: null, juris: ["hkma"], uses: null }, cites: ["hkma-aml"] },
    { id: "AML-03", domain: "aml", title: "Counterparty and wallet address screening before every transfer",
      why: "Both the MAS and HKMA guidance expect screening of customers and transactions. Screening wallet addresses before release is the only point where a tainted payment can still be stopped.",
      applies: { orgs: null, juris: null, uses: ["xb", "co"] }, cites: ["mas-psn02", "hkma-aml"] },
    { id: "AML-04", domain: "aml", title: "Customer due diligence and risk rating for client stablecoin activity",
      why: "Offering stablecoins to clients makes you responsible for knowing who they are and how they use the service. The MAS and HKMA guidance both set risk-based due diligence expectations.",
      applies: { orgs: ["fi", "psp"], juris: null, uses: ["co"] }, cites: ["mas-psn02", "hkma-aml"] },
    { id: "AML-05", domain: "aml", title: "Transaction monitoring with on-chain analytics and a defined escalation path",
      why: "Stablecoin transfers settle in minutes and cannot be recalled. Ongoing monitoring with clear escalation is how suspicious patterns reach compliance before more value moves.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["mas-psn02"] },

    /* Domain 5 */
    { id: "ACC-01", domain: "acc", title: "Cash-equivalent classification test documented under US GAAP and IFRS",
      why: "The FASB stablecoin project points to a three-part test: on-demand redemption, a direct right against the issuer and 1:1 segregated high-quality reserves. IFRS outcomes under IAS 7 can differ, so record the conclusion per token before year end.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["fasb", "kpmg-ifrs"] },
    { id: "ACC-02", domain: "acc", title: "Japan tax reporting position for trust-type stablecoins confirmed",
      why: "Japan’s ruling parties proposed on 18 Dec 2026 to ease tax reporting for trust-type stablecoins. Until the change is enacted, the current reporting position needs to be confirmed and the proposal tracked.",
      applies: { orgs: null, juris: ["jfsa"], uses: null }, cites: ["jp-tax", "jp-routes"] },
    { id: "ACC-03", domain: "acc", title: "Treasury policy names approved tokens, limits and approvers",
      why: "Whether a token counts as cash depends on redemption rights and reserves, so the investment policy should say which tokens are approved, the exposure limit per issuer and who signs off.",
      applies: { orgs: ["ct", "fi"], juris: null, uses: null }, cites: ["fasb"] },
    { id: "ACC-04", domain: "acc", title: "On-chain transactions reconciled to the general ledger with an audit trail",
      why: "Auditors need to trace each wallet movement to a ledger entry and its approval. Daily reconciliation also catches failed or duplicate transfers early.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["kpmg-ifrs"] },

    /* Domain 6 */
    { id: "TECH-01", domain: "tech", title: "Key management and multi-party signing policy (HSM or MPC)",
      why: "Whoever controls the private keys controls the funds. MAS technology risk guidelines expect strong cryptographic key management, and multi-party approval stops a single person moving value.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["mas-trm"] },
    { id: "TECH-02", domain: "tech", title: "Critical system availability, recovery and incident notification meet MAS Notice FSM-N30",
      why: "MAS Notice FSM-N30 sets binding technology risk requirements for regulated firms, including availability and recovery of critical systems and notifying MAS of relevant incidents. Stablecoin platforms that support client services fall in scope.",
      applies: { orgs: ["fi", "psp"], juris: ["mas"], uses: null }, cites: ["mas-n30"] },
    { id: "TECH-03", domain: "tech", title: "Incident playbook for depeg, chain outage or issuer freeze tested",
      why: "A depeg, network halt or frozen address can trap working capital within minutes. A rehearsed playbook with fallback rails limits the damage.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["mas-trm"] },
    { id: "TECH-04", domain: "tech", title: "Token contract, chain and destination address allow-lists enforced",
      why: "Sending to the wrong chain or a look-alike token contract is usually unrecoverable. Allow-lists enforced in the signing flow remove the most common operational loss.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["mas-trm"] },
    { id: "TECH-05", domain: "tech", title: "Third-party risk review of custodian, ramp and analytics providers",
      why: "Most stablecoin set-ups rely on outside custodians, ramps and analytics vendors. MAS technology risk guidelines expect firms to assess and oversee the providers their critical services depend on.",
      applies: { orgs: null, juris: null, uses: null }, cites: ["mas-trm"] }
  ];

  var CONTROL_BY_ID = {};
  CONTROLS.forEach(function (c) { CONTROL_BY_ID[c.id] = c; });

  /* 4. Sample assessment: APAC corporate treasury, cross-border B2B,
     MAS + HKMA + US. Illustrative statuses only; no real organisation.
     ======================================================================= */

  var SAMPLE = {
    profile: { org: "ct", juris: ["mas", "hkma", "us"], use: "xb", date: AS_OF_ISO },
    items: {
      "REG-01": { status: "in-place", note: "Regime map approved by Treasury Committee; owner: Group Treasury Legal." },
      "REG-02": { status: "in-place", note: "HKD counterparties limited to the two HKMA-licensed issuers on the register." },
      "REG-03": { status: "in-progress", note: "Treat USD and SGD tokens as DPTs until P015-2026 is enacted; recheck quarterly." },
      "REG-04": { status: "gap", note: "No review yet of US supplier payouts against the 18 Jan 2027 effective date." },
      "RES-01": { status: "in-place", note: "" },
      "RES-02": { status: "in-progress", note: "Direct redemption onboarding with primary issuer under way; minimum ticket confirmed." },
      "RES-03": { status: "gap", note: "Attestations published but no named reviewer or escalation trigger." },
      "RES-04": { status: "in-place", note: "" },
      "RAIL-01": { status: "in-place", note: "SG to HK and SG to US corridors compared against bank wire and fintech quotes." },
      "RAIL-02": { status: "in-progress", note: "SGD ramp live; HKD off-ramp contract in legal review." },
      "RAIL-03": { status: "gap", note: "HKD and SGD stablecoin depth untested at USD 2m tickets." },
      "RAIL-04": { status: "in-place", note: "" },
      "AML-01": { status: "in-progress", note: "Travel Rule provider selected; integration testing with two counterparties." },
      "AML-02": { status: "in-place", note: "" },
      "AML-03": { status: "in-place", note: "" },
      "AML-05": { status: "gap", note: "No on-chain analytics licence yet; monitoring is manual." },
      "ACC-01": { status: "in-progress", note: "Draft memo with auditor; IFRS view pending." },
      "ACC-03": { status: "in-place", note: "" },
      "ACC-04": { status: "in-progress", note: "" },
      "TECH-01": { status: "in-place", note: "MPC custody with 2-of-3 approval; Treasury and Finance signers." },
      "TECH-03": { status: "gap", note: "No depeg or issuer-freeze scenario in the treasury BCP." },
      "TECH-04": { status: "in-progress", note: "" },
      "TECH-05": { status: "na", note: "Covered by group procurement third-party risk process; evidence held there." }
    }
  };

  /* 5. State
     ======================================================================= */

  var state = blankState();
  var ephemeral = false; // true when loaded via ?sample=1: do not overwrite saved work

  function blankState() {
    return {
      profile: { org: "ct", juris: ["mas"], use: "xb", date: AS_OF_ISO },
      showNon: false,
      items: {}
    };
  }

  function isValidDate(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s); }

  function pickIds(list, valid) {
    var ids = valid.map(function (o) { return o.id; });
    return Array.isArray(list) ? list.filter(function (x, i) { return ids.indexOf(x) !== -1 && list.indexOf(x) === i; }) : [];
  }

  function sanitise(raw) {
    var s = blankState();
    if (!raw || typeof raw !== "object") return s;
    var p = raw.profile || {};
    if (ORGS.some(function (o) { return o.id === p.org; })) s.profile.org = p.org;
    var j = pickIds(p.juris, JURIS);
    if (j.length) s.profile.juris = j;
    if (USES.some(function (o) { return o.id === p.use; })) s.profile.use = p.use;
    if (isValidDate(p.date)) s.profile.date = p.date;
    s.showNon = raw.showNon === true;
    var items = raw.items && typeof raw.items === "object" ? raw.items : {};
    Object.keys(items).forEach(function (id) {
      if (!CONTROL_BY_ID[id]) return;
      var it = items[id] || {};
      var status = STATUS_BY_ID[it.status] ? it.status : "";
      var note = typeof it.note === "string" ? it.note.slice(0, 2000) : "";
      if (status || note) s.items[id] = { status: status, note: note };
    });
    return s;
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) state = sanitise(JSON.parse(raw));
    } catch (e) { state = blankState(); }
  }

  function save() {
    if (ephemeral) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ }
  }

  function item(id) { return state.items[id] || { status: "", note: "" }; }

  function setItem(id, patch) {
    var cur = item(id);
    var next = { status: "status" in patch ? patch.status : cur.status, note: "note" in patch ? patch.note : cur.note };
    if (!next.status && !next.note) delete state.items[id];
    else state.items[id] = next;
    save();
  }

  /* 6. Applicability (hard filters)
     ======================================================================= */

  function labelOf(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label;
    return id;
  }

  function appliesTo(c) {
    var p = state.profile, a = c.applies;
    var orgOk = !a.orgs || a.orgs.indexOf(p.org) !== -1;
    var jurOk = !a.juris || p.juris.some(function (j) { return a.juris.indexOf(j) !== -1; });
    var useOk = !a.uses || a.uses.indexOf(p.use) !== -1;
    return { ok: orgOk && jurOk && useOk, orgOk: orgOk, jurOk: jurOk, useOk: useOk };
  }

  function tagText(list, ids, allLabel) {
    return ids ? ids.map(function (id) { return labelOf(list, id); }).join(", ") : allLabel;
  }

  function appliesLine(c) {
    return [
      tagText(ORGS, c.applies.orgs, "All orgs"),
      tagText(JURIS, c.applies.juris, "All jurisdictions"),
      tagText(USES, c.applies.uses, "All use cases")
    ].join(" · ");
  }

  function whyApplies(c, r) {
    if (r.ok) {
      var parts = [];
      if (c.applies.orgs) parts.push("your organisation type is " + labelOf(ORGS, state.profile.org));
      if (c.applies.juris) {
        var hit = state.profile.juris.filter(function (j) { return c.applies.juris.indexOf(j) !== -1; });
        parts.push("you selected " + hit.map(function (j) { return labelOf(JURIS, j); }).join(" and "));
      }
      if (c.applies.uses) parts.push("your use case is " + labelOf(USES, state.profile.use));
      return parts.length ? "In scope because " + joinAnd(parts) + "." : "In scope for every profile.";
    }
    var miss = [];
    if (!r.orgOk) miss.push("an organisation type of " + orList(ORGS, c.applies.orgs));
    if (!r.jurOk) miss.push("one of " + orList(JURIS, c.applies.juris));
    if (!r.useOk) miss.push("a use case of " + orList(USES, c.applies.uses));
    return "Not in scope: needs " + joinAnd(miss) + ".";
  }

  function orList(list, ids) {
    var l = ids.map(function (id) { return labelOf(list, id); });
    return l.length > 1 ? l.slice(0, -1).join(", ") + " or " + l[l.length - 1] : l[0];
  }

  function joinAnd(parts) {
    return parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts[0];
  }

  /* 7. Counting and status rules (deterministic, no weights)
     ======================================================================= */

  function countFor(controls) {
    var c = { total: 0, place: 0, progress: 0, gap: 0, na: 0, un: 0 };
    controls.forEach(function (ctl) {
      if (!appliesTo(ctl).ok) return;
      c.total++;
      var s = item(ctl.id).status;
      if (s === "in-place") c.place++;
      else if (s === "in-progress") c.progress++;
      else if (s === "gap") c.gap++;
      else if (s === "na") c.na++;
      else c.un++;
    });
    return c;
  }

  function domainStatus(c) {
    if (c.total === 0) return { label: "Not in scope", cls: "badge-neutral" };
    if (c.gap > 0) return { label: "Blocked by gaps", cls: "badge-adverse" };
    var assessed = c.place + c.progress + c.na;
    if (assessed === 0) return { label: "Not started", cls: "badge-upcoming" };
    var relevant = c.total - c.na;
    if (relevant === 0) return { label: "All marked N/A", cls: "badge-neutral" };
    if (c.place === relevant) return { label: "Ready", cls: "badge-live" };
    return { label: "In progress", cls: "badge-consult" };
  }

  /* 8. Rendering helpers
     ======================================================================= */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function $(id) { return document.getElementById(id); }

  function fmtDate(iso) {
    if (!isValidDate(iso)) return "";
    var m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var p = iso.split("-");
    return parseInt(p[2], 10) + " " + m[parseInt(p[1], 10) - 1] + " " + p[0];
  }

  function domainOf(id) {
    for (var i = 0; i < DOMAINS.length; i++) if (DOMAINS[i].id === id) return DOMAINS[i];
    return null;
  }

  function citeHtml(ids) {
    return ids.map(function (sid) {
      var s = SOURCES[sid];
      return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(s.publisher + ": " + s.title) + '">' + esc(s.short) + "</a>" +
        ' <span class="cite-date">' + esc(s.date) + "</span>" +
        (s.official ? ' <span class="kind kind-official">Official</span>' : "");
    }).join('<span class="cite-sep"> · </span>');
  }

  /* 9. Profile
     ======================================================================= */

  function renderProfile() {
    var p = state.profile;
    $("f-org").innerHTML = ORGS.map(function (o) {
      return pill("org", o, p.org === o.id);
    }).join("");
    $("f-juris").innerHTML = JURIS.map(function (o) {
      var on = p.juris.indexOf(o.id) !== -1;
      return pill("juris", o, on);
    }).join("");
    $("f-use").innerHTML = USES.map(function (o) {
      return pill("use", o, p.use === o.id);
    }).join("");
    $("f-date").value = p.date;
    $("f-shownon").checked = state.showNon;
  }

  function pill(kind, o, on) {
    return '<button type="button" class="filter-pill" data-kind="' + kind + '" data-id="' + o.id + '" aria-pressed="' + on + '">' + esc(o.label) + "</button>";
  }

  /* 10. Summary
     ======================================================================= */

  function renderSummary() {
    var all = countFor(CONTROLS);
    var assessed = all.place + all.progress + all.gap + all.na;
    $("scope-count").innerHTML = "<strong>" + all.total + " of " + CONTROLS.length + "</strong> controls apply to your profile";

    $("kpis").innerHTML = [
      kpi("Applicable controls", all.total, "", all.un + " unassessed · " + all.na + " marked N/A"),
      kpi("In place", all.place, "kpi-place", pct(all.place, all.total - all.na) + " of in-scope controls not marked N/A"),
      kpi("In progress", all.progress, "kpi-progress", "Work started, not yet operating"),
      kpi("Open gaps", all.gap, "kpi-gap", all.gap ? "Listed first in the Gap Action Plan" : (assessed ? "None recorded" : "Nothing assessed yet"))
    ].join("");

    $("domain-rows").innerHTML = DOMAINS.map(function (d) {
      var ctls = CONTROLS.filter(function (c) { return c.domain === d.id; });
      var c = countFor(ctls);
      var st = domainStatus(c);
      return "<tr>" +
        '<th scope="row"><a class="domain-link" href="#dom-' + d.id + '"><span class="dnum">' + d.n + "</span>" + esc(d.title) + "</a>" +
        '<small class="dscope">' + c.total + " of " + ctls.length + " in scope</small></th>" +
        num(c.place) + num(c.progress) + num(c.gap) + num(c.un) + num(c.na) +
        '<td class="bar-col">' + barSvg(c) + "</td>" +
        '<td><span class="badge ' + st.cls + '">' + st.label + "</span></td>" +
        "</tr>";
    }).join("");
  }

  function pct(a, b) { return b > 0 ? Math.round((a / b) * 100) + "%" : "0%"; }

  function kpi(label, value, cls, sub) {
    return '<div class="kpi-card ' + cls + '"><div class="kpi-label">' + esc(label) + '</div><div class="kpi-value">' + value + '</div><div class="kpi-sub">' + esc(sub) + "</div></div>";
  }

  function num(n) { return '<td class="num' + (n === 0 ? " zero" : "") + '">' + n + "</td>"; }

  function barSvg(c) {
    var W = 160, H = 10;
    if (c.total === 0) {
      return '<svg class="bar" preserveAspectRatio="none" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="No controls in scope"><rect class="seg-empty" x="0" y="0" width="' + W + '" height="' + H + '" rx="2"/></svg>';
    }
    var segs = [["place", c.place], ["progress", c.progress], ["gap", c.gap], ["na", c.na], ["un", c.un]];
    var x = 0, out = "";
    segs.forEach(function (s) {
      if (!s[1]) return;
      var w = (s[1] / c.total) * W;
      out += '<rect class="seg-' + s[0] + '" x="' + x.toFixed(2) + '" y="0" width="' + w.toFixed(2) + '" height="' + H + '"/>';
      x += w;
    });
    var label = c.place + " in place, " + c.progress + " in progress, " + c.gap + " gap, " + c.na + " not applicable, " + c.un + " unassessed, of " + c.total;
    return '<svg class="bar" preserveAspectRatio="none" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(label) + '">' + out +
      '<rect class="seg-frame" x="0.5" y="0.5" width="' + (W - 1) + '" height="' + (H - 1) + '" rx="2"/></svg>';
  }

  /* 11. Gap Action Plan
     ======================================================================= */

  function renderPlan() {
    var gaps = [], active = [];
    CONTROLS.forEach(function (c) {
      if (!appliesTo(c).ok) return;
      var s = item(c.id).status;
      if (s === "gap") gaps.push(c);
      else if (s === "in-progress") active.push(c);
    });
    $("plan-count").textContent = gaps.length + " blocker" + (gaps.length === 1 ? "" : "s") + " · " + active.length + " in active work";

    if (!gaps.length && !active.length) {
      $("plan-list").innerHTML = '<div class="card empty-plan"><p>No controls are marked Gap or In progress yet. Mark controls in the six domains below and the plan builds itself, gaps first.</p>' +
        '<p><button type="button" class="text-button" data-action="sample">Load sample assessment</button> to see a worked example.</p></div>';
      return;
    }
    var html = '<ol class="plan-list">';
    gaps.concat(active).forEach(function (c) {
      var it = item(c.id);
      var gap = it.status === "gap";
      var d = domainOf(c.domain);
      html += '<li class="gap-item ' + (gap ? "is-gap" : "is-active") + '">' +
        '<div class="gap-head"><span class="badge ' + (gap ? "badge-adverse" : "badge-consult") + '">' + (gap ? "Blocker" : "Active work") + "</span>" +
        '<a class="id-pill" href="#ctl-' + c.id + '">' + c.id + "</a>" +
        '<span class="gap-domain">Domain ' + d.n + ": " + esc(d.title) + "</span></div>" +
        '<h3 class="gap-title">' + esc(c.title) + "</h3>" +
        '<p class="gap-why"><strong>Why it matters.</strong> ' + esc(c.why) + "</p>" +
        (it.note ? '<p class="gap-note"><strong>Note.</strong> ' + esc(it.note) + "</p>" : "") +
        '<p class="cite">' + citeHtml(c.cites) + "</p>" +
        "</li>";
    });
    $("plan-list").innerHTML = html + "</ol>";
  }

  /* 12. Domains and control cards
     ======================================================================= */

  function renderDomainNav() {
    $("domain-nav").innerHTML = DOMAINS.map(function (d) {
      return '<a href="#dom-' + d.id + '"><span class="dnum">' + d.n + "</span>" + esc(d.title) + "</a>";
    }).join("");
  }

  function renderDomains() {
    var html = "";
    DOMAINS.forEach(function (d) {
      var ctls = CONTROLS.filter(function (c) { return c.domain === d.id; });
      var c = countFor(ctls);
      var st = domainStatus(c);
      var visible = ctls.filter(function (ctl) { return state.showNon || appliesTo(ctl).ok; });
      html += '<section class="domain" id="dom-' + d.id + '" aria-labelledby="dom-h-' + d.id + '">' +
        '<div class="domain-header"><h3 id="dom-h-' + d.id + '"><span class="dnum">' + d.n + "</span>" + esc(d.title) + "</h3>" +
        '<div class="domain-meta"><span class="dcounts">' + c.total + " of " + ctls.length + " in scope · " + c.place + " in place · " + c.progress + " in progress · " + c.gap + " gap</span>" +
        '<span class="badge ' + st.cls + '">' + st.label + "</span></div></div>";
      if (!visible.length) {
        html += '<p class="domain-empty">No controls in this domain apply to your profile. Tick “Show non-applicable controls too” to review them.</p>';
      } else {
        html += '<div class="control-list">' + visible.map(controlCard).join("") + "</div>";
      }
      html += "</section>";
    });
    $("domain-list").innerHTML = html;
  }

  function controlCard(c) {
    var r = appliesTo(c);
    var it = item(c.id);
    var st = STATUS_BY_ID[it.status];
    var name = "st-" + c.id;
    var buttons = STATUSES.map(function (s) {
      var on = it.status === s.id;
      return '<button type="button" class="seg seg-btn-' + s.cls + '" data-ctl="' + c.id + '" data-status="' + s.id + '" aria-pressed="' + on + '"' + (r.ok ? "" : " disabled") + ">" + s.label + "</button>";
    }).join("");
    var printPill = '<span class="status-pill status-' + (st ? st.cls : "un") + '">' + (r.ok ? (st ? st.label : "Unassessed") : "Out of scope") + "</span>";
    return '<article class="control-card' + (r.ok ? "" : " is-out") + (it.status ? " has-" + STATUS_BY_ID[it.status].cls : "") + '" id="ctl-' + c.id + '">' +
      '<div class="ctl-top"><span class="id-pill">' + c.id + "</span>" +
      '<h4 class="ctl-title">' + esc(c.title) + "</h4>" + printPill + "</div>" +
      '<p class="ctl-applies"><span class="applies-label">Applies to:</span> ' + esc(appliesLine(c)) + "</p>" +
      '<p class="ctl-scope ' + (r.ok ? "in" : "out") + '">' + esc(whyApplies(c, r)) + "</p>" +
      '<div class="segmented" role="group" aria-label="Status for ' + c.id + '" data-group="' + name + '">' + buttons + "</div>" +
      '<p class="ctl-why"><strong>Why it matters.</strong> ' + esc(c.why) + "</p>" +
      '<p class="cite"><span class="cite-label">Source:</span> ' + citeHtml(c.cites) + "</p>" +
      '<div class="note-wrap' + (it.note ? " has-note" : "") + '">' +
      '<label class="note-label" for="note-' + c.id + '">Notes</label>' +
      '<textarea class="note-input" id="note-' + c.id + '" data-ctl="' + c.id + '" rows="2" maxlength="2000" placeholder="Owner, evidence, next step"' + (r.ok ? "" : " disabled") + ">" + esc(it.note) + "</textarea>" +
      '<p class="note-print"><strong>Note.</strong> <span>' + esc(it.note) + "</span></p></div>" +
      "</article>";
  }

  /* 13. Print header, sources
     ======================================================================= */

  function renderPrintHeader() {
    var p = state.profile;
    var all = countFor(CONTROLS);
    $("ph-org").textContent = labelOf(ORGS, p.org);
    $("ph-juris").textContent = p.juris.map(function (j) { return labelOf(JURIS, j); }).join(", ");
    $("ph-use").textContent = labelOf(USES, p.use);
    $("ph-date").textContent = fmtDate(p.date);
    $("ph-scope").textContent = "Sources as of 21 Dec 2026. " + all.total + " of " + CONTROLS.length + " controls in scope: " + all.place + " in place, " + all.progress + " in progress, " + all.gap + " gap, " + all.na + " N/A, " + all.un + " unassessed.";
  }

  function renderSources() {
    $("source-groups").innerHTML = SOURCE_GROUPS.map(function (g) {
      var ids = Object.keys(SOURCES).filter(function (k) { return SOURCES[k].group === g; });
      return "<section><h3>" + esc(g) + '</h3><ul class="source-list">' + ids.map(function (k) {
        var s = SOURCES[k];
        var used = CONTROLS.filter(function (c) { return c.cites.indexOf(k) !== -1; }).map(function (c) { return c.id; });
        return "<li>" + esc(s.publisher) + ', <a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + "</a>, " + esc(s.date) + "." +
          (s.official ? ' <span class="kind kind-official">Official</span>' : "") +
          '<span class="used-by">Cited by ' + used.join(", ") + "</span>" +
          '<span class="url">' + esc(s.url) + "</span></li>";
      }).join("") + "</ul></section>";
    }).join("");
  }

  function renderAll() {
    renderProfile();
    renderSummary();
    renderPlan();
    renderDomains();
    renderPrintHeader();
    renderScopeNote();
  }

  function renderScopeNote() {
    var n = $("scope-note");
    if (ephemeral) {
      n.hidden = false;
      n.textContent = "Sample assessment opened from a link. Changes on this page are not saved, so any assessment already stored in this browser is untouched.";
    } else n.hidden = true;
  }

  /* Partial refresh after a status change keeps focus on the clicked button */
  function refreshCounts() {
    renderSummary();
    renderPlan();
    renderPrintHeader();
    DOMAINS.forEach(function (d) {
      var sec = $("dom-" + d.id);
      if (!sec) return;
      var c = countFor(CONTROLS.filter(function (x) { return x.domain === d.id; }));
      var st = domainStatus(c);
      var meta = sec.querySelector(".domain-meta");
      var total = CONTROLS.filter(function (x) { return x.domain === d.id; }).length;
      meta.innerHTML = '<span class="dcounts">' + c.total + " of " + total + " in scope · " + c.place + " in place · " + c.progress + " in progress · " + c.gap + " gap</span>" +
        '<span class="badge ' + st.cls + '">' + st.label + "</span>";
    });
  }

  function updateCard(id) {
    var card = $("ctl-" + id);
    if (!card) return;
    var it = item(id);
    var st = STATUS_BY_ID[it.status];
    card.querySelectorAll(".seg").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-status") === it.status));
    });
    STATUSES.forEach(function (s) { card.classList.remove("has-" + s.cls); });
    if (st) card.classList.add("has-" + st.cls);
    var pillEl = card.querySelector(".status-pill");
    pillEl.className = "status-pill status-" + (st ? st.cls : "un");
    pillEl.textContent = st ? st.label : "Unassessed";
  }

  /* 14. Actions
     ======================================================================= */

  function flash(msg) {
    var el = $("toolbar-status");
    el.textContent = msg;
    clearTimeout(flash.t);
    flash.t = setTimeout(function () { el.textContent = ""; }, 5000);
  }

  function loadSample() {
    var hasWork = Object.keys(state.items).length > 0;
    if (hasWork && !ephemeral && !window.confirm("Replace your current assessment with the sample? Export JSON first if you want to keep it.")) return;
    state = sanitise(JSON.parse(JSON.stringify(SAMPLE)));
    save();
    renderAll();
    flash("Sample assessment loaded: APAC corporate treasury, cross-border B2B, MAS + HKMA + US.");
  }

  function exportJson() {
    var payload = {
      schema: SCHEMA, version: 1, sourcesAsOf: AS_OF_ISO, exportedOn: new Date().toISOString().slice(0, 10),
      profile: state.profile, showNon: state.showNon, items: state.items
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "stablecoin-readiness-" + state.profile.date + ".json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    flash("Assessment exported as JSON.");
  }

  function importJson(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var raw = JSON.parse(reader.result);
        if (!raw || typeof raw !== "object" || !raw.profile) throw new Error("bad");
        state = sanitise(raw);
        ephemeral = false;
        save();
        renderAll();
        flash("Imported " + Object.keys(state.items).length + " assessed controls.");
      } catch (e) {
        flash("That file is not a readiness checklist export. Nothing was changed.");
      }
    };
    reader.readAsText(file);
  }

  function reset() {
    if (!window.confirm("Clear every status and note and return to the default profile?")) return;
    state = blankState();
    if (ephemeral) {
      ephemeral = false;
      try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { /* ignore */ }
    }
    save();
    renderAll();
    flash("Assessment reset.");
  }

  function bind() {
    $("btn-print").addEventListener("click", function () { window.print(); });
    $("btn-sample").addEventListener("click", loadSample);
    $("btn-export").addEventListener("click", exportJson);
    $("btn-import").addEventListener("click", function () { $("file-import").click(); });
    $("file-import").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) importJson(e.target.files[0]);
      e.target.value = "";
    });
    $("btn-reset").addEventListener("click", reset);

    document.querySelector(".profile-card").addEventListener("click", function (e) {
      var b = e.target.closest(".filter-pill");
      if (!b) return;
      var kind = b.getAttribute("data-kind"), id = b.getAttribute("data-id");
      var p = state.profile;
      if (kind === "org") p.org = id;
      else if (kind === "use") p.use = id;
      else if (kind === "juris") {
        var i = p.juris.indexOf(id);
        if (i === -1) p.juris.push(id);
        else if (p.juris.length > 1) p.juris.splice(i, 1);
        else { flash("Keep at least one jurisdiction selected."); return; }
        p.juris.sort(function (a, c) { return indexIn(JURIS, a) - indexIn(JURIS, c); });
      }
      save();
      renderAll();
      var again = document.querySelector('.filter-pill[data-kind="' + kind + '"][data-id="' + id + '"]');
      if (again) again.focus();
    });

    $("f-date").addEventListener("change", function (e) {
      if (isValidDate(e.target.value)) { state.profile.date = e.target.value; save(); renderPrintHeader(); }
    });
    $("f-shownon").addEventListener("change", function (e) {
      state.showNon = e.target.checked; save(); renderDomains();
    });

    $("domain-list").addEventListener("click", function (e) {
      var b = e.target.closest(".seg");
      if (!b || b.disabled) return;
      var id = b.getAttribute("data-ctl"), s = b.getAttribute("data-status");
      setItem(id, { status: item(id).status === s ? "" : s });
      updateCard(id);
      refreshCounts();
    });

    $("domain-list").addEventListener("input", function (e) {
      if (!e.target.classList.contains("note-input")) return;
      var id = e.target.getAttribute("data-ctl");
      var v = e.target.value;
      setItem(id, { note: v });
      var wrap = e.target.closest(".note-wrap");
      wrap.classList.toggle("has-note", v.trim().length > 0);
      wrap.querySelector(".note-print span").textContent = v;
      clearTimeout(bind.t);
      bind.t = setTimeout(function () { renderPlan(); }, 300);
    });

    $("plan-list").addEventListener("click", function (e) {
      if (e.target.closest('[data-action="sample"]')) loadSample();
    });
  }

  function indexIn(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return i;
    return 99;
  }

  /* 15. Boot
     ======================================================================= */

  var params = new URLSearchParams(location.search);
  if (params.get("sample") === "1") {
    ephemeral = true;
    state = sanitise(JSON.parse(JSON.stringify(SAMPLE)));
  } else {
    load();
  }
  renderDomainNav();
  renderSources();
  renderAll();
  bind();
})();
