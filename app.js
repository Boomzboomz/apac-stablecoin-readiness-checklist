/* Institutional Stablecoin Readiness Checklist
   Zero-dependency vanilla JS. Public regulatory data only; sources as of 21 Dec 2026.
   Method: hard filters first (organisation, counterparty role, jurisdiction,
   use case), then plain counts. No weights, scores or rankings.
   Needs ./suite-utils.js (window.SuiteUtils) loaded first. */
(function () {
  "use strict";

  var SU = window.SuiteUtils;
  var STORAGE_KEY = "ee-readiness-checklist-v1"; // same key as v1; sanitise() upgrades old data
  var AS_OF_ISO = "2026-12-21";      // date the public sources were verified
  var FRESH_DAYS = 30;               // staleness threshold for source verification dates
  var SCHEMA = "apac-stablecoin-readiness-checklist";
  var URL_STATE_LIMIT = 3900;        // SuiteUtils ignores a ?state= param over 4000 chars

  /* 1. Profile options
     ======================================================================= */

  var ORGS = [
    { id: "ct", label: "Corporate Treasury" },
    { id: "fi", label: "Bank / FI Product Lead" },
    { id: "psp", label: "PSP / Fintech" },
    { id: "cl", label: "Compliance / Legal" }
  ];
  var CPS = [
    { id: "end-user", label: "End-User / Treasury" },
    { id: "distributor", label: "Distributor / PSP" },
    { id: "issuer", label: "Issuer / Custodian" }
  ];
  var JURIS = [
    { id: "mas", label: "MAS Singapore" },
    { id: "hkma", label: "HKMA Hong Kong" },
    { id: "jfsa", label: "Japan FSA" },
    { id: "uae", label: "UAE CBUAE / VARA / ADGM (DIFC not covered)" },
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

  var FUNCS = ["Treasury", "Legal / Compliance", "Risk", "Tech / Ops", "Finance"];
  var QUARTERS = ["Q1 2027", "Q2 2027", "Q3 2027", "Q4 2027", "TBD"];
  var LEVELS = { M: "Mandatory", R: "Recommended" };

  var NOT_DISCLOSED = "Not publicly disclosed in the cited sources";

  /* 2. Public sources
     registered: true  = listed in the suite's verified register (research-sources.md)
     registered: false = carried over from v1, not yet in the register. Control text
                         does not rely on these for regulatory facts beyond their titles.
     published: ISO date, or null where the cited source register does not state one.
     ======================================================================= */

  var SOURCES = {
    "mas-p015": {
      short: "MAS Consultation Paper P015-2026", group: "Singapore",
      title: "MAS consults on legislative amendments to implement stablecoin regulatory framework (Consultation Paper P015-2026)",
      publisher: "Monetary Authority of Singapore", official: true, registered: true,
      published: "2026-09-01", verified: "2026-12-21",
      url: "https://www.mas.gov.sg/news/media-releases/2026/mas-consults-on-legislative-amendments-to-implement-stablecoin-regulatory-framework"
    },
    "mas-psn02": {
      short: "MAS Guidelines to Notice PSN02", group: "Singapore",
      title: "Guidelines to Notice PSN02 on Prevention of Money Laundering and Countering the Financing of Terrorism (Digital Payment Token Service)",
      publisher: "Monetary Authority of Singapore", official: true, registered: false,
      published: "2024-04-02", verified: "2026-12-21",
      url: "https://www.mas.gov.sg/-/media/mas-media-library/regulation/guidelines/amld/guidelines-to-notice-psn02-on-aml-and-cft---dpt/guidelines-to-psn02-dated-2-april-2024.pdf"
    },
    "mas-trm": {
      short: "MAS Technology Risk Management Guidelines", group: "Singapore",
      title: "Technology Risk Management Guidelines",
      publisher: "Monetary Authority of Singapore", official: true, registered: false,
      published: null, verified: "2026-12-21",
      url: "https://www.mas.gov.sg/regulation/guidelines/technology-risk-management-guidelines"
    },
    "mas-n30": {
      short: "MAS Notice FSM-N30", group: "Singapore",
      title: "Notice FSM-N30 on Technology Risk Management",
      publisher: "Monetary Authority of Singapore", official: true, registered: false,
      published: null, verified: "2026-12-21",
      url: "https://www.mas.gov.sg/regulation/notices/fsm-n30-trm"
    },
    "hk-licences": {
      short: "Stablecoin Rulebook: HK first licences", group: "Hong Kong",
      title: "Hong Kong Stablecoins Ordinance: first licences",
      publisher: "Stablecoin Rulebook", official: false, registered: true,
      published: "2026-12-15", verified: "2026-12-21",
      url: "https://stablecoinrulebook.com/hong-kong-stablecoins-ordinance-first-licences/"
    },
    "hkma-aml": {
      short: "HKMA AML/CFT information for licensed stablecoin issuers", group: "Hong Kong",
      title: "AML/CFT related information for licensed stablecoin issuers",
      publisher: "Hong Kong Monetary Authority", official: true, registered: false,
      published: "2025-07-28", verified: "2026-12-21",
      url: "https://www.hkma.gov.hk/eng/key-functions/banking/anti-money-laundering-and-counter-financing-of-terrorism/aml-cft-related-information-for-licensed-stablecoin-issuers/"
    },
    "jp-routes": {
      short: "Pro-Innovation: Japan issuer routes", group: "Japan",
      title: "Japan stablecoin issuer routes 2026",
      publisher: "Pro-Innovation", official: false, registered: true,
      published: "2026-09-23", verified: "2026-12-21",
      url: "https://www.pro-innovation.net/blogs/posts/japan-stablecoin-issuer-routes-2026"
    },
    "jp-tax": {
      short: "The Block: Japan trust-type tax reporting", group: "Japan",
      title: "Japan’s ruling parties propose easing tax reporting for trust-type stablecoins",
      publisher: "The Block", official: false, registered: true,
      published: "2026-12-18", verified: "2026-12-21",
      url: "https://www.theblock.co/news/regulation/2026-12-18-japan-tax-reporting-trust-type-stablecoins-456092"
    },
    "uae": {
      short: "AML Zone: UAE stablecoin licensing", group: "United Arab Emirates",
      title: "Stablecoin licence in the UAE: CBUAE, VARA and ADGM",
      publisher: "AML Zone", official: false, registered: true,
      published: "2026-11-26", verified: "2026-12-21",
      url: "https://amlzone.com/blog/stablecoin-licence-uae"
    },
    "us-regwatch": {
      short: "RegWatch: GENIUS Act tracker", group: "United States",
      title: "GENIUS Act implementation tracker",
      publisher: "RegWatch", official: false, registered: true,
      published: "2026-10-02", verified: "2026-12-21",
      url: "https://www.regwatch.io/blog/genius-act-implementation-tracker"
    },
    "us-fdic": {
      short: "FDIC Board memo: GENIUS Act PPSI", group: "United States",
      title: "Board memo: GENIUS Act permitted payment stablecoin issuers",
      publisher: "Federal Deposit Insurance Corporation", official: true, registered: true,
      published: null, verified: "2026-12-21",
      url: "https://www.fdic.gov/board/board-memo-genius-ppsi.pdf"
    },
    "bis-1385": {
      short: "BIS Working Paper 1385", group: "Cross-border rails",
      title: "Working Paper 1385: Competing rails for crossborder payments: banks, fintechs and stablecoins",
      publisher: "Bank for International Settlements", official: true, registered: true,
      published: "2026-10-19", verified: "2026-12-21",
      url: "https://www.bis.org/publications/working-paper-1385-competing-rails-crossborder-payments-banks-fintechs-and-stablecoins"
    },
    "paynow": {
      short: "DollarsAndSense: overseas PayNow guide", group: "Cross-border rails",
      title: "Guide to overseas PayNow transfers: DuitNow, PromptPay and UPI",
      publisher: "DollarsAndSense", official: false, registered: true,
      published: null, verified: "2026-12-21",
      url: "https://dollarsandsense.sg/duitnow-promptpay-upi-guide-overseas-paynow-transfers/"
    },
    "fasb": {
      short: "Deloitte: FASB stablecoin project", group: "Accounting",
      title: "Heads Up: FASB adds stablecoins to its technical agenda (digital asset project)",
      publisher: "Deloitte DART", official: false, registered: false,
      published: null, publishedText: "Oct 2025", verified: "2026-12-21",
      url: "https://dart.deloitte.com/USDART/home/publications/deloitte/heads-up/2025/digital-asset-project-fasb-technical-agenda-stablecoins"
    },
    "kpmg-ifrs": {
      short: "KPMG: Digital assets under IFRS", group: "Accounting",
      title: "Digital assets under IFRS Accounting Standards",
      publisher: "KPMG", official: false, registered: false,
      published: null, publishedText: "2024", verified: "2026-12-21",
      url: "https://kpmg.com/us/en/articles/2024/digital-assets-under-ifrs-accounting-standards.html"
    }
  };
  var SOURCE_GROUPS = ["Singapore", "Hong Kong", "Japan", "United Arab Emirates", "United States", "Cross-border rails", "Accounting"];

  /* 3. Domains and controls
     applies: orgs / juris / uses arrays; null means "all".
     cp:      counterparty roles the control applies to (never null).
     level:   "M" Mandatory (go-live gate) or "R" Recommended.
     basis:   one plain-language line saying why the level was set.
     Organisation lists always include "cl": Compliance / Legal reviews across
     functions, so it is never filtered out on organisation type alone.
     ======================================================================= */

  var ALL_CP = ["end-user", "distributor", "issuer"];
  var HOLDERS = ["end-user", "distributor"];
  var PROVIDERS = ["distributor", "issuer"];
  var ISSUER = ["issuer"];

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
      why: "The same token can sit under different rules in each market: in Singapore a non-MAS-regulated stablecoin remains a digital payment token, and in the UAE AED-pegged payment token issuance is reserved to the CBUAE, the CBUAE also registers foreign-currency payment token issuers for UAE payments, and non-AED fiat-referenced tokens otherwise fall under VARA in Dubai (excluding the DIFC) or the FSRA in ADGM. DIFC / DFSA is not covered in the cited sources; confirm separately with DFSA counsel. A written map stops teams treating a token as regulated where it is not.",
      applies: { orgs: null, juris: null, uses: null }, cp: ALL_CP, level: "M",
      basis: "Go-live gate: every other control depends on knowing which regime covers each token.",
      facts: [
        { label: "UAE onshore payments in a foreign-currency token", value: "CBUAE registers foreign-currency payment token issuers for UAE payments; check the issuer’s CBUAE registration as well as any VARA or ADGM status" },
        { label: "DIFC (DFSA)", value: "DIFC / DFSA not covered in cited sources; confirm separately with DFSA counsel" }
      ],
      cites: ["mas-p015", "uae"] },
    { id: "REG-02", domain: "reg", title: "Hong Kong issuer licence checked against the HKMA register",
      why: "Since 1 Aug 2025 issuing a fiat-referenced stablecoin in Hong Kong, or an HKD-referenced one anywhere, needs an HKMA licence. The first two licences were granted on 10 Apr 2026 and the HKMA has said the total will stay very limited, so check every HKD token’s issuer against the register rather than assuming.",
      applies: { orgs: null, juris: ["hkma"], uses: null }, cp: HOLDERS, level: "M",
      basis: "Cited rule: the Stablecoins Ordinance licensing requirement has been in force since 1 Aug 2025.",
      facts: [
        { label: "Anchorpoint Financial Limited", value: "Licensed 10 Apr 2026 · Licence number: " + NOT_DISCLOSED },
        { label: "The Hongkong and Shanghai Banking Corporation Limited", value: "Licensed 10 Apr 2026 · Licence number: " + NOT_DISCLOSED }
      ],
      cites: ["hk-licences"] },
    { id: "REG-03", domain: "reg", title: "MAS-SCS or DPT treatment confirmed for each Singapore token",
      why: "Consultation Paper P015-2026 proposes that only licensed issuers may call a token a ‘MAS-regulated stablecoin’; other tokens stay digital payment tokens with different protections. The framework is still at consultation, so record the assumption and the date you will recheck it.",
      applies: { orgs: null, juris: ["mas"], uses: null }, cp: ALL_CP, level: "R",
      basis: "Proposal only: P015-2026 was still at consultation when the sources were verified.",
      cites: ["mas-p015"] },
    { id: "REG-04", domain: "reg", title: "US counterparties and tokens checked against the GENIUS Act PPSI perimeter",
      why: "Check counterparties and tokens against the GENIUS Act Permitted Payment Stablecoin Issuer (PPSI) perimeter (issuer licence effective date 18 Jan 2027, reported by secondary sources). Timing for intermediaries/distributors is not stated in cited sources; confirm with US counsel.",
      applies: { orgs: null, juris: ["us"], uses: null }, cp: HOLDERS, level: "M", effective: "2027-01-18",
      basis: "Cited date: the GENIUS Act (Public Law 119-27) issuer licence requirement takes effect on 18 Jan 2027. Timing for intermediaries/distributors: not stated in cited sources.",
      cites: ["us-regwatch", "us-fdic"] },
    { id: "REG-05", domain: "reg", title: "Own licensing perimeter assessed for the client offering",
      why: "Offering stablecoins to clients can bring your own firm inside a licensing regime. Japan allows issuance only through banks, trust companies or fund transfer service providers, and the UAE splits AED and non-AED tokens across three regulators (CBUAE, VARA and ADGM), with the CBUAE also registering foreign-currency payment token issuers for UAE payments. DIFC / DFSA is not covered in the cited sources.",
      applies: { orgs: ["fi", "psp", "cl"], juris: null, uses: ["co"] }, cp: PROVIDERS, level: "M",
      basis: "Cited rule: Japan and the UAE restrict who may issue, by route and by reference currency.",
      cites: ["jp-routes", "uae"] },
    { id: "REG-06", domain: "reg", title: "HKMA stablecoin issuer licence held before issuing in or for Hong Kong",
      why: "Since 1 Aug 2025 the Stablecoins Ordinance requires an HKMA licence to issue a fiat-referenced stablecoin in Hong Kong, or an HKD-referenced one anywhere. Licensed issuers appear on the register kept under section 21, and the HKMA has said the number of licences will stay very limited.",
      applies: { orgs: null, juris: ["hkma"], uses: null }, cp: ISSUER, level: "M",
      basis: "Cited rule: the HKMA licence requirement has been in force since 1 Aug 2025.",
      facts: [
        { label: "Licences granted to 10 Apr 2026", value: "Anchorpoint Financial Limited and HSBC · Licence numbers: " + NOT_DISCLOSED }
      ],
      cites: ["hk-licences"] },
    { id: "REG-07", domain: "reg", title: "US issuance only as a licensed payment stablecoin issuer from 18 Jan 2027",
      why: "The GENIUS Act, enacted 18 Jul 2025, takes effect on 18 Jan 2027. From then, payment stablecoins issued in the US need a federal or qualified-state licence. The primary federal regulators are the OCC, FDIC, Federal Reserve and NCUA.",
      applies: { orgs: null, juris: ["us"], uses: null }, cp: ISSUER, level: "M", effective: "2027-01-18",
      basis: "Cited rule: the GENIUS Act licensing requirement applies from 18 Jan 2027.",
      cites: ["us-regwatch", "us-fdic"] },
    { id: "REG-08", domain: "reg", title: "Japan issuance structured through a permitted issuer route",
      why: "Japan’s amended Payment Services Act allows stablecoins to be issued through three routes only: banks, trust companies and fund transfer service providers. JPYC, for example, registered as a fund transfer service provider on 18 Aug 2025 and began issuing on 27 Oct 2025.",
      applies: { orgs: null, juris: ["jfsa"], uses: null }, cp: ISSUER, level: "M",
      basis: "Cited rule: the amended Payment Services Act limits issuance to three routes.",
      cites: ["jp-routes"] },
    { id: "REG-09", domain: "reg", title: "UAE issuance placed with the right regulator for the reference currency",
      why: "AED-pegged payment token issuance is reserved to the CBUAE under its Payment Token Services Regulation. Tokens referenced to other currencies fall under VARA in Dubai (outside the DIFC) or under the FSRA in ADGM, and a foreign-currency payment token used for UAE payments also needs its issuer registered with the CBUAE. DIFC / DFSA is not covered in the cited sources; confirm separately with DFSA counsel.",
      applies: { orgs: null, juris: ["uae"], uses: null }, cp: ISSUER, level: "M",
      basis: "Cited rule: all three UAE regimes were in force when the sources were verified.",
      facts: [
        { label: "AED-pegged payment tokens", value: "CBUAE only (Payment Token Services Regulation), issued by UAE licensees" },
        { label: "Foreign-currency payment tokens used for UAE payments", value: "Issuer registration with the CBUAE" },
        { label: "Non-AED fiat-referenced tokens in Dubai (excluding DIFC)", value: "VARA FRVA rules" },
        { label: "Non-AED fiat-referenced tokens in ADGM", value: "FSRA FRT framework" },
        { label: "DIFC (DFSA)", value: "DIFC / DFSA not covered in cited sources; confirm separately with DFSA counsel" }
      ],
      cites: ["uae"] },
    { id: "REG-10", domain: "reg", title: "MAS-regulated stablecoin licensing plan tracked against P015-2026",
      why: "P015-2026 proposes that only licensed issuers may label tokens ‘MAS-regulated stablecoins’, covering SGD or G10-pegged single-currency stablecoins issued in Singapore. It was published for consultation on 1 Sep 2026, so plan against it and recheck before relying on it.",
      applies: { orgs: null, juris: ["mas"], uses: null }, cp: ISSUER, level: "R",
      basis: "Proposal only: P015-2026 was still at consultation when the sources were verified.",
      cites: ["mas-p015"] },
    { id: "REG-11", domain: "reg", title: "GENIUS Act foreign-issuer comparability assessed before serving US counterparties",
      why: "APAC issuers, and distributors offering their tokens, that serve US counterparties should assess how a non-US issuer’s home regime is treated under the GENIUS Act. Unverified: foreign-issuer comparability is not detailed in cited sources. Confirm the route, criteria and timing with US counsel before relying on it.",
      applies: { orgs: null, juris: ["us"], uses: null }, cp: PROVIDERS, level: "R",
      basis: "Unverified: foreign-issuer comparability is not detailed in cited sources; Recommended until sourced.",
      cites: ["us-regwatch", "us-fdic"] },
    { id: "REG-12", domain: "reg", title: "CBUAE registration checked for foreign-currency tokens used in UAE payments",
      why: "The CBUAE is the authority for registering foreign-currency payment token issuers for UAE payments, alongside VARA (Dubai, excluding the DIFC) and the FSRA (ADGM). Before paying onshore in the UAE with a USD or other foreign-currency token, check the issuer’s CBUAE registration as well as its VARA or ADGM status. Whether the duty also falls on payers is not stated in cited sources. DIFC / DFSA is not covered in the cited sources; confirm separately with DFSA counsel.",
      applies: { orgs: null, juris: ["uae"], uses: null }, cp: HOLDERS, level: "R",
      basis: "Cited regime: CBUAE registration of foreign-currency payment token issuers for UAE payments. Obligations on payers and distributors: not stated in cited sources.",
      cites: ["uae"] },

    /* Domain 2 */
    { id: "RES-01", domain: "res", title: "Reserve composition and segregation reviewed against 1:1 high-quality liquid assets",
      why: "The GENIUS Act requires 1:1 backing in cash, short-dated US Treasuries, overnight repo and qualifying Treasury money market funds, and the MAS proposal requires segregated reserves. Reserve quality is what keeps a token at par under stress.",
      applies: { orgs: null, juris: null, uses: null }, cp: HOLDERS, level: "M",
      basis: "Go-live gate: holding a token without reviewing its reserves leaves par risk unassessed.",
      cites: ["us-regwatch", "mas-p015"] },
    { id: "RES-02", domain: "res", title: "Par redemption rights, timing and minimums documented per token",
      why: "Redemption at par is a core requirement under both the GENIUS Act and the MAS proposal. You need to know whether you hold a direct claim on the issuer, how fast it pays and at what minimum, because that also drives the accounting test in ACC-01.",
      applies: { orgs: null, juris: null, uses: null }, cp: HOLDERS, level: "M",
      basis: "Go-live gate: redemption terms drive both liquidity and the accounting conclusion.",
      cites: ["us-fdic", "mas-p015"] },
    { id: "RES-03", domain: "res", title: "Monthly reserve attestations received, reviewed and escalated",
      why: "The GENIUS Act requires monthly reserve attestations. Naming a reviewer and an escalation trigger turns a published PDF into an operating control.",
      applies: { orgs: null, juris: null, uses: null }, cp: HOLDERS, level: "R",
      basis: "Good practice: the attestation duty sits with the issuer; reviewing it is your choice.",
      cites: ["us-regwatch"] },
    { id: "RES-04", domain: "res", title: "Issuer due diligence file held for every approved stablecoin",
      why: "Licence status, regime, reserve disclosures and redemption terms differ by issuer and by market. Hong Kong expects the number of licensed issuers to stay very limited, so the approved list should be short and evidenced.",
      applies: { orgs: null, juris: null, uses: null }, cp: HOLDERS, level: "M",
      basis: "Go-live gate: a token cannot be approved without an evidenced issuer file.",
      cites: ["hk-licences", "mas-p015"] },
    { id: "RES-05", domain: "res", title: "Yield sourced only from tokenised MMFs or deposits, not from payment stablecoins",
      why: "The GENIUS Act restricts yield and interest on payment stablecoins. Treasury and client products should keep the payment token and the yield instrument separate so neither is misdescribed.",
      applies: { orgs: null, juris: null, uses: ["ty", "co"] }, cp: ALL_CP, level: "R",
      basis: "Good practice: keeps products clear of the GENIUS Act yield restriction.",
      cites: ["us-regwatch"] },
    { id: "RES-06", domain: "res", title: "Reserves held 1:1 in eligible high-quality liquid assets (US)",
      why: "The GENIUS Act requires 1:1 backing in cash, short-dated US Treasuries, overnight repo and qualifying Treasury money market funds. The Singapore side is RES-10, which is Recommended because the MAS framework is still a proposal.",
      applies: { orgs: null, juris: ["us"], uses: null }, cp: ISSUER, level: "M",
      basis: "Cited rule: GENIUS Act reserve requirement (US).",
      cites: ["us-regwatch"] },
    { id: "RES-07", domain: "res", title: "Monthly reserve attestations produced and published",
      why: "The GENIUS Act requires payment stablecoin issuers to publish monthly reserve attestations. Name an owner and set a monthly publication calendar before launch.",
      applies: { orgs: null, juris: ["us"], uses: null }, cp: ISSUER, level: "M", effective: "2027-01-18",
      basis: "Cited rule: GENIUS Act monthly attestation requirement.",
      cites: ["us-regwatch"] },
    { id: "RES-08", domain: "res", title: "Redemption at par operated for holders, with timing and minimums published (US)",
      why: "Redemption at par is a core requirement of the GENIUS Act. Holders need a documented process that works under stress, not only in normal markets. The Singapore side is RES-11, which is Recommended because the MAS framework is still a proposal.",
      applies: { orgs: null, juris: ["us"], uses: null }, cp: ISSUER, level: "M",
      basis: "Cited rule: GENIUS Act par redemption (US).",
      cites: ["us-regwatch"] },
    { id: "RES-09", domain: "res", title: "Prudential capital and disclosure plan prepared against the MAS proposal",
      why: "P015-2026 proposes prudential capital and disclosure rules for MAS-regulated stablecoin issuers. It was still a consultation when the sources were verified, so build the plan now and confirm the final requirements once the law is amended.",
      applies: { orgs: null, juris: ["mas"], uses: null }, cp: ISSUER, level: "R",
      basis: "Proposal only: P015-2026 was still at consultation when the sources were verified.",
      cites: ["mas-p015"] },
    { id: "RES-10", domain: "res", title: "Reserve segregation planned against the MAS proposal (Singapore)",
      why: "Consultation Paper P015-2026 proposes reserve asset segregation for MAS-regulated stablecoin issuers. It was still at consultation when the sources were verified, so plan segregation now and confirm the final requirement once the PS Act is amended.",
      applies: { orgs: null, juris: ["mas"], uses: null }, cp: ISSUER, level: "R",
      basis: "Proposal only: P015-2026 was still at consultation when the sources were verified.",
      cites: ["mas-p015"] },
    { id: "RES-11", domain: "res", title: "Par redemption process planned against the MAS proposal (Singapore)",
      why: "Consultation Paper P015-2026 proposes redemption at par for MAS-regulated stablecoins. It was still at consultation when the sources were verified, so design the redemption process now and confirm timing and minimums once the PS Act is amended.",
      applies: { orgs: null, juris: ["mas"], uses: null }, cp: ISSUER, level: "R",
      basis: "Proposal only: P015-2026 was still at consultation when the sources were verified.",
      cites: ["mas-p015"] },

    /* Domain 3 */
    { id: "RAIL-01", domain: "rail", title: "Rail choice per corridor documented against bank wire and fintech options",
      why: "BIS research finds banks, fintechs and stablecoins now compete on the same corridors, and the stablecoin all-in cost depends on ramp fees and spreads rather than network fees. A per-corridor comparison shows where a stablecoin actually wins.",
      applies: { orgs: null, juris: null, uses: ["xb", "co"] }, cp: HOLDERS, level: "R",
      basis: "Good practice: supports the business case; no cited rule requires it.",
      cites: ["bis-1385"] },
    { id: "RAIL-02", domain: "rail", title: "Regulated on-ramp and off-ramp partners contracted in each corridor",
      why: "On-chain settlement takes seconds, but converting to and from local currency still runs through banks or licensed providers. Without contracted ramps at both ends, a stablecoin payment cannot complete.",
      applies: { orgs: null, juris: null, uses: null }, cp: ALL_CP, level: "M",
      basis: "Go-live gate: without ramps at both ends a payment cannot complete.",
      cites: ["bis-1385"] },
    { id: "RAIL-03", domain: "rail", title: "Non-USD FX liquidity tested at expected ticket sizes",
      why: "BIS notes that stablecoin liquidity outside USD pairs can remain thin. Testing conversion depth at your real ticket size avoids discovering slippage on a live payment.",
      applies: { orgs: null, juris: null, uses: ["xb"] }, cp: HOLDERS, level: "R",
      basis: "Good practice: limits slippage; no cited rule requires it.",
      cites: ["bis-1385"] },
    { id: "RAIL-04", domain: "rail", title: "Retail instant-payment links excluded from B2B treasury flows",
      why: "PayNow links to PromptPay, UPI and DuitNow carry a retail cap of SGD 1,000 a day, which rules them out for corporate tickets. Payment policy should route B2B flows elsewhere.",
      applies: { orgs: null, juris: ["mas"], uses: ["xb"] }, cp: HOLDERS, level: "R",
      basis: "Policy choice: follows from the cited SGD 1,000 a day retail cap.",
      cites: ["paynow"] },

    /* Domain 4 */
    { id: "AML-01", domain: "aml", title: "FATF Travel Rule obligations checked for virtual-asset / stablecoin transfers in each regime",
      why: "Check local FATF Travel Rule obligations for virtual-asset / stablecoin transfers under the applicable regime; specific threshold/implementation rules beyond cited sources must be confirmed with local counsel. If originator and beneficiary data cannot travel with a transfer, counterparties may reject or hold it. MAS’s PSN02 guidelines and the HKMA’s AML/CFT information for licensed stablecoin issuers are linked for further reading; both sit outside this suite’s verified source register. For Japan and the UAE, Travel Rule detail is not stated in cited sources.",
      applies: { orgs: null, juris: ["mas", "hkma", "jfsa", "uae"], uses: null }, cp: ALL_CP, level: "M",
      basis: "Go-live gate: transfers without the required data may be rejected or held. Regime-specific thresholds and implementation: not stated in cited sources.",
      cites: ["mas-psn02", "hkma-aml"] },
    { id: "AML-02", domain: "aml", title: "Issuer AML/CFT controls mapped to the HKMA guideline for licensed stablecoin issuers",
      why: "The HKMA supervises licensed issuers under a supervision guideline and an AML guideline. Map your controls to the AML guideline line by line; its detailed text sits outside this suite’s verified source register, so read it directly.",
      applies: { orgs: null, juris: ["hkma"], uses: null }, cp: ISSUER, level: "M",
      basis: "Cited rule: licensed Hong Kong issuers are supervised against an HKMA AML guideline.",
      cites: ["hk-licences", "hkma-aml"] },
    { id: "AML-03", domain: "aml", title: "Counterparty and wallet address screening before every transfer",
      why: "Stablecoin transfers settle quickly and cannot be recalled, so screening counterparties and wallet addresses before release is the only point where a tainted payment can still be stopped. This includes treasurers holding or receiving stablecoins or tokenised MMFs: screen the sending and receiving wallets and counterparties for sanctions exposure. MAS and HKMA guidance set the detail for regulated firms; read it directly.",
      applies: { orgs: null, juris: null, uses: ["xb", "ty", "co"] }, cp: ALL_CP, level: "M",
      basis: "Go-live gate: the last point at which a tainted transfer can be stopped.",
      cites: ["mas-psn02", "hkma-aml"] },
    { id: "AML-04", domain: "aml", title: "Customer due diligence and risk rating for client stablecoin activity",
      why: "Offering stablecoins to clients makes you responsible for knowing who they are and how they use the service. MAS and HKMA guidance set the detailed due diligence expectations; read it directly.",
      applies: { orgs: ["fi", "psp", "cl"], juris: null, uses: ["co"] }, cp: PROVIDERS, level: "M",
      basis: "Go-live gate: a client offering cannot open without knowing its customers.",
      cites: ["mas-psn02", "hkma-aml"] },
    { id: "AML-05", domain: "aml", title: "Transaction monitoring with on-chain analytics and a defined escalation path",
      why: "Stablecoin transfers settle in minutes and cannot be recalled. Ongoing monitoring with clear escalation is how suspicious patterns reach compliance before more value moves.",
      applies: { orgs: null, juris: null, uses: null }, cp: ALL_CP, level: "R",
      basis: "Good practice for all; regulated providers should check their own obligations.",
      cites: ["mas-psn02"] },

    /* Domain 5 */
    { id: "ACC-01", domain: "acc", title: "Cash-equivalent classification test documented under US GAAP and IFRS",
      why: "Whether a stablecoin counts as a cash equivalent depends on redemption rights and reserve quality (see RES-01 and RES-02). FASB has added stablecoins to its technical agenda and IFRS outcomes can differ, so record the conclusion per token under each framework before year end.",
      applies: { orgs: null, juris: null, uses: null }, cp: HOLDERS, level: "M",
      basis: "Go-live gate: the balance-sheet treatment must be settled before holding tokens.",
      cites: ["fasb", "kpmg-ifrs"] },
    { id: "ACC-02", domain: "acc", title: "Japan tax reporting position for trust-type stablecoins confirmed",
      why: "Japan’s ruling parties proposed on 18 Dec 2026 to ease tax reporting for trust-type stablecoins. Until the change is enacted, the current reporting position needs to be confirmed and the proposal tracked.",
      applies: { orgs: null, juris: ["jfsa"], uses: null }, cp: ALL_CP, level: "R",
      basis: "Proposal only: the 18 Dec 2026 tax change had not been enacted.",
      cites: ["jp-tax", "jp-routes"] },
    { id: "ACC-03", domain: "acc", title: "Treasury policy names approved tokens, limits and approvers",
      why: "Whether a token counts as cash depends on redemption rights and reserves, so the investment policy should say which tokens are approved, the exposure limit per issuer and who signs off.",
      applies: { orgs: ["ct", "fi", "cl"], juris: null, uses: null }, cp: HOLDERS, level: "M",
      basis: "Go-live gate: no token should be held without an approved policy and limits.",
      cites: ["fasb"] },
    { id: "ACC-04", domain: "acc", title: "On-chain transactions reconciled to the general ledger with an audit trail",
      why: "Auditors need to trace each wallet movement to a ledger entry and its approval. Daily reconciliation also catches failed or duplicate transfers early.",
      applies: { orgs: null, juris: null, uses: null }, cp: ALL_CP, level: "M",
      basis: "Go-live gate: without it, movements cannot be evidenced to auditors.",
      cites: ["kpmg-ifrs"] },

    /* Domain 6 */
    { id: "TECH-01", domain: "tech", title: "Key management and multi-party signing policy (HSM or MPC)",
      why: "Whoever controls the private keys controls the funds. Multi-party approval through an HSM or MPC set-up stops a single person moving value. MAS’s Technology Risk Management Guidelines are the reference for key management; read them directly.",
      applies: { orgs: null, juris: null, uses: null }, cp: ALL_CP, level: "M",
      basis: "Go-live gate: a single point of key control is an unrecoverable loss risk.",
      cites: ["mas-trm"] },
    { id: "TECH-02", domain: "tech", title: "Critical system availability, recovery and incident notification checked against MAS Notice FSM-N30",
      why: "MAS Notice FSM-N30 sets technology risk management requirements for MAS-regulated firms. Confirm which of its requirements on critical systems and incidents reach your stablecoin platform; read the notice directly, as it sits outside this suite’s verified source register.",
      applies: { orgs: ["fi", "psp", "cl"], juris: ["mas"], uses: null }, cp: PROVIDERS, level: "M",
      basis: "Cited rule: an MAS Notice applies to the regulated firms it names.",
      cites: ["mas-n30"] },
    { id: "TECH-03", domain: "tech", title: "Incident playbook for depeg, chain outage or issuer freeze tested",
      why: "A depeg, network halt or frozen address can trap working capital within minutes. A rehearsed playbook with fallback rails limits the damage.",
      applies: { orgs: null, juris: null, uses: null }, cp: ALL_CP, level: "R",
      basis: "Good practice: limits damage; no cited rule requires this specific playbook.",
      cites: ["mas-trm"] },
    { id: "TECH-04", domain: "tech", title: "Token contract, chain and destination address allow-lists enforced",
      why: "Sending to the wrong chain or a look-alike token contract is usually unrecoverable. Allow-lists enforced in the signing flow remove the most common operational loss.",
      applies: { orgs: null, juris: null, uses: null }, cp: ALL_CP, level: "M",
      basis: "Go-live gate: misdirected transfers are usually unrecoverable.",
      cites: ["mas-trm"] },
    { id: "TECH-05", domain: "tech", title: "Third-party risk review of custodian, ramp and analytics providers",
      why: "Most stablecoin set-ups rely on outside custodians, ramps and analytics vendors. MAS’s Technology Risk Management Guidelines are the reference for overseeing the providers critical services depend on; read them directly.",
      applies: { orgs: null, juris: null, uses: null }, cp: ALL_CP, level: "R",
      basis: "Good practice: often covered by an existing group third-party risk process.",
      cites: ["mas-trm"] }
  ];

  var CONTROL_BY_ID = {};
  CONTROLS.forEach(function (c) { CONTROL_BY_ID[c.id] = c; });

  /* 4. Sample assessment: APAC corporate treasury (end-user), cross-border B2B,
     MAS + HKMA + US. Illustrative statuses only; no real organisation.
     Sample items carry no timestamps: none were recorded.
     ======================================================================= */

  var SAMPLE = {
    profile: { org: "ct", cp: "end-user", juris: ["mas", "hkma", "us"], use: "xb", date: AS_OF_ISO },
    items: {
      "REG-01": { status: "in-place", note: "Regime map approved by Treasury Committee.", owner: "Group Treasury Legal", func: "Legal / Compliance" },
      "REG-02": { status: "in-place", note: "HKD counterparties limited to issuers on the HKMA register.", owner: "Treasury Operations", func: "Treasury" },
      "REG-03": { status: "in-progress", note: "Treat USD and SGD tokens as DPTs until P015-2026 is enacted; recheck quarterly.", owner: "Group Treasury Legal", func: "Legal / Compliance", quarter: "Q2 2027" },
      "REG-04": { status: "gap", note: "No review yet of US supplier payouts against the 18 Jan 2027 effective date.", owner: "Group Treasury Legal", func: "Legal / Compliance", quarter: "Q1 2027" },
      "RES-01": { status: "in-place", owner: "Treasury Risk", func: "Risk" },
      "RES-02": { status: "in-progress", note: "Direct redemption onboarding with primary issuer under way; minimum ticket confirmed.", owner: "Treasury Operations", func: "Treasury", quarter: "Q1 2027" },
      "RES-03": { status: "gap", note: "Attestations published but no named reviewer or escalation trigger.", owner: "Treasury Risk", func: "Risk", quarter: "Q1 2027" },
      "RES-04": { status: "in-place", owner: "Treasury Risk", func: "Risk" },
      "RAIL-01": { status: "in-place", note: "SG to HK and SG to US corridors compared against bank wire and fintech quotes." },
      "RAIL-02": { status: "in-progress", note: "SGD ramp live; HKD off-ramp contract in legal review.", owner: "Treasury Operations", func: "Treasury", quarter: "Q2 2027" },
      "RAIL-03": { status: "gap", note: "HKD and SGD stablecoin depth untested at USD 2m tickets.", owner: "Treasury Front Office", func: "Treasury", quarter: "Q2 2027" },
      "RAIL-04": { status: "in-place" },
      "AML-01": { status: "in-progress", note: "Travel Rule provider selected; integration testing with two counterparties.", owner: "Financial Crime Compliance", func: "Legal / Compliance", quarter: "Q1 2027" },
      "AML-03": { status: "in-place", owner: "Financial Crime Compliance", func: "Legal / Compliance" },
      "AML-05": { status: "gap", note: "No on-chain analytics licence yet; monitoring is manual.", owner: "Financial Crime Compliance", func: "Legal / Compliance", quarter: "TBD" },
      "ACC-01": { status: "in-progress", note: "Draft memo with auditor; IFRS view pending.", owner: "Group Financial Reporting", func: "Finance", quarter: "Q1 2027" },
      "ACC-03": { status: "in-place", owner: "Group Treasurer's office", func: "Treasury" },
      "ACC-04": { status: "in-progress", owner: "Group Financial Reporting", func: "Finance", quarter: "Q2 2027" },
      "TECH-01": { status: "in-place", note: "MPC custody with 2-of-3 approval; Treasury and Finance signers.", owner: "Treasury Systems", func: "Tech / Ops" },
      "TECH-03": { status: "gap", note: "No depeg or issuer-freeze scenario in the treasury BCP.", owner: "Treasury Systems", func: "Tech / Ops", quarter: "Q3 2027" },
      "TECH-04": { status: "na", rationale: "", owner: "Treasury Systems", func: "Tech / Ops", note: "Illustrates the Mandatory N/A rule: rationale still to be written." },
      "TECH-05": { status: "na", note: "Covered by group procurement third-party risk process; evidence held there." }
    }
  };

  /* 5. State
     ======================================================================= */

  var state = blankState();
  // "" = normal (saved to localStorage); "sample" or "link" = viewing without saving
  var ephemeral = "";
  // true while the last attempt to read or write localStorage failed (blocked, full, private mode)
  var storageFailed = false;
  // What failed, so "try again" retries the right thing: "read" (could not read
  // saved work at start-up), "exit" (could not read it when closing a shared /
  // sample view), "save", "adopt" or "import".
  var failedOp = "";
  // true while the saved assessment could not be read. Ordinary saves are
  // refused until it has been read, so unseen saved work is never overwritten.
  var readFailed = false;
  // Validated import waiting to be written after a storage failure in a shared view.
  var pendingImport = null;

  function hasOwn(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }

  function isPlainObj(v) { return v !== null && typeof v === "object" && Object.prototype.toString.call(v) === "[object Object]"; }

  // Strict lookups: string type plus own-property membership, so ["gap"] or
  // inherited keys such as "constructor" never match.
  function isStatusId(s) { return typeof s === "string" && hasOwn(STATUS_BY_ID, s); }

  function controlById(id) { return typeof id === "string" && hasOwn(CONTROL_BY_ID, id) ? CONTROL_BY_ID[id] : null; }

  function blankState() {
    return {
      profile: { org: "ct", cp: "end-user", juris: ["mas"], use: "xb", date: AS_OF_ISO },
      showNon: false,
      showRoleOut: false,
      items: {}
    };
  }

  function isValidDate(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !!SU.parseIsoDate(s); }

  // Exact UTC ISO timestamp as written by Date#toISOString. Calendar fields are
  // checked directly, so impossible dates such as 30 Feb never roll over.
  function isValidStamp(s) {
    if (typeof s !== "string" || s.length > 40) return false;
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?Z$/.exec(s);
    if (!m) return false;
    var y = +m[1], mo = +m[2] - 1, d = +m[3];
    if (+m[4] > 23 || +m[5] > 59 || +m[6] > 59) return false;
    var t = new Date(Date.UTC(y, mo, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === mo && t.getUTCDate() === d;
  }

  function hasId(list, id) { return typeof id === "string" && list.some(function (o) { return o.id === id; }); }

  function pickIds(list, valid) {
    var ids = valid.map(function (o) { return o.id; });
    return Array.isArray(list) ? list.filter(function (x, i) { return ids.indexOf(x) !== -1 && list.indexOf(x) === i; }) : [];
  }

  function str(v, max) { return typeof v === "string" ? v.slice(0, max) : ""; }

  var MAX_LEN = { note: 2000, rationale: 500, owner: 120 };

  function emptyItem() {
    return { status: "", note: "", rationale: "", owner: "", func: "", quarter: "", updated: "" };
  }

  function isBlankItem(it) {
    return !it.status && !it.note && !it.rationale && !it.owner && !it.func && !it.quarter;
  }

  function sanitiseItem(it) {
    it = isPlainObj(it) ? it : {};
    var out = emptyItem();
    out.status = isStatusId(it.status) ? it.status : "";
    out.note = str(it.note, MAX_LEN.note);
    out.rationale = str(it.rationale, MAX_LEN.rationale);
    out.owner = str(it.owner, MAX_LEN.owner);
    out.func = FUNCS.indexOf(it.func) !== -1 ? it.func : "";
    out.quarter = QUARTERS.indexOf(it.quarter) !== -1 ? it.quarter : "";
    out.updated = isValidStamp(it.updated) ? it.updated : "";
    return out;
  }

  function sanitise(raw) {
    var s = blankState();
    if (!isPlainObj(raw)) return s;
    var p = isPlainObj(raw.profile) ? raw.profile : {};
    if (hasId(ORGS, p.org)) s.profile.org = p.org;
    if (hasId(CPS, p.cp)) s.profile.cp = p.cp;
    var j = pickIds(p.juris, JURIS);
    if (j.length) s.profile.juris = j;
    if (hasId(USES, p.use)) s.profile.use = p.use;
    if (isValidDate(p.date)) s.profile.date = p.date;
    s.showNon = raw.showNon === true;
    s.showRoleOut = raw.showRoleOut === true;
    var items = isPlainObj(raw.items) ? raw.items : {};
    Object.keys(items).forEach(function (id) {
      if (!controlById(id)) return;
      var it = sanitiseItem(items[id]);
      if (!isBlankItem(it)) s.items[id] = it;
    });
    return s;
  }

  /* Strict validation for Import JSON. Unlike sanitise(), which quietly repairs
     data this app wrote itself, an imported file must be a recognised export:
     version 2 (current) or version 1 (legacy: no counterparty role, items carry
     status and note only). Returns { state } or { error }. */
  var IMPORT_VERSIONS = { 1: ["status", "note"], 2: ["status", "note", "rationale", "owner", "func", "quarter", "updated"] };
  // What a v1 file could legitimately contain: three organisations, no
  // counterparty role and the original 28 controls.
  var V1_ORGS = ["ct", "fi", "psp"];
  var V1_CONTROLS = ["REG-01", "REG-02", "REG-03", "REG-04", "REG-05", "RES-01", "RES-02", "RES-03", "RES-04", "RES-05",
    "RAIL-01", "RAIL-02", "RAIL-03", "RAIL-04", "AML-01", "AML-02", "AML-03", "AML-04", "AML-05",
    "ACC-01", "ACC-02", "ACC-03", "ACC-04", "TECH-01", "TECH-02", "TECH-03", "TECH-04", "TECH-05"];
  var PROFILE_FIELDS = { 1: ["org", "juris", "use", "date"], 2: ["org", "cp", "juris", "use", "date"] };

  function validateImport(raw) {
    function fail(msg) { return { error: msg }; }
    if (!isPlainObj(raw)) return fail("The file is not a JSON object.");
    if (raw.schema !== SCHEMA) return fail("The file is not a readiness checklist export.");
    // Strict equality only: never coerce an arbitrary value (it may be an object
    // with a hostile toString) to build the error message.
    if (raw.version !== 1 && raw.version !== 2) return fail("Unsupported or missing export version (expected 1 or 2).");
    var v = raw.version, p = raw.profile;
    if (!isPlainObj(p)) return fail("The profile is missing.");
    var pKeys = Object.keys(p);
    for (var q = 0; q < pKeys.length; q++) {
      if (PROFILE_FIELDS[v].indexOf(pKeys[q]) === -1) return fail("Unexpected profile field for a version " + v + " export: " + pKeys[q].slice(0, 40) + ".");
    }
    if (!hasId(ORGS, p.org) || (v === 1 && V1_ORGS.indexOf(p.org) === -1)) return fail("The profile has an unknown organisation / role.");
    if (v === 2 && !hasId(CPS, p.cp)) return fail("The profile has an unknown counterparty role.");
    if (!Array.isArray(p.juris) || !p.juris.length || pickIds(p.juris, JURIS).length !== p.juris.length) {
      return fail("The profile has missing, unknown or repeated jurisdictions.");
    }
    if (!hasId(USES, p.use)) return fail("The profile has an unknown use case.");
    if (!isValidDate(p.date)) return fail("The profile has an invalid assessment date.");
    if (raw.showNon !== undefined && typeof raw.showNon !== "boolean") return fail("showNon must be true or false.");
    if (raw.showRoleOut !== undefined && (v === 1 || typeof raw.showRoleOut !== "boolean")) return fail("showRoleOut must be true or false, and is not part of a version 1 export.");
    if (!isPlainObj(raw.items)) return fail("The items list is missing.");
    var fields = IMPORT_VERSIONS[v], ids = Object.keys(raw.items);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], it = raw.items[id];
      if (!controlById(id) || (v === 1 && V1_CONTROLS.indexOf(id) === -1)) return fail("Unknown control ID for a version " + v + " export: " + id.slice(0, 40) + ".");
      if (!isPlainObj(it)) return fail(id + ": entry must be an object.");
      var keys = Object.keys(it);
      for (var k = 0; k < keys.length; k++) {
        var f = keys[k], val = it[f];
        if (fields.indexOf(f) === -1) return fail(id + ": unexpected field " + f.slice(0, 40) + ".");
        if (typeof val !== "string") return fail(id + ": " + f + " must be text.");
        if (hasOwn(MAX_LEN, f) && val.length > MAX_LEN[f]) return fail(id + ": " + f + " is longer than " + MAX_LEN[f] + " characters.");
      }
      if (it.status !== undefined && it.status !== "" && !isStatusId(it.status)) return fail(id + ": unknown status.");
      if (it.func !== undefined && it.func !== "" && FUNCS.indexOf(it.func) === -1) return fail(id + ": unknown accountable function.");
      if (it.quarter !== undefined && it.quarter !== "" && QUARTERS.indexOf(it.quarter) === -1) return fail(id + ": unknown target quarter.");
      if (it.updated !== undefined && it.updated !== "" && !isValidStamp(it.updated)) return fail(id + ": invalid timestamp.");
    }
    return { state: sanitise(raw) };
  }

  // Read the saved assessment without touching the current state.
  // Returns { ok: false } when storage could not be read, otherwise
  // { ok: true, exists, state }.
  function readStorage() {
    var raw;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return { ok: false }; }
    var s;
    try { s = raw ? sanitise(JSON.parse(raw)) : blankState(); } catch (e) { s = blankState(); }
    return { ok: true, exists: !!raw, state: s };
  }

  function setStorageFailure(op) {
    storageFailed = true;
    failedOp = op;
    renderStorageWarning();
  }

  function clearStorageFailure() {
    storageFailed = false;
    failedOp = "";
    renderStorageWarning();
  }

  // Start-up load. Returns true when the saved assessment was read.
  function load() {
    var r = readStorage();
    if (!r.ok) {
      state = blankState();
      readFailed = true;
      setStorageFailure("read");
      return false;
    }
    state = r.state;
    readFailed = false;
    return true;
  }

  // Low-level write. Returns true only when the browser accepted the data.
  function writeStorage(s, op) {
    var ok = false;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); ok = true; } catch (e) { /* blocked or quota exceeded */ }
    if (ok) clearStorageFailure();
    else setStorageFailure(op || "save");
    return ok;
  }

  // Persist the current assessment. Returns true when saved; false when
  // viewing a sample / share link (nothing is written), when the saved
  // assessment has not been read yet (never overwrite unseen work), or when
  // storage failed.
  function save() {
    if (ephemeral) return false;
    if (readFailed) { setStorageFailure("read"); return false; }
    return writeStorage(state);
  }

  // true when something is saved, or when storage cannot be read (unknown is
  // treated as "there may be saved work", so callers always ask first).
  function hasSavedAssessment() {
    var r = readStorage();
    return !r.ok || r.exists;
  }

  function item(id) { return typeof id === "string" && hasOwn(state.items, id) ? state.items[id] : emptyItem(); }

  function setItem(id, patch) {
    var next = sanitiseItem(Object.assign({}, item(id), patch));
    if (isBlankItem(next)) delete state.items[id];
    else state.items[id] = next;
    save();
  }

  /* 6. Applicability (hard filters, binary pass/fail)
     ======================================================================= */

  function labelOf(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label;
    return id;
  }

  function appliesTo(c) {
    var p = state.profile, a = c.applies;
    var orgOk = !a.orgs || a.orgs.indexOf(p.org) !== -1;
    var cpOk = c.cp.indexOf(p.cp) !== -1;
    var jurOk = !a.juris || p.juris.some(function (j) { return a.juris.indexOf(j) !== -1; });
    var useOk = !a.uses || a.uses.indexOf(p.use) !== -1;
    return { ok: orgOk && cpOk && jurOk && useOk, orgOk: orgOk, cpOk: cpOk, jurOk: jurOk, useOk: useOk };
  }

  // Excluded by counterparty role alone (would apply on every other filter)
  function roleOnlyOut(r) { return !r.cpOk && r.orgOk && r.jurOk && r.useOk; }

  function isIssuerOnly(c) { return c.cp.length === 1 && c.cp[0] === "issuer"; }

  function tagText(list, ids, allLabel) {
    return ids ? ids.map(function (id) { return labelOf(list, id); }).join(", ") : allLabel;
  }

  function cpText(c) {
    return c.cp.length === CPS.length ? "All counterparty roles" : tagText(CPS, c.cp);
  }

  function appliesLine(c) {
    return [
      tagText(ORGS, c.applies.orgs, "All orgs"),
      cpText(c),
      tagText(JURIS, c.applies.juris, "All jurisdictions"),
      tagText(USES, c.applies.uses, "All use cases")
    ].join(" · ");
  }

  function whyApplies(c, r) {
    var p = state.profile;
    if (r.ok) {
      var parts = [];
      if (c.applies.orgs) parts.push("your organisation / role is " + labelOf(ORGS, p.org));
      if (c.cp.length < CPS.length) parts.push("your counterparty role is " + labelOf(CPS, p.cp));
      if (c.applies.juris) {
        var hit = p.juris.filter(function (j) { return c.applies.juris.indexOf(j) !== -1; });
        parts.push("you selected " + hit.map(function (j) { return labelOf(JURIS, j); }).join(" and "));
      }
      if (c.applies.uses) parts.push("your use case is " + labelOf(USES, p.use));
      return parts.length ? "In scope because " + joinAnd(parts) + "." : "In scope for every profile.";
    }
    var miss = [];
    if (!r.orgOk) miss.push("an organisation / role of " + orList(ORGS, c.applies.orgs));
    if (!r.cpOk) miss.push("a counterparty role of " + orList(CPS, c.cp));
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

  /* 7. Counting and blocker rules (deterministic, no weights)
     A Mandatory control in scope is an open Blocker when it is unassessed,
     marked Gap, or marked N/A without a written rationale.
     ======================================================================= */

  var NA_MISSING = "Mandatory N/A — rationale required";

  /* The single classification used by control cards, summary counts, the
     action plan, the print summary and the CSV blocker column. Anything that
     is not a known status string counts as unassessed everywhere. */
  function classify(c, it) {
    it = it || item(c.id);
    var status = isStatusId(it.status) ? it.status : "";
    var naMissing = c.level === "M" && status === "na" && !(typeof it.rationale === "string" && it.rationale.trim());
    var blocker = "";
    if (c.level === "M") {
      if (status === "gap") blocker = "Gap";
      else if (!status) blocker = "Unassessed";
      else if (naMissing) blocker = NA_MISSING;
    }
    return {
      status: status,
      def: status ? STATUS_BY_ID[status] : null,
      label: status ? STATUS_BY_ID[status].label : "Unassessed",
      naMissing: naMissing,
      blocker: blocker
    };
  }

  function needsRationale(c, it) { return classify(c, it).naMissing; }

  function blockerReason(c) { return classify(c).blocker; }

  function countFor(controls) {
    var c = { total: 0, place: 0, progress: 0, gap: 0, na: 0, un: 0,
      m: 0, mPlace: 0, mProgress: 0, mGap: 0, mUn: 0, mNaOk: 0, mNaMissing: 0, blockers: 0,
      r: 0, rGap: 0, rUn: 0, rPlace: 0 };
    controls.forEach(function (ctl) {
      if (!appliesTo(ctl).ok) return;
      c.total++;
      var k = classify(ctl), s = k.status;
      if (s === "in-place") c.place++;
      else if (s === "in-progress") c.progress++;
      else if (s === "gap") c.gap++;
      else if (s === "na") c.na++;
      else c.un++;
      if (ctl.level === "M") {
        c.m++;
        if (s === "in-place") c.mPlace++;
        else if (s === "in-progress") c.mProgress++;
        else if (s === "gap") c.mGap++;
        else if (s === "na") { if (k.naMissing) c.mNaMissing++; else c.mNaOk++; }
        else c.mUn++;
      } else {
        c.r++;
        if (s === "gap") c.rGap++;
        else if (s === "in-place") c.rPlace++;
        else if (!s) c.rUn++;
      }
    });
    c.blockers = c.mGap + c.mUn + c.mNaMissing; // equals the number of in-scope controls with classify().blocker
    c.assessed = c.total - c.un;
    return c;
  }

  function domainStatus(c) {
    if (c.total === 0) return { label: "Not in scope", cls: "badge-neutral" };
    if (c.assessed === 0) return { label: "Not started", cls: "badge-upcoming" };
    if (c.blockers > 0) return { label: "Mandatory blockers open", cls: "badge-adverse" };
    if (c.rGap > 0) return { label: "Recommended gaps", cls: "badge-consult" };
    var relevant = c.total - c.na;
    if (relevant === 0) return { label: "All marked N/A", cls: "badge-neutral" };
    if (c.place === relevant) return { label: "Ready", cls: "badge-live" };
    return { label: "In progress", cls: "badge-consult" };
  }

  /* 8. Rendering helpers
     ======================================================================= */

  var esc = SU.escapeHtml;

  function $(id) { return document.getElementById(id); }

  function fmtStamp(iso) {
    if (!isValidStamp(iso)) return "";
    var d = new Date(iso);
    var local = d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
    return SU.formatDate(local) + ", " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  function domainOf(id) {
    for (var i = 0; i < DOMAINS.length; i++) if (DOMAINS[i].id === id) return DOMAINS[i];
    return null;
  }

  function publishedText(s) {
    if (s.published) return SU.formatDate(s.published);
    if (s.publishedText) return s.publishedText;
    return "";
  }

  function citeHtml(ids) {
    return ids.map(function (sid) {
      var s = SOURCES[sid];
      var pub = publishedText(s);
      return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(s.publisher + ": " + s.title) + '">' + esc(s.short) + "</a>" +
        ' <span class="cite-date">' + esc(pub || "Publication date not publicly disclosed") + "</span>" +
        (s.official ? ' <span class="kind kind-official">Official</span>' : "") +
        (s.registered ? "" : ' <span class="kind kind-unreg">Outside verified register</span>');
    }).join('<span class="cite-sep"> · </span>');
  }

  function levelBadge(c) {
    return '<span class="badge-req badge-req-' + (c.level === "M" ? "m" : "r") + '">' + LEVELS[c.level] + "</span>";
  }

  function effectiveChip(c) {
    if (!c.effective) return "";
    var n = SU.daysUntil(c.effective);
    if (n === null) return "";
    var lead = n > 0 ? "Takes effect " : "In effect since ";
    return '<span class="eff-chip">' + lead + esc(SU.formatDate(c.effective)) + " · " + esc(SU.formatCountdown(c.effective)) + "</span>";
  }

  function options(list, cur, blankLabel) {
    return '<option value="">' + esc(blankLabel) + "</option>" + list.map(function (v) {
      return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(v) + "</option>";
    }).join("");
  }

  /* 9. Profile
     ======================================================================= */

  function renderProfile() {
    var p = state.profile;
    $("f-org").innerHTML = ORGS.map(function (o) { return pill("org", o, p.org === o.id); }).join("");
    $("f-cp").innerHTML = CPS.map(function (o) { return pill("cp", o, p.cp === o.id); }).join("");
    $("f-juris").innerHTML = JURIS.map(function (o) { return pill("juris", o, p.juris.indexOf(o.id) !== -1); }).join("");
    $("f-use").innerHTML = USES.map(function (o) { return pill("use", o, p.use === o.id); }).join("");
    $("f-date").value = p.date;
    $("f-shownon").checked = state.showNon;
    $("f-showrole").checked = state.showRoleOut;
  }

  function pill(kind, o, on) {
    return '<button type="button" class="filter-pill" data-kind="' + kind + '" data-id="' + esc(o.id) + '" aria-pressed="' + on + '">' + esc(o.label) + "</button>";
  }

  function renderRoleFilterNote() {
    var out = CONTROLS.filter(function (c) { return roleOnlyOut(appliesTo(c)); });
    var issuerOnly = out.filter(isIssuerOnly).length;
    var role = labelOf(CPS, state.profile.cp);
    var el = $("role-filter-note");
    if (!out.length) {
      el.innerHTML = "No controls are filtered out by counterparty role for " + esc(role) + ".";
      $("showrole-wrap").hidden = true;
      return;
    }
    el.innerHTML = "<strong>" + out.length + " control" + (out.length === 1 ? "" : "s") + "</strong> filtered out because they apply only to other counterparty roles" +
      (issuerOnly ? " (" + issuerOnly + " issuer-only licensing, reserve and attestation control" + (issuerOnly === 1 ? "" : "s") + ")" : "") +
      ". They are not counted for " + esc(role) + ".";
    $("showrole-wrap").hidden = false;
  }

  /* 10. Summary: blocker banner, KPIs, domain table
     ======================================================================= */

  function renderSummary() {
    var all = countFor(CONTROLS);
    $("scope-count").innerHTML = "<strong>" + all.total + " of " + CONTROLS.length + "</strong> controls apply to your profile (" + all.m + " Mandatory, " + all.r + " Recommended)";

    var banner = $("blocker-banner");
    banner.className = "blocker-banner " + (all.blockers ? "is-open" : (all.total ? "is-clear" : "is-empty"));
    if (!all.total) {
      banner.innerHTML = "<p class=\"bb-head\">No controls apply to this profile.</p>";
    } else if (all.blockers) {
      var list = CONTROLS.filter(function (c) { return appliesTo(c).ok && blockerReason(c); });
      banner.innerHTML = '<p class="bb-head"><span class="bb-num">' + all.blockers + "</span> Open Mandatory Blocker" + (all.blockers === 1 ? "" : "s") + "</p>" +
        '<p class="bb-sub">' + esc(breakdown(all)) + ". A Mandatory control stays a blocker until it is In place, In progress, or N/A with a written rationale.</p>" +
        '<p class="bb-ids">' + list.map(function (c) {
          return '<a class="id-pill" href="#ctl-' + c.id + '" title="' + esc(blockerReason(c) + ": " + c.title) + '">' + c.id + "</a>";
        }).join(" ") + "</p>";
    } else {
      banner.innerHTML = '<p class="bb-head"><span class="bb-num">0</span> Open Mandatory Blockers</p>' +
        '<p class="bb-sub">Every in-scope Mandatory control is In place, In progress or N/A with a rationale.</p>';
    }

    $("kpis").innerHTML = [
      kpi("Mandatory blockers open", all.blockers, "kpi-gap", all.m ? breakdown(all) : "No Mandatory controls in scope"),
      kpi("Mandatory met", all.mPlace, "kpi-place", all.mPlace + " of " + all.m + " In place · " + all.mProgress + " in progress · " + all.mNaOk + " N/A with rationale"),
      kpi("Recommended gaps", all.rGap, "kpi-progress", all.r + " Recommended in scope · " + all.rUn + " unassessed"),
      kpi("Assessed", all.assessed + " / " + all.total, "", pct(all.assessed, all.total) + " of in-scope controls have a status")
    ].join("");

    $("domain-rows").innerHTML = DOMAINS.map(function (d) {
      var ctls = CONTROLS.filter(function (c) { return c.domain === d.id; });
      var c = countFor(ctls);
      var st = domainStatus(c);
      return "<tr>" +
        '<th scope="row"><a class="domain-link" href="#dom-' + d.id + '"><span class="dnum">' + d.n + "</span>" + esc(d.title) + "</a>" +
        '<small class="dscope">' + c.total + " of " + ctls.length + " in scope · " + c.m + " Mandatory</small></th>" +
        num(c.blockers, "num-blocker") + num(c.place) + num(c.progress) + num(c.gap) + num(c.un) + num(c.na) +
        '<td class="bar-col">' + barSvg(c) + "</td>" +
        '<td><span class="badge ' + st.cls + '">' + st.label + "</span></td>" +
        "</tr>";
    }).join("");
  }

  function breakdown(c) {
    var parts = [];
    parts.push(c.mGap + " gap");
    parts.push(c.mUn + " unassessed");
    parts.push(c.mNaMissing + " N/A missing rationale");
    return parts.join(" · ");
  }

  function pct(a, b) { return b > 0 ? Math.round((a / b) * 100) + "%" : "0%"; }

  function kpi(label, value, cls, sub) {
    return '<div class="kpi-card ' + cls + '"><div class="kpi-label">' + esc(label) + '</div><div class="kpi-value">' + esc(value) + '</div><div class="kpi-sub">' + esc(sub) + "</div></div>";
  }

  function num(n, extra) { return '<td class="num' + (n === 0 ? " zero" : "") + (extra && n ? " " + extra : "") + '">' + n + "</td>"; }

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

  /* 11. Action Plan: Mandatory blockers, then Recommended gaps, then active work
     ======================================================================= */

  function ownerLine(it) {
    return "Owner: " + (it.owner || "Unassigned") +
      " · Function: " + (it.func || "Not set") +
      " · Target: " + (it.quarter || "Not set") +
      " · Status changed: " + (fmtStamp(it.updated) || "Not recorded");
  }

  function renderPlan() {
    var blockers = [], recGaps = [], active = [];
    CONTROLS.forEach(function (c) {
      if (!appliesTo(c).ok) return;
      var k = classify(c), s = k.status;
      if (k.blocker) blockers.push(c);
      else if (s === "gap") recGaps.push(c);
      else if (s === "in-progress") active.push(c);
    });
    // Within blockers: gaps first, then N/A without rationale, then unassessed (fixed order, no weights)
    var order = { "Gap": 0, "Unassessed": 2 };
    order[NA_MISSING] = 1;
    blockers.sort(function (a, b) {
      return order[blockerReason(a)] - order[blockerReason(b)] || CONTROLS.indexOf(a) - CONTROLS.indexOf(b);
    });

    $("plan-count").textContent = blockers.length + " Mandatory blocker" + (blockers.length === 1 ? "" : "s") + " · " +
      recGaps.length + " Recommended gap" + (recGaps.length === 1 ? "" : "s") + " · " + active.length + " in active work";

    if (!blockers.length && !recGaps.length && !active.length) {
      // Same counts as the summary, cards and CSV, so this never contradicts them.
      var cnt = countFor(CONTROLS), msg;
      if (!cnt.total) msg = "No controls are in scope for this profile.";
      else if (cnt.un) msg = "No Mandatory blockers, gaps or active work, but " + cnt.un + " in-scope control" +
        (cnt.un === 1 ? " is" : "s are") + " still Unassessed.";
      else msg = "No open items. Every in-scope control is In place or N/A, and every Mandatory N/A has a rationale.";
      $("plan-list").innerHTML = '<div class="card empty-plan"><p>' + esc(msg) + "</p></div>";
      return;
    }
    var html = "";
    if (blockers.length) html += planGroup("Open Mandatory Blockers", blockers, "blocker");
    if (recGaps.length) html += planGroup("Recommended gaps", recGaps, "rgap");
    if (active.length) html += planGroup("Active work (not blocking)", active, "active");
    $("plan-list").innerHTML = html;
  }

  function planGroup(title, list, kind) {
    return '<h3 class="plan-group-h">' + esc(title) + ' <span class="plan-group-n">' + list.length + "</span></h3>" +
      '<ol class="plan-list">' + list.map(function (c) { return planItem(c, kind); }).join("") + "</ol>";
  }

  function planItem(c, kind) {
    var it = item(c.id);
    var d = domainOf(c.domain);
    var reason = blockerReason(c);
    var tag = kind === "blocker" ? '<span class="badge badge-adverse">Blocker: ' + esc(reason) + "</span>"
      : kind === "rgap" ? '<span class="badge badge-consult">Recommended gap</span>'
      : '<span class="badge badge-upcoming">Active work</span>';
    var full = kind !== "blocker" || reason !== "Unassessed";
    return '<li class="gap-item is-' + kind + (full ? "" : " is-compact") + '">' +
      '<div class="gap-head">' + tag + levelBadge(c) +
      '<a class="id-pill" href="#ctl-' + c.id + '">' + c.id + "</a>" +
      '<span class="gap-domain">Domain ' + d.n + ": " + esc(d.title) + "</span></div>" +
      '<h4 class="gap-title">' + esc(c.title) + "</h4>" +
      '<p class="gap-owner">' + esc(ownerLine(it)) + "</p>" +
      (full ? '<p class="gap-why"><strong>Why it matters.</strong> ' + esc(c.why) + "</p>" : "") +
      (it.rationale ? '<p class="gap-note"><strong>N/A rationale.</strong> ' + esc(it.rationale) + "</p>" : "") +
      (it.note ? '<p class="gap-note"><strong>Note.</strong> ' + esc(it.note) + "</p>" : "") +
      (full ? '<p class="cite">' + citeHtml(c.cites) + "</p>" : "") +
      "</li>";
  }

  /* 12. Domains and control cards
     ======================================================================= */

  function renderDomainNav() {
    $("domain-nav").innerHTML = DOMAINS.map(function (d) {
      return '<a href="#dom-' + d.id + '"><span class="dnum">' + d.n + "</span>" + esc(d.title) + "</a>";
    }).join("");
  }

  function isVisible(c) {
    var r = appliesTo(c);
    return r.ok || state.showNon || (state.showRoleOut && !r.cpOk);
  }

  function domainMetaHtml(d) {
    var ctls = CONTROLS.filter(function (x) { return x.domain === d.id; });
    var c = countFor(ctls);
    var st = domainStatus(c);
    return '<span class="dcounts">' + c.total + " of " + ctls.length + " in scope · " + c.blockers + " Mandatory blocker" + (c.blockers === 1 ? "" : "s") + " · " + c.place + " in place · " + c.gap + " gap</span>" +
      '<span class="badge ' + st.cls + '">' + st.label + "</span>";
  }

  function renderDomains() {
    var html = "";
    DOMAINS.forEach(function (d) {
      var ctls = CONTROLS.filter(function (c) { return c.domain === d.id; });
      var visible = ctls.filter(isVisible);
      html += '<section class="domain" id="dom-' + d.id + '" aria-labelledby="dom-h-' + d.id + '">' +
        '<div class="domain-header"><h3 id="dom-h-' + d.id + '"><span class="dnum">' + d.n + "</span>" + esc(d.title) + "</h3>" +
        '<div class="domain-meta">' + domainMetaHtml(d) + "</div></div>";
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
    var k = classify(c, it);
    var st = k.def;
    var dis = r.ok ? "" : " disabled";
    var missing = r.ok && k.naMissing;
    var reason = r.ok ? k.blocker : "";
    var buttons = STATUSES.map(function (s) {
      return '<button type="button" class="seg seg-btn-' + s.cls + '" data-ctl="' + c.id + '" data-status="' + s.id + '" aria-pressed="' + (k.status === s.id) + '"' + dis + ">" + s.label + "</button>";
    }).join("");
    var printPill = '<span class="status-pill status-' + (st ? st.cls : "un") + '">' + (r.ok ? k.label : "Out of scope") + "</span>";
    var facts = c.facts ? '<dl class="ctl-facts">' + c.facts.map(function (f) {
      return "<div><dt>" + esc(f.label) + "</dt><dd>" + esc(f.value) + "</dd></div>";
    }).join("") + "</dl>" : "";
    var ratId = "rat-" + c.id;

    return '<article class="control-card' + (r.ok ? "" : " is-out") + (st ? " has-" + st.cls : "") + (reason ? " is-blocker" : "") + '" id="ctl-' + c.id + '">' +
      '<div class="ctl-top"><span class="id-pill">' + c.id + "</span>" + levelBadge(c) +
      (reason ? '<span class="blocker-flag">' + (missing ? NA_MISSING : "Blocker") + "</span>" : "") +
      printPill + "</div>" +
      '<h4 class="ctl-title">' + esc(c.title) + "</h4>" +
      '<p class="ctl-applies"><span class="applies-label">Applies to:</span> ' + esc(appliesLine(c)) + "</p>" +
      '<p class="ctl-scope ' + (r.ok ? "in" : "out") + '">' + esc(whyApplies(c, r)) + "</p>" +
      '<p class="ctl-basis"><strong>' + LEVELS[c.level] + ".</strong> " + esc(c.basis) + " " + effectiveChip(c) + "</p>" +
      '<div class="segmented" role="group" aria-label="Status for ' + c.id + '">' + buttons + "</div>" +
      (k.status === "na" ?
        '<div class="rationale-wrap' + (missing ? " is-missing" : "") + '">' +
        '<label class="note-label" for="' + ratId + '">N/A rationale' + (c.level === "M" ? " (required for a Mandatory control)" : " (optional)") + "</label>" +
        '<input type="text" class="fld rationale-input" id="' + ratId + '" data-ctl="' + c.id + '" data-field="rationale" maxlength="500" value="' + esc(it.rationale) + '" placeholder="Why this control does not apply to you"' + dis + (missing ? ' aria-invalid="true" aria-describedby="' + ratId + '-warn"' : "") + ">" +
        '<p class="rationale-warn" id="' + ratId + '-warn"' + (missing ? "" : " hidden") + ">Mandatory N/A — rationale required. Until it is written, this control counts as an open blocker.</p>" +
        "</div>" : "") +
      '<div class="ctl-fields">' +
      '<label class="fld-wrap"><span class="note-label">Owner</span><input type="text" class="fld" data-ctl="' + c.id + '" data-field="owner" maxlength="120" value="' + esc(it.owner) + '" placeholder="Name or team"' + dis + "></label>" +
      '<label class="fld-wrap"><span class="note-label">Accountable function</span><select class="fld" data-ctl="' + c.id + '" data-field="func"' + dis + ">" + options(FUNCS, it.func, "Not set") + "</select></label>" +
      '<label class="fld-wrap"><span class="note-label">Target quarter</span><select class="fld" data-ctl="' + c.id + '" data-field="quarter"' + dis + ">" + options(QUARTERS, it.quarter, "Not set") + "</select></label>" +
      "</div>" +
      '<p class="ctl-updated">Status last changed: <time' + (it.updated ? ' datetime="' + esc(it.updated) + '"' : "") + ">" + esc(fmtStamp(it.updated) || "Not recorded") + "</time></p>" +
      '<p class="fields-print">' + esc(ownerLine(it)) + (it.rationale ? " · N/A rationale: " + esc(it.rationale) : "") + "</p>" +
      '<p class="ctl-why"><strong>Why it matters.</strong> ' + esc(c.why) + "</p>" + facts +
      '<p class="cite"><span class="cite-label">Source:</span> ' + citeHtml(c.cites) + "</p>" +
      '<div class="note-wrap' + (it.note ? " has-note" : "") + '">' +
      '<label class="note-label" for="note-' + c.id + '">Notes</label>' +
      '<textarea class="note-input" id="note-' + c.id + '" data-ctl="' + c.id + '" rows="2" maxlength="2000" placeholder="Evidence, next step"' + dis + ">" + esc(it.note) + "</textarea>" +
      '<p class="note-print"><strong>Note.</strong> <span>' + esc(it.note) + "</span></p></div>" +
      "</article>";
  }

  function replaceCard(id, focusSel) {
    var card = $("ctl-" + id);
    if (!card) return;
    var tmp = document.createElement("div");
    tmp.innerHTML = controlCard(CONTROL_BY_ID[id]);
    var fresh = tmp.firstChild;
    card.parentNode.replaceChild(fresh, card);
    if (focusSel) {
      var f = fresh.querySelector(focusSel);
      if (f) f.focus();
    }
  }

  function updateRationaleState(id) {
    var card = $("ctl-" + id);
    if (!card) return;
    var c = CONTROL_BY_ID[id];
    var missing = appliesTo(c).ok && needsRationale(c, item(id));
    var reason = appliesTo(c).ok ? blockerReason(c) : "";
    var wrap = card.querySelector(".rationale-wrap");
    if (wrap) {
      wrap.classList.toggle("is-missing", missing);
      var input = wrap.querySelector("input");
      if (missing) { input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", input.id + "-warn"); }
      else { input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby"); }
      wrap.querySelector(".rationale-warn").hidden = !missing;
    }
    card.classList.toggle("is-blocker", !!reason);
    var flag = card.querySelector(".blocker-flag");
    if (reason) {
      if (!flag) {
        flag = document.createElement("span");
        flag.className = "blocker-flag";
        card.querySelector(".status-pill").before(flag);
      }
      flag.textContent = missing ? NA_MISSING : "Blocker";
    } else if (flag) flag.remove();
  }

  function updateFieldsPrint(id) {
    var card = $("ctl-" + id);
    if (!card) return;
    var it = item(id);
    card.querySelector(".fields-print").textContent = ownerLine(it) + (it.rationale ? " · N/A rationale: " + it.rationale : "");
  }

  /* 13. Print brief (executive summary), sources, freshness
     ======================================================================= */

  function scopeFilters() {
    var p = state.profile;
    return {
      "Jurisdictions": p.juris.map(function (j) { return labelOf(JURIS, j); }),
      "Organisation / role": labelOf(ORGS, p.org),
      "Counterparty role": labelOf(CPS, p.cp),
      "Use case": labelOf(USES, p.use),
      "Assessment date": SU.formatDate(p.date)
    };
  }

  function sourcesAsOfLine() {
    var days = SU.daysSince(AS_OF_ISO);
    var stale = SU.isStale(AS_OF_ISO, FRESH_DAYS);
    return "Sources verified " + SU.formatDate(AS_OF_ISO) + " (" + (days <= 0 ? "today" : days + (days === 1 ? " day" : " days") + " ago") + ")" +
      (stale ? ". Older than " + FRESH_DAYS + " days: re-verify before relying on them." : ".");
  }

  function preparePrint(open) {
    var all = countFor(CONTROLS);
    SU.preparePrintHeader({
      kicker: "External Engine · Committee handoff",
      title: "Institutional Stablecoin Readiness: executive summary",
      subtitle: all.blockers + " open Mandatory blocker" + (all.blockers === 1 ? "" : "s") + " · " + all.mPlace + " of " + all.m + " Mandatory met · " + all.rGap + " Recommended gap" + (all.rGap === 1 ? "" : "s") + " · " + all.assessed + " of " + all.total + " assessed",
      filters: scopeFilters(),
      scope: sourcesAsOfLine() + " Public regulatory information only; hard filters, plain counts, no weights or scores.",
      source: "Institutional Stablecoin Readiness Checklist · Public sources as of " + SU.formatDate(AS_OF_ISO) + " · Not legal, regulatory, accounting, tax or investment advice",
      print: !!open
    });
  }

  function renderExecSummary() {
    var all = countFor(CONTROLS);
    var p = state.profile;
    var inScope = CONTROLS.filter(function (c) { return appliesTo(c).ok; });
    var blockers = inScope.filter(function (c) { return blockerReason(c); });
    var mNa = inScope.filter(function (c) { return c.level === "M" && classify(c).status === "na"; });
    var roleOut = CONTROLS.filter(function (c) { return roleOnlyOut(appliesTo(c)); }).length;

    var html = '<h2>Executive summary</h2>' +
      '<p class="es-scope"><strong>Scope.</strong> ' + esc(p.juris.map(function (j) { return labelOf(JURIS, j); }).join(", ")) + " · " +
      esc(labelOf(ORGS, p.org)) + " · Counterparty role: " + esc(labelOf(CPS, p.cp)) + " · " + esc(labelOf(USES, p.use)) +
      ". " + all.total + " of " + CONTROLS.length + " controls in scope" + (roleOut ? "; " + roleOut + " filtered out by counterparty role" : "") + ". " + esc(sourcesAsOfLine()) + "</p>";

    html += '<table class="data-table es-table es-counts"><thead><tr><th scope="col">Measure</th><th scope="col" class="num">Count</th><th scope="col">Detail</th></tr></thead><tbody>' +
      esRow("Open Mandatory blockers", all.blockers, breakdown(all)) +
      esRow("Mandatory met (In place)", all.mPlace, "of " + all.m + " Mandatory in scope · " + all.mProgress + " in progress · " + all.mNaOk + " N/A with rationale") +
      esRow("Recommended gaps", all.rGap, "of " + all.r + " Recommended in scope · " + all.rUn + " unassessed") +
      esRow("Assessed progress", all.assessed + " / " + all.total, pct(all.assessed, all.total) + " of in-scope controls have a status") +
      "</tbody></table>";

    html += "<h3>Open Mandatory blockers</h3>";
    if (!blockers.length) {
      html += "<p>No open Mandatory blockers.</p>";
    } else {
      html += '<table class="data-table es-table"><thead><tr><th scope="col">ID</th><th scope="col">Control</th><th scope="col">Blocker</th><th scope="col">Owner</th><th scope="col">Function</th><th scope="col">Target</th></tr></thead><tbody>' +
        blockers.map(function (c) {
          var it = item(c.id);
          return "<tr><td>" + c.id + "</td><td>" + esc(c.title) + "</td><td>" + esc(blockerReason(c)) + "</td><td>" + esc(it.owner || "Unassigned") + "</td><td>" + esc(it.func || "Not set") + "</td><td>" + esc(it.quarter || "Not set") + "</td></tr>";
        }).join("") + "</tbody></table>";
    }

    html += "<h3>Mandatory controls marked N/A</h3>";
    if (!mNa.length) {
      html += "<p>No Mandatory control is marked N/A.</p>";
    } else {
      html += '<table class="data-table es-table"><thead><tr><th scope="col">ID</th><th scope="col">Control</th><th scope="col">Rationale</th><th scope="col">Owner</th></tr></thead><tbody>' +
        mNa.map(function (c) {
          var it = item(c.id);
          return "<tr><td>" + c.id + "</td><td>" + esc(c.title) + "</td><td>" + (it.rationale.trim() ? esc(it.rationale) : "<strong>Mandatory N/A — rationale required</strong>") + "</td><td>" + esc(it.owner || "Unassigned") + "</td></tr>";
        }).join("") + "</tbody></table>";
    }
    $("exec-summary").innerHTML = html;
  }

  function esRow(label, n, detail) {
    return "<tr><th scope=\"row\">" + esc(label) + '</th><td class="num">' + esc(n) + "</td><td>" + esc(detail) + "</td></tr>";
  }

  function renderFreshness() {
    $("freshness").innerHTML = SU.formatVerifiedPill(AS_OF_ISO, FRESH_DAYS);
  }

  function renderSources() {
    $("source-groups").innerHTML = SOURCE_GROUPS.map(function (g) {
      var ids = Object.keys(SOURCES).filter(function (k) { return SOURCES[k].group === g; });
      return "<section><h3>" + esc(g) + '</h3><ul class="source-list">' + ids.map(function (k) {
        var s = SOURCES[k];
        var used = CONTROLS.filter(function (c) { return c.cites.indexOf(k) !== -1; }).map(function (c) { return c.id; });
        var pub = publishedText(s);
        return "<li>" + esc(s.publisher) + ', <a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + "</a>. " +
          "Published: " + esc(pub || "Not publicly disclosed in the cited source register") + ". " +
          '<span class="src-badges">' +
          (s.official ? '<span class="badge-tier-official">Official</span> ' : '<span class="badge-tier-secondary">Secondary</span> ') +
          (s.registered ? "" : '<span class="badge-warn-licence" title="Not listed in research-sources.md">Outside verified register</span> ') +
          SU.formatVerifiedPill(s.verified, FRESH_DAYS) + "</span>" +
          '<span class="used-by">Cited by ' + used.join(", ") + "</span>" +
          '<span class="url">' + esc(s.url) + "</span></li>";
      }).join("") + "</ul></section>";
    }).join("");
  }

  function renderAll() {
    renderProfile();
    renderRoleFilterNote();
    renderSummary();
    renderPlan();
    renderDomains();
    renderExecSummary();
    renderScopeNote();
    renderShareOption();
    renderStorageWarning();
    preparePrint(false);
  }

  function renderScopeNote() {
    var n = $("scope-note");
    if (ephemeral === "sample") {
      n.hidden = false;
      n.innerHTML = "Sample assessment opened from a link. Changes on this page, including Reset, are not saved, so any assessment already stored in this browser is untouched. " +
        '<button type="button" class="text-button" data-action="exit">Close sample and open my saved assessment</button>';
    } else if (ephemeral === "link") {
      n.hidden = false;
      n.innerHTML = "Assessment opened from a share link. Changes, including Reset, are not saved until you choose to keep it, so anything already stored in this browser is untouched. " +
        '<button type="button" class="text-button" data-action="adopt">Save this assessment to this browser</button> · ' +
        '<button type="button" class="text-button" data-action="exit">Close it and open my saved assessment</button>';
    } else n.hidden = true;
  }

  /* Partial refresh that leaves control cards (and focus) alone */
  function refreshCounts() {
    renderRoleFilterNote();
    renderShareOption();
    renderSummary();
    renderPlan();
    renderExecSummary();
    preparePrint(false);
    DOMAINS.forEach(function (d) {
      var sec = $("dom-" + d.id);
      if (sec) sec.querySelector(".domain-meta").innerHTML = domainMetaHtml(d);
    });
  }

  var refreshTimer = null;
  function refreshSoon() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refreshCounts, 250);
  }

  /* 14. CSV action plan and share link
     ======================================================================= */

  function csvRows() {
    return CONTROLS.filter(function (c) { return appliesTo(c).ok; }).map(function (c) {
      var it = item(c.id);
      var k = classify(c, it);
      var notes = [];
      if (it.rationale) notes.push("N/A rationale: " + it.rationale);
      else if (k.naMissing) notes.push("N/A rationale: " + NA_MISSING);
      if (it.note) notes.push("Notes: " + it.note);
      return {
        id: c.id,
        pillar: domainOf(c.domain).title,
        control: c.title,
        level: LEVELS[c.level],
        cp: c.cp.map(function (x) { return labelOf(CPS, x); }).join("; "),
        status: k.label,
        blocker: k.blocker ? "Yes: " + k.blocker : "No",
        owner: it.owner,
        func: it.func,
        quarter: it.quarter,
        notes: notes.join(" | "),
        updated: it.updated,
        source: c.cites.map(function (sid) { return SOURCES[sid].short + " (" + SOURCES[sid].url + ")"; }).join("; ")
      };
    });
  }

  function exportCsv() {
    var rows = csvRows();
    SU.downloadCsv("stablecoin-readiness-action-plan-" + state.profile.date + ".csv", [
      { key: "id", label: "Control ID" },
      { key: "pillar", label: "Pillar" },
      { key: "control", label: "Control" },
      { key: "level", label: "Requirement Level" },
      { key: "cp", label: "Counterparty Scope" },
      { key: "status", label: "Status" },
      { key: "blocker", label: "Blocker Flag" },
      { key: "owner", label: "Owner" },
      { key: "func", label: "Accountable Function" },
      { key: "quarter", label: "Target Quarter" },
      { key: "notes", label: "Rationale/Notes" },
      { key: "updated", label: "Last Updated" },
      { key: "source", label: "Source" }
    ], rows);
    SU.showToast("CSV action plan exported: " + rows.length + " in-scope controls.", "success");
  }

  // Saved entries for controls outside the current profile scope. They are
  // left out of share links unless the user ticks the opt-in checkbox.
  function outOfScopeEntries() {
    return Object.keys(state.items).filter(function (id) {
      var c = controlById(id);
      return c && !appliesTo(c).ok;
    });
  }

  // Opt-in consent to share out-of-scope entries is tied to the exact set of
  // entries it was given for. It is withdrawn when the assessment is replaced
  // (resetShareConsent) or when that set changes.
  var shareOutSig = "";

  function outOfScopeSig() { return outOfScopeEntries().join(","); }

  function resetShareConsent() {
    var box = $("f-share-out");
    if (box) box.checked = false;
    shareOutSig = "";
  }

  function includeOutOfScope() {
    var box = $("f-share-out");
    if (!box || !box.checked) return false;
    var sig = outOfScopeSig();
    if (!sig || sig !== shareOutSig) { resetShareConsent(); return false; }
    return true;
  }

  function renderShareOption() {
    var n = outOfScopeEntries().length;
    var wrap = $("share-out-wrap"), box = $("f-share-out");
    if (!wrap || !box) return;
    wrap.hidden = !n;
    if (!n || (box.checked && outOfScopeSig() !== shareOutSig)) resetShareConsent();
    $("share-out-label").textContent = "Also include " + n + " out-of-scope control" + (n === 1 ? "" : "s") +
      " with saved entries in the share link (their statuses, owners, notes and rationales become readable by anyone with the link)";
  }

  // Compact item map for the URL. Levels: 0 everything, 1 drop notes, 2 also drop timestamps.
  // Only controls in scope for the current profile are included unless includeOut is true.
  function compactItems(level, includeOut) {
    var out = {};
    Object.keys(state.items).forEach(function (id) {
      var c = controlById(id);
      if (!c || (!includeOut && !appliesTo(c).ok)) return;
      var it = state.items[id], o = {};
      if (it.status) o.s = it.status;
      if (it.owner) o.o = it.owner;
      if (it.func) o.f = it.func;
      if (it.quarter) o.q = it.quarter;
      if (it.rationale) o.r = it.rationale;
      if (level < 1 && it.note) o.n = it.note;
      if (level < 2 && it.updated) o.t = it.updated;
      if (Object.keys(o).length) out[id] = o;
    });
    return out;
  }

  function shareState(level, includeOut) {
    var p = state.profile;
    var s = { org: p.org, cp: p.cp, juris: p.juris.slice(), use: p.use, date: p.date };
    var a = level < 3 ? compactItems(level, includeOut) : {};
    if (Object.keys(a).length) s.a = a;
    return s;
  }

  function stateParamLength(obj) {
    var packed = new URLSearchParams(SU.encodeUrlState(obj)).get("state");
    return packed ? packed.length : 0;
  }

  function copyLink(btn) {
    var includeOut = includeOutOfScope();
    var left = includeOut ? 0 : outOfScopeEntries().length;
    var level = 0, obj = shareState(0, includeOut);
    while (level < 3 && stateParamLength(obj) > URL_STATE_LIMIT) {
      level++;
      obj = shareState(level, includeOut);
    }
    SU.copyShareLink(obj, btn).then(function (ok) {
      if (!ok) return;
      var leftNote = left ? " " + left + " out-of-scope control" + (left === 1 ? " was" : "s were") + " left out." : "";
      if (level === 0) {
        if (obj.a) setTimeout(function () { SU.showToast("Reminder: this link carries the owner names, notes and rationales you entered." + leftNote, "warn"); }, 2700);
        else if (left) setTimeout(function () { SU.showToast("Link copied with filters only." + leftNote, "info"); }, 2700);
        return;
      }
      var msg = level === 1 ? "Link copied without notes, to keep it short enough to open."
        : level === 2 ? "Link copied without notes or timestamps, to keep it short enough to open."
        : "Link copied with filters only: the assessment is too large for a link. Use Export JSON instead.";
      setTimeout(function () { SU.showToast(msg + leftNote, "warn"); }, 2700);
    });
  }

  function stateFromUrl() {
    var u = SU.decodeUrlState({ schema: { org: "string", cp: "string", juris: "array", use: "string", date: "string", sample: "string" } });
    if (u.sample === "1") return { kind: "sample" };
    if (!u.org && !u.cp && !u.juris && !u.use && !u.a) return null;
    var raw = { profile: { org: u.org, cp: u.cp, juris: u.juris, use: u.use, date: u.date }, items: {} };
    var a = u.a && typeof u.a === "object" && !Array.isArray(u.a) ? u.a : {};
    Object.keys(a).forEach(function (id) {
      var x = a[id] || {};
      raw.items[id] = { status: x.s, owner: x.o, func: x.f, quarter: x.q, rationale: x.r, note: x.n, updated: x.t };
    });
    return { kind: "link", state: sanitise(raw) };
  }

  /* 15. Actions
     ======================================================================= */

  function loadSample() {
    var hasWork = Object.keys(state.items).length > 0;
    if (hasWork && !ephemeral && !window.confirm("Replace your current assessment with the sample? Export JSON first if you want to keep it.")) return;
    state = sanitise(JSON.parse(JSON.stringify(SAMPLE)));
    resetShareConsent();
    if (ephemeral) ephemeral = "sample"; // a shared view stays unsaved
    save();
    renderAll();
    SU.showToast("Sample loaded: APAC corporate treasury (end-user), cross-border B2B, MAS + HKMA + US.", "success");
  }

  function exportJson() {
    var payload = {
      schema: SCHEMA, version: 2, sourcesAsOf: AS_OF_ISO, exportedOn: new Date().toISOString().slice(0, 10),
      profile: state.profile, showNon: state.showNon, showRoleOut: state.showRoleOut, items: state.items
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "stablecoin-readiness-" + state.profile.date + ".json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    SU.showToast("Assessment exported as JSON.", "success");
  }

  var IMPORT_MAX_BYTES = 1000000;

  // Apply a validated import. Persisted local data is only replaced after an
  // explicit confirmation, and a shared / sample view is only left once the
  // browser has actually stored the imported assessment.
  function applyImport(text) {
    var raw;
    try { raw = JSON.parse(text); } catch (e) {
      SU.showToast("That file is not valid JSON. Nothing was changed.", "error");
      return false;
    }
    var res = validateImport(raw);
    if (res.error) {
      SU.showToast("Import rejected: " + res.error + " Nothing was changed.", "error");
      return false;
    }
    var n = Object.keys(res.state.items).length;
    var hasWork = hasSavedAssessment() || (!ephemeral && Object.keys(state.items).length > 0);
    if (hasWork && !window.confirm("Replace the assessment saved in this browser with the imported file (" + n + " assessed control" + (n === 1 ? "" : "s") + ")? " +
        "This cannot be undone. Export JSON first if you want to keep the current one.")) return false;
    return commitImport(res.state);
  }

  // Write a confirmed import. In a shared / sample view the view (and URL) is
  // kept until the write succeeds; the import is held so "try again" retries it.
  function commitImport(next) {
    var n = Object.keys(next.items).length;
    readFailed = false; // the user has explicitly chosen to replace saved work
    if (!writeStorage(next, ephemeral ? "import" : "save")) {
      if (ephemeral) {
        pendingImport = next;
        SU.showToast("Import not applied: this browser could not save it (storage is blocked or full). The current view is unchanged.", "error");
        return false;
      }
      state = next;
      resetShareConsent();
      renderAll();
      SU.showToast("Imported " + n + " assessed controls, but this browser could not save them. Export JSON to keep a copy.", "error");
      return false;
    }
    pendingImport = null;
    state = next;
    resetShareConsent();
    leaveEphemeral();
    renderAll();
    SU.showToast("Imported and saved " + n + " assessed controls.", "success");
    return true;
  }

  function importJson(file) {
    if (file.size > IMPORT_MAX_BYTES) {
      SU.showToast("That file is too large to be a readiness checklist export. Nothing was changed.", "error");
      return;
    }
    var reader = new FileReader();
    reader.onload = function () { applyImport(reader.result); };
    reader.onerror = function () {
      SU.showToast("Could not read that file" + (reader.error && reader.error.name ? " (" + reader.error.name + ")" : "") + ". Nothing was changed.", "error");
    };
    reader.readAsText(file);
  }

  function leaveEphemeral() {
    if (!ephemeral) return;
    ephemeral = "";
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { /* file:// */ }
  }

  // Close a sample / shared view and return to what this browser has saved.
  // The shared / sample view and its URL are kept unless the saved assessment
  // was actually read.
  function exitToSaved() {
    var r = readStorage();
    if (!r.ok) {
      setStorageFailure("exit");
      SU.showToast("Could not read the assessment saved in this browser (storage is blocked). Still showing this view; nothing was changed.", "error");
      return false;
    }
    leaveEphemeral();
    state = r.state;
    readFailed = false;
    pendingImport = null;
    resetShareConsent();
    clearStorageFailure();
    renderAll();
    SU.showToast(r.exists ? "Showing the assessment saved in this browser." : "Nothing is saved in this browser yet: showing a blank assessment.", "info");
    return true;
  }

  function adoptShared() {
    if (hasSavedAssessment() && !window.confirm("Replace the assessment saved in this browser with the one from this link? This cannot be undone.")) return;
    // Stay in shared mode, with the link still in the address bar, until the write succeeds.
    if (!writeStorage(state, "adopt")) {
      SU.showToast("Not saved: this browser blocked storage or is full. The shared view is unchanged; use Export JSON to keep a copy.", "error");
      return;
    }
    readFailed = false;
    pendingImport = null;
    resetShareConsent();
    leaveEphemeral();
    renderAll();
    SU.showToast("Assessment saved to this browser.", "success");
  }

  // Retry after the saved assessment could not be read at start-up. Saved work
  // is only overwritten after it has been read and the user confirms.
  function retryRead() {
    var r = readStorage();
    if (!r.ok) {
      setStorageFailure("read");
      SU.showToast("Still cannot read the assessment saved in this browser. Nothing was saved.", "error");
      return false;
    }
    var keepScreen = !r.exists; // nothing saved: what is on screen can be saved safely
    if (r.exists && Object.keys(state.items).length) {
      if (!window.confirm("The assessment saved in this browser can be read again. Show it? Entries made on this page while it could not be read will be discarded (Export JSON first to keep them).")) {
        if (!window.confirm("Overwrite the saved assessment with what is on this page instead? This cannot be undone.")) {
          SU.showToast("Nothing was changed. Changes on this page are still not being saved.", "info");
          return false;
        }
        keepScreen = true;
      }
    }
    readFailed = false;
    if (!keepScreen) {
      state = r.state;
      resetShareConsent();
      clearStorageFailure();
      renderAll();
      SU.showToast("Showing the assessment saved in this browser.", "info");
      return true;
    }
    var ok = writeStorage(state);
    renderAll();
    SU.showToast(ok ? "Assessment saved to this browser." : "Still not saved: storage is blocked or full.", ok ? "success" : "error");
    return ok;
  }

  // "Try again" in the storage warning: retry whatever actually failed.
  function retryStorage() {
    if (failedOp === "read") return retryRead();
    if (failedOp === "exit") return exitToSaved();
    if (failedOp === "import" && pendingImport) return commitImport(pendingImport);
    if (failedOp === "adopt" && ephemeral === "link") { adoptShared(); return !ephemeral; }
    if (ephemeral) {
      SU.showToast("This " + (ephemeral === "sample" ? "sample" : "shared") + " view is not saved. Close it to return to your saved assessment.", "info");
      return false;
    }
    var ok = save();
    SU.showToast(ok ? "Assessment saved to this browser." : "Still not saved: storage is blocked or full.", ok ? "success" : "error");
    return ok;
  }

  function reset() {
    if (ephemeral) {
      // Sample / shared view: clear what is on screen only. Saved data is never touched.
      if (!window.confirm("Clear this " + (ephemeral === "sample" ? "sample" : "shared") + " view? The assessment saved in this browser is not affected.")) return;
      state = blankState();
      resetShareConsent();
      renderAll();
      SU.showToast("View cleared. Nothing saved in this browser was changed.", "info");
      return;
    }
    var saved = hasSavedAssessment() || Object.keys(state.items).length > 0;
    if (!window.confirm(saved
      ? "Permanently delete the assessment saved in this browser (every status, owner, rationale and note) and return to the default profile? Export JSON first if you want to keep it."
      : "Return to the default profile?")) return;
    state = blankState();
    resetShareConsent();
    var ok = save();
    renderAll();
    SU.showToast(ok ? "Assessment reset." : "Reset on screen, but this browser could not save the change.", ok ? "info" : "error");
  }

  var warningOp = null; // failure kind the warning text was last written for

  function renderStorageWarning() {
    var el = document.getElementById("storage-warning");
    if (!el) return;
    var show = storageFailed;
    el.hidden = !show;
    // Rewrite only when the kind of failure changes, so the alert is not
    // re-announced (or focus lost) on every keystroke while saving fails.
    if (!show || (warningOp === failedOp && el.innerHTML)) return;
    warningOp = failedOp;
    var exp = '<button type="button" class="text-button" data-action="export-json">Export JSON</button>';
    var lead, retry;
    if (failedOp === "read") {
      lead = "<strong>Not saved.</strong> This browser is blocking storage, so the assessment saved here could not be read. Nothing on this page will be saved until it can be read, so your saved work is never overwritten. ";
      retry = "try reading it again";
    } else if (failedOp === "exit") {
      lead = "<strong>Still in this view.</strong> The assessment saved in this browser could not be read (storage is blocked), so this view was kept and nothing was changed. ";
      retry = "try opening it again";
    } else if (failedOp === "import") {
      lead = "<strong>Import not applied.</strong> This browser is blocking storage or is out of space, so the imported file could not be saved. ";
      retry = "try saving the import again";
    } else {
      lead = "<strong>Not saved.</strong> This browser is blocking storage or is out of space, so your changes on this page will be lost when you close or reload it. ";
      retry = "try saving again";
    }
    el.innerHTML = lead + exp + ' to keep a copy, or <button type="button" class="text-button" data-action="retry-save">' + retry + "</button>.";
  }

  function bind() {
    $("btn-print").addEventListener("click", function () { preparePrint(true); });
    $("btn-csv").addEventListener("click", exportCsv);
    $("btn-share").addEventListener("click", function (e) { copyLink(e.currentTarget); });
    $("btn-sample").addEventListener("click", loadSample);
    $("btn-export").addEventListener("click", exportJson);
    $("btn-import").addEventListener("click", function () { $("file-import").click(); });
    $("file-import").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) importJson(e.target.files[0]);
      e.target.value = "";
    });
    $("btn-reset").addEventListener("click", reset);
    $("storage-warning").addEventListener("click", function (e) {
      if (e.target.closest('[data-action="export-json"]')) exportJson();
      else if (e.target.closest('[data-action="retry-save"]')) retryStorage();
    });
    $("f-share-out").addEventListener("change", function (e) {
      // Consent covers exactly the out-of-scope entries present when it was given.
      shareOutSig = e.target.checked ? outOfScopeSig() : "";
    });
    window.addEventListener("beforeprint", function () { renderExecSummary(); preparePrint(false); });

    document.querySelector(".profile-card").addEventListener("click", function (e) {
      if (e.target.closest('[data-action="adopt"]')) { adoptShared(); return; }
      if (e.target.closest('[data-action="exit"]')) { exitToSaved(); return; }
      var b = e.target.closest(".filter-pill");
      if (!b) return;
      var kind = b.getAttribute("data-kind"), id = b.getAttribute("data-id");
      var p = state.profile;
      if (kind === "org") p.org = id;
      else if (kind === "cp") p.cp = id;
      else if (kind === "use") p.use = id;
      else if (kind === "juris") {
        var i = p.juris.indexOf(id);
        if (i === -1) p.juris.push(id);
        else if (p.juris.length > 1) p.juris.splice(i, 1);
        else { SU.showToast("Keep at least one jurisdiction selected.", "warn"); return; }
        p.juris.sort(function (a, c) { return indexIn(JURIS, a) - indexIn(JURIS, c); });
      }
      save();
      renderAll();
      var again = document.querySelector('.filter-pill[data-kind="' + kind + '"][data-id="' + id + '"]');
      if (again) again.focus();
    });

    $("f-date").addEventListener("change", function (e) {
      if (isValidDate(e.target.value)) { state.profile.date = e.target.value; save(); preparePrint(false); }
    });
    $("f-shownon").addEventListener("change", function (e) {
      state.showNon = e.target.checked; save(); renderDomains();
    });
    $("f-showrole").addEventListener("change", function (e) {
      state.showRoleOut = e.target.checked; save(); renderDomains();
    });

    $("domain-list").addEventListener("click", function (e) {
      var b = e.target.closest(".seg");
      if (!b || b.disabled) return;
      var id = b.getAttribute("data-ctl"), s = b.getAttribute("data-status");
      var next = item(id).status === s ? "" : s;
      setItem(id, { status: next, updated: new Date().toISOString() });
      replaceCard(id, next === "na" && CONTROL_BY_ID[id].level === "M" && !item(id).rationale.trim()
        ? ".rationale-input" : '.seg[data-status="' + s + '"]');
      refreshCounts();
    });

    $("domain-list").addEventListener("input", function (e) {
      var t = e.target;
      var id = t.getAttribute("data-ctl");
      if (!id) return;
      if (t.classList.contains("note-input")) {
        setItem(id, { note: t.value });
        var wrap = t.closest(".note-wrap");
        wrap.classList.toggle("has-note", t.value.trim().length > 0);
        wrap.querySelector(".note-print span").textContent = t.value;
        refreshSoon();
      } else if (t.matches("input.fld")) {
        var patch = {};
        patch[t.getAttribute("data-field")] = t.value;
        setItem(id, patch);
        if (t.getAttribute("data-field") === "rationale") updateRationaleState(id);
        updateFieldsPrint(id);
        refreshSoon();
      }
    });

    $("domain-list").addEventListener("change", function (e) {
      var t = e.target;
      if (!t.matches("select.fld")) return;
      var patch = {};
      patch[t.getAttribute("data-field")] = t.value;
      setItem(t.getAttribute("data-ctl"), patch);
      updateFieldsPrint(t.getAttribute("data-ctl"));
      refreshSoon();
    });

    $("domain-list").addEventListener("focusout", function (e) {
      var t = e.target;
      if (!t.classList || !t.classList.contains("rationale-input")) return;
      var id = t.getAttribute("data-ctl");
      if (needsRationale(CONTROL_BY_ID[id], item(id))) {
        SU.showToast(id + ": Mandatory N/A needs a written rationale. It stays an open blocker until you add one.", "warn");
      }
    });
  }

  function indexIn(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return i;
    return 99;
  }

  /* 16. Boot
     ======================================================================= */

  var fromUrl = stateFromUrl();
  if (fromUrl && fromUrl.kind === "sample") {
    ephemeral = "sample";
    state = sanitise(JSON.parse(JSON.stringify(SAMPLE)));
  } else if (fromUrl && fromUrl.kind === "link") {
    ephemeral = "link";
    state = fromUrl.state;
  } else {
    load();
  }
  $("control-total").textContent = String(CONTROLS.length);
  renderDomainNav();
  renderSources();
  renderFreshness();
  renderAll();
  bind();

  // Test seam for tests/regression.test.mjs. Inert in the browser: the hook is
  // only defined by the Node test harness before this script runs.
  if (typeof window.__readinessChecklistTestHook === "function") {
    window.__readinessChecklistTestHook({
      getState: function () { return state; },
      getEphemeral: function () { return ephemeral; },
      isStorageFailed: function () { return storageFailed; },
      CONTROLS: CONTROLS,
      STORAGE_KEY: STORAGE_KEY,
      SCHEMA: SCHEMA,
      appliesTo: appliesTo,
      classify: classify,
      blockerReason: blockerReason,
      countFor: countFor,
      csvRows: csvRows,
      controlCard: controlCard,
      item: item,
      setItem: setItem,
      sanitise: sanitise,
      validateImport: validateImport,
      applyImport: applyImport,
      importJson: importJson,
      reset: reset,
      adoptShared: adoptShared,
      exitToSaved: exitToSaved,
      retryStorage: retryStorage,
      isReadFailed: function () { return readFailed; },
      loadSample: loadSample,
      save: save,
      shareState: shareState,
      outOfScopeEntries: outOfScopeEntries,
      includeOutOfScope: includeOutOfScope,
      copyLink: copyLink,
      renderAll: renderAll
    });
  }
})();
