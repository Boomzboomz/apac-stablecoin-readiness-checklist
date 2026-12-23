# Institutional Stablecoin Readiness Checklist

A standalone web app with no dependencies. It helps APAC corporate treasurers, bank and FI product leads, PSP or fintech teams, and compliance or legal reviewers check whether they are ready to use, distribute or issue stablecoins. It covers Singapore, Hong Kong, Japan, the UAE and US cross-border activity.

Part of the External Engine suite. Public regulatory data only. Sources were verified on **21 Dec 2026**.

## Features

### Hard filters first (four pass/fail tags)

Every control carries four tags. It is in scope only when it passes all four:

| Filter | Options |
| --- | --- |
| Organisation / Role | Corporate Treasury · Bank / FI Product Lead · PSP / Fintech · Compliance / Legal |
| Counterparty Role | End-User / Treasury · Distributor / PSP · Issuer / Custodian |
| Jurisdictions (one or more) | MAS Singapore · HKMA Hong Kong · Japan FSA · UAE CBUAE / VARA / ADGM (DIFC not covered) · US Cross-Border |
| Use case | Cross-Border B2B Settlement · Treasury Cash & Tokenised MMF Yield · Client Stablecoin Offering |

- **Counterparty role.** Each control lists the roles it applies to (`cp`: `end-user`, `distributor`, `issuer`). Issuer-only licensing, reserve and attestation controls drop out for End-User / Treasury and Distributor / PSP. The profile card says how many were filtered out, for example "11 controls filtered out … (10 issuer-only licensing, reserve and attestation controls)" for the sample profile. The toggle **Inspect controls filtered out by counterparty role** shows them greyed out and uncounted.
- **Compliance / Legal** reviews across functions, so it is never filtered out on organisation type alone.
- Every control card explains in plain language why it is or is not in scope.

### 41 controls in 6 domains (25 Mandatory, 16 Recommended)

1. Regulatory Licensing & Jurisdiction Scope (REG-01 to REG-12)
2. Reserve Quality, Issuer Due Diligence & Custody (RES-01 to RES-11)
3. Payment Rails, On/Off-Ramps & FX Liquidity (RAIL-01 to RAIL-04)
4. Compliance, AML/CFT, Sanctions & FATF Travel Rule (AML-01 to AML-05)
5. Accounting, Tax, Treasury Controls & Audit Trail (ACC-01 to ACC-04)
6. Technology, Key Management, Ops Resilience & Incident Response (TECH-01 to TECH-05)

REG-06 to REG-10 and RES-06 to RES-11 are issuer-side controls, all drawn from facts in the verified source register: the HKMA licence, the GENIUS Act licence, reserves, attestations and par redemption, Japan's issuer routes, the UAE regulator split, and the MAS-SCS proposal. REG-11 applies to issuers and distributors.

### Scope notes (changed 21 Dec 2026 after independent review)

- **FATF Travel Rule (AML-01)** now applies to MAS, HKMA, Japan FSA and UAE profiles, not Singapore only. It is phrased neutrally: check local FATF Travel Rule obligations for virtual-asset / stablecoin transfers under the applicable regime; regime-specific thresholds and implementation rules are not stated in the cited sources and must be confirmed with local counsel.
- **Sanctions screening (AML-03)** now also applies to the Treasury Cash & Tokenised MMF Yield use case, so treasurers holding or receiving tokens get mandatory wallet and counterparty screening.
- **UAE.** REG-01, REG-05 and REG-09 now include the CBUAE's registration of foreign-currency payment token issuers for UAE payments, alongside VARA and ADGM (research-sources.md, UAE section). New Recommended control **REG-12** asks holders and distributors to check that registration before paying onshore in a foreign-currency token. Whether the duty falls on payers is not stated in cited sources.
- **DIFC.** The jurisdiction label and REG-01 / REG-09 / REG-12 say: "DIFC / DFSA not covered in cited sources; confirm separately with DFSA counsel."
- **US GENIUS Act.** REG-04 no longer says US payment stablecoins "must come from" a licensed issuer from 18 Jan 2027. It now asks you to check counterparties and tokens against the Permitted Payment Stablecoin Issuer (PPSI) perimeter (issuer licence effective 18 Jan 2027, as reported by secondary sources) and states that timing for intermediaries and distributors is not stated in cited sources. New Recommended control **REG-11** covers GENIUS Act foreign-issuer comparability for APAC issuers and distributors serving US counterparties, marked unverified until sourced.
- **MAS side of reserves and redemption.** RES-06 and RES-08 are now US-only and Mandatory. Their Singapore equivalents are the new Recommended controls **RES-10** (reserve segregation) and **RES-11** (par redemption), because MAS-SCS is still at Consultation Paper P015-2026 stage. Saved RES-06 / RES-08 statuses for a Singapore-only profile now show as out of scope; re-mark RES-10 / RES-11.

### Mandatory vs Recommended

- Each control has a **Mandatory** badge (filled rust) or a **Recommended** badge (outlined slate). A one-line basis explains the level. Basis types are "Cited rule", "Go-live gate", "Proposal only", "Good practice" and "Policy choice".
- **Open Mandatory Blockers.** An in-scope Mandatory control is a blocker while it is **unassessed**, marked **Gap**, or marked **N/A without a written rationale**. The banner at the top of the summary shows the count, the breakdown and a link to each blocker.
- **KPI cards (plain counts):** Mandatory blockers open · Mandatory met (In place) · Recommended gaps · Assessed progress.
- **Mandatory N/A needs a rationale.** Marking a Mandatory control N/A opens an inline rationale field and moves focus to it. While the field is blank, the card is flagged "Mandatory N/A — rationale required", a warning toast appears when you leave the field, and the control counts as a blocker.
- Domain status is checked in this order: Not in scope → Not started → Mandatory blockers open → Recommended gaps → Ready / All marked N/A → In progress.

### Owners and target quarters

Each control card has the following fields:

- **Owner** (free text, name or team)
- **Accountable function** (Treasury, Legal / Compliance, Risk, Tech / Ops, Finance)
- **Target quarter** (Q1 2027 to Q4 2027, TBD)
- **Status last changed**: an ISO timestamp recorded automatically on every status change and shown in local time. Sample items show "Not recorded" because no timestamps were recorded for them.

Everything is saved to `localStorage` under the existing key `ee-readiness-checklist-v1`. Older saves load unchanged, and the new fields start empty.

### Action Plan

There are three groups, each in a fixed order with no weights:

1. **Open Mandatory Blockers**: gaps, then N/A without a rationale, then unassessed items.
2. **Recommended gaps**
3. **Active work**: Recommended or Mandatory items that are in progress.

Every entry shows its owner, function, target quarter and last status change.

### Committee handoff

- **A4 executive summary (print / PDF).** `SuiteUtils.preparePrintHeader()` fills the brief header with the scope (jurisdictions, organisation / role, counterparty role, use case, assessment date), today's date and the sources' verification date. Page 1 is a board-ready summary with:
  - a counts table
  - the open Mandatory Blockers, with owner, function and target quarter
  - the rationales for Mandatory items marked N/A

  The detail starts on page 2. The header also refreshes on `beforeprint`, so Ctrl/Cmd+P works as well as the button.
- **Export CSV Action Plan** (`SuiteUtils.downloadCsv()`) exports every in-scope control. Columns: Control ID, Pillar, Control, Requirement Level, Counterparty Scope, Status, Blocker Flag, Owner, Accountable Function, Target Quarter, Rationale/Notes, Last Updated, Source. Cells that could run as spreadsheet formulas are neutralised.
- **Copy share link** (`SuiteUtils.copyShareLink()`) puts the filters in readable query parameters (`org`, `cp`, `juris`, `use`, `date`) and the assessment in one compact `state` parameter. On page load, `SuiteUtils.decodeUrlState()` restores it. If the assessment is too large for a link, notes are left out first, then timestamps, then the whole assessment, and a toast says what was dropped. A shared link (or `?sample=1`) opens in view mode and never overwrites what this browser has saved: edits and **Reset** only change the view. **Save this assessment to this browser** adopts it after confirming, and only leaves view mode once the browser has actually stored it. **Close it and open my saved assessment** returns to local data.
- **Share links carry what you typed, for in-scope controls only.** Owner names, notes and N/A rationales go into the link, but only for controls in scope for the current profile. Entries on out-of-scope controls (for example issuer controls after switching to End-User) are left out unless you tick the opt-in checkbox, which states how many controls it would add. The opt-in is cleared whenever the assessment is replaced (closing a shared or sample view, saving a link, import, Reset, sample) or the set of out-of-scope entries changes, so it never carries over to other data. A note under the toolbar and in the storage note says so, and a reminder toast appears after copying a link that carries assessment data. Links can end up in chat previews, proxy logs and browser history.
- **Content-Security-Policy.** `index.html` sets `default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; img-src 'self' data:` (`img-src data:` keeps the inline SVG favicon working). The page makes no network calls.
- **Export JSON** revokes its download object URL after 1000 ms, matching the shared helper.
- **Freshness.** Each source has a verification date. `SuiteUtils.formatVerifiedPill()` and `formatFreshnessBadge()` compare it with today's date when the page opens and show "Verify freshness" once it is more than 30 days old. GENIUS Act controls show a live countdown to 18 Jan 2027 using `SuiteUtils.formatCountdown()`. None of this is hardcoded.

### Other

- **Sample assessment.** An illustrative APAC corporate treasury as End-User / Treasury, doing cross-border B2B across MAS, HKMA and US, with owners and target quarters. It includes one Mandatory N/A without a rationale to demonstrate the blocker rule. It does not describe any real organisation.
- **JSON export and import** (schema version 2, which includes the new fields) and **Reset**. Import only accepts this app's exports: the `schema` name, a supported `version` (exactly 2, or legacy 1), valid profile values and correctly typed items with known control IDs and statuses. A version 1 file may only use the fields, organisations and 28 controls that existed in version 1. Over-length notes (2,000 characters), owners (120) and rationales (500), and impossible timestamps such as 30 February, are rejected rather than truncated or rolled over. Anything else is rejected with a reason and nothing changes. Replacing a saved assessment, by import or Reset, asks for confirmation first.
- **Storage failures are visible.** If the browser blocks local storage or is full, a persistent warning appears with **Export JSON** and a retry button that retries what actually failed (reading saved work, closing a shared view, an import, saving a link, or an ordinary save); the page never reports a save that did not happen. If the saved assessment cannot be read, nothing is written until it has been read or you confirm overwriting it, and a shared or sample view (and its URL) stays open until the saved assessment has actually been read.
- **One status classification.** Control cards, summary counts, the action plan, the print summary and the CSV blocker column all use the same function, so they always agree. Only known status strings count; anything else is treated as unassessed.
- Toast messages use `SuiteUtils.showToast()`.

## Source rules

- Regulatory facts in control text come only from the suite's verified register (`research-sources.md`).
- Six sources carried over from v1 are **not** in that register: MAS PSN02, MAS TRM Guidelines, MAS Notice FSM-N30, the HKMA AML/CFT page, Deloitte on FASB, and KPMG on IFRS. Each is labelled "Outside verified register". Controls link to them for further reading but no longer state their detailed content as fact.
- Where the cited sources are silent on a regulatory point (Travel Rule thresholds by regime, GENIUS Act intermediary timing, foreign-issuer comparability, the DIFC regime, payer-side CBUAE duties), the control says "Not stated in cited sources" or "not covered in cited sources".
- Where the register gives no publication date or licence number, the page shows "Not publicly disclosed …". This applies to the HKMA licence numbers for Anchorpoint Financial Limited and HSBC, and to the publication dates of the MAS TRM Guidelines, MAS Notice FSM-N30, the FDIC memo and the PayNow guide.

## Run locally

No build step and no network calls. Fonts load from `./fonts/`, and `tokens.css` has no external imports.

```bash
# from this folder
python3 -m http.server 8000
# then open http://localhost:8000/
```

You can also open `index.html` directly in a browser.

Add `?sample=1` to the URL to open the sample assessment without writing to local storage.

## Tests

```bash
node --test
```

`tests/regression.test.mjs` uses only Node's built-in `node:test`, `node:assert` and `node:vm` (Node 18+). It loads `suite-utils.js` and `app.js` unmodified into a fake browser context and covers Reset in shared and sample views, strict JSON import, storage failures, consistent status classification, and share-link scope, plus the second-round fixes: version-specific import validation, safe storage recovery, the Action Plan empty state and share opt-in reset.

## Export the A4 PDF

Click **Export A4 PDF / Print** and choose "Save as PDF". Turn on "Background graphics" so the badges and bars keep their colours. The page size is A4 portrait with 14/14/16/14 mm margins, set once in `tokens.css`. The old 15 mm top margin in `styles.css` was removed to resolve the conflict. Buttons and inputs are hidden in the PDF. Each control prints its status pill, owner line and any notes. The sample prints as about 9 pages: one summary page and eight pages of detail.

```bash
google-chrome --headless=new --no-pdf-header-footer \
  --print-to-pdf=readiness-sample.pdf "http://localhost:8000/?sample=1"
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure. Loads `suite-utils.js` before `app.js` |
| `app.js` | Control data, sources, hard filters, counts, blockers, CSV, share link, rendering |
| `tests/regression.test.mjs` | Dependency-free regression tests (`node --test`) |
| `suite-utils.js` | Unmodified copy of `shared/suite-utils.js` (CSV, URL state, toast, freshness, print header) |
| `tokens.css` | Copy of `shared/tokens.css` (tokens, utility classes, badges, toast, A4 print rules), with the remote font import replaced by local `./fonts/` `@font-face` rules |
| `styles.css` | App styles and app-specific print rules |
| `fonts/` | Inter and Source Serif 4, served locally |

## Sources (verified 21 Dec 2026)

**In the verified register (`research-sources.md`)**
- MAS, Consultation Paper P015-2026, 1 Sep 2026. https://www.mas.gov.sg/news/media-releases/2026/mas-consults-on-legislative-amendments-to-implement-stablecoin-regulatory-framework
- Stablecoin Rulebook, Hong Kong Stablecoins Ordinance: first licences (updated 15 Dec 2026). https://stablecoinrulebook.com/hong-kong-stablecoins-ordinance-first-licences/
- Pro-Innovation, Japan stablecoin issuer routes 2026 (23 Sep 2026). https://www.pro-innovation.net/blogs/posts/japan-stablecoin-issuer-routes-2026
- The Block, Japan trust-type stablecoin tax reporting (18 Dec 2026). https://www.theblock.co/news/regulation/2026-12-18-japan-tax-reporting-trust-type-stablecoins-456092
- AML Zone, UAE stablecoin licensing (updated 26 Nov 2026). https://amlzone.com/blog/stablecoin-licence-uae
- RegWatch, GENIUS Act implementation tracker (2 Oct 2026). https://www.regwatch.io/blog/genius-act-implementation-tracker
- FDIC, Board memo on GENIUS Act PPSI. https://www.fdic.gov/board/board-memo-genius-ppsi.pdf
- BIS Working Paper 1385 (19 Oct 2026). https://www.bis.org/publications/working-paper-1385-competing-rails-crossborder-payments-banks-fintechs-and-stablecoins
- DollarsAndSense, overseas PayNow transfers. https://dollarsandsense.sg/duitnow-promptpay-upi-guide-overseas-paynow-transfers/

**Outside the verified register (further reading only)**
- MAS, Guidelines to Notice PSN02. https://www.mas.gov.sg/-/media/mas-media-library/regulation/guidelines/amld/guidelines-to-notice-psn02-on-aml-and-cft---dpt/guidelines-to-psn02-dated-2-april-2024.pdf
- MAS, Technology Risk Management Guidelines. https://www.mas.gov.sg/regulation/guidelines/technology-risk-management-guidelines
- MAS, Notice FSM-N30. https://www.mas.gov.sg/regulation/notices/fsm-n30-trm
- HKMA, AML/CFT information for licensed stablecoin issuers. https://www.hkma.gov.hk/eng/key-functions/banking/anti-money-laundering-and-counter-financing-of-terrorism/aml-cft-related-information-for-licensed-stablecoin-issuers/
- Deloitte DART, FASB stablecoin project. https://dart.deloitte.com/USDART/home/publications/deloitte/heads-up/2025/digital-asset-project-fasb-technical-agenda-stablecoins
- KPMG, Digital assets under IFRS. https://kpmg.com/us/en/articles/2024/digital-assets-under-ifrs-accounting-standards.html

## Disclaimer

Public information only. This is not legal, regulatory, accounting, tax or investment advice. The MAS stablecoin framework was still at consultation stage when the sources were verified, so check final legislation before relying on it.
