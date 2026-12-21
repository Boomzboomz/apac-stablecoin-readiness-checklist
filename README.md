# Institutional Stablecoin Readiness Checklist

A standalone, zero-dependency web app that helps APAC corporate treasurers, bank and FI product leads, and PSP or fintech teams check whether they are ready to use stablecoins. It covers Singapore, Hong Kong, Japan, the UAE and US cross-border activity.

Part of the External Engine suite. Public regulatory data only, as of **21 Dec 2026**.

## Features

- **Profile selector (hard filters first).** Choose organisation type, one or more jurisdictions and a target use case. The page shows how many of the 28 controls apply to you (for example "23 of 28 controls apply to your profile") and, on each control, which tags it carries and why it is or is not in scope.
- **28 auditable controls in 6 domains.**
  1. Regulatory Licensing & Jurisdiction Scope (REG-01 to REG-05)
  2. Reserve Quality, Issuer Due Diligence & Custody (RES-01 to RES-05)
  3. Payment Rails, On/Off-Ramps & FX Liquidity (RAIL-01 to RAIL-04)
  4. Compliance, AML/CFT, Sanctions & FATF Travel Rule (AML-01 to AML-05)
  5. Accounting, Tax, Treasury Controls & Audit Trail (ACC-01 to ACC-04)
  6. Technology, Key Management, Ops Resilience & Incident Response (TECH-01 to TECH-05)

  Each control has a status (In place, In progress, Gap, N/A), a plain-language "Why it matters", a public citation with its date, and an optional note.
- **Live readiness summary.** KPI cards for applicable controls, in place, in progress and open gaps, plus a domain table with counts, an inline SVG progress bar and a status badge for each domain.
- **Gap Action Plan.** Every in-scope Gap appears first, tagged "Blocker", followed by every In progress item, tagged "Active work". Each entry shows its why, citation and your note.
- **Sample assessment.** One click loads a worked example: an APAC corporate treasury doing cross-border B2B settlement across MAS, HKMA and US. The statuses are illustrative and do not describe any real organisation.
- **Save and share.** Your assessment stays in the browser's local storage. You can export it as JSON, import it again or reset it.
- **A4 PDF brief.** The print stylesheet produces a dense, editorial A4 brief, about 7 pages for the sample.

## Methodology

- **Hard filters, not scores.** A control is in scope only if your organisation type is listed, at least one of your jurisdictions is listed, and your use case is listed. "All" means the control is not limited on that tag.
- **Transparent counts.** Every number is a count of individual controls. There are no weights, scores or rankings.
- **Deterministic domain status.**
  - **Blocked by gaps:** at least one in-scope control is a Gap.
  - **Ready:** every in-scope control not marked N/A is In place.
  - **In progress:** work has started but is not complete.
  - **Not started:** no in-scope control has been assessed.
  - **Not in scope:** no control in the domain applies to your profile.
- **N/A is your judgement.** Marking an in-scope control N/A takes it out of the "Ready" test but it is still counted and shown. Add a note to record why.

## Run locally

No build step and no network calls. Fonts load from `./fonts/`.

```bash
# from this folder
python3 -m http.server 8000
# then open http://localhost:8000/
```

You can also open `index.html` directly in a browser.

Add `?sample=1` to the URL (`http://localhost:8000/?sample=1`) to open the sample assessment. In this mode nothing is written to local storage, so any assessment already saved in your browser is left as it was.

## Export the A4 PDF

Click **Export A4 PDF / Print** and choose "Save as PDF". Turn on "Background graphics" if your browser offers it, so the progress bars keep their colours. The page sets A4 portrait with 15/14/16/14 mm margins. The PDF hides buttons and inputs, shows one status pill per control, prints only the notes you have filled in, and opens with a header showing your profile and assessment date.

To produce the sample PDF without a browser window:

```bash
google-chrome --headless=new --no-pdf-header-footer \
  --print-to-pdf=readiness-sample.pdf "http://localhost:8000/?sample=1"
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `styles.css` | App styles and the A4 print stylesheet |
| `app.js` | Control data, sources, filtering, counts and rendering |
| `tokens.css` | Shared External Engine design tokens (warm paper, teal, amber, rust, slate) |
| `fonts/` | Inter and Source Serif 4, served locally |

## Sources (retrieved 21 Dec 2026)

**Singapore**
- MAS, Consultation Paper P015-2026 on PS Act amendments for the MAS-SCS framework, 1 Sep 2026. Non-MAS-regulated stablecoins remain DPTs. https://www.mas.gov.sg/news/media-releases/2026/mas-consults-on-legislative-amendments-to-implement-stablecoin-regulatory-framework
- MAS, Guidelines to Notice PSN02 (AML/CFT and FATF Travel Rule for DPT services), 2 Apr 2024. https://www.mas.gov.sg/-/media/mas-media-library/regulation/guidelines/amld/guidelines-to-notice-psn02-on-aml-and-cft---dpt/guidelines-to-psn02-dated-2-april-2024.pdf
- MAS, Technology Risk Management Guidelines. https://www.mas.gov.sg/regulation/guidelines/technology-risk-management-guidelines
- MAS, Notice FSM-N30 on Technology Risk Management. https://www.mas.gov.sg/regulation/notices/fsm-n30-trm

**Hong Kong**
- Stablecoin Rulebook: Stablecoins Ordinance in force 1 Aug 2025; first licences granted 10 Apr 2026 to Anchorpoint Financial Limited (HKDAP institutional beta 12 Aug 2026) and HSBC (RedCoin 23 Oct 2026). https://stablecoinrulebook.com/hong-kong-stablecoins-ordinance-first-licences/
- HKMA, AML/CFT Guideline for Licensed Stablecoin Issuers, 28 Jul 2025. https://www.hkma.gov.hk/eng/key-functions/banking/anti-money-laundering-and-counter-financing-of-terrorism/aml-cft-related-information-for-licensed-stablecoin-issuers/

**Japan**
- Pro-Innovation, Japan stablecoin issuer routes 2026: banks, trust companies and fund transfer service providers; JPYC registered 18 Aug 2025 and launched 27 Oct 2025; first trust-type yen stablecoin Jun 2026. https://www.pro-innovation.net/blogs/posts/japan-stablecoin-issuer-routes-2026
- The Block, ruling parties propose easing tax reporting for trust-type stablecoins, 18 Dec 2026. https://www.theblock.co/news/regulation/2026-12-18-japan-tax-reporting-trust-type-stablecoins-456092

**United Arab Emirates**
- AML Zone, UAE stablecoin licensing: CBUAE Payment Token Services Regulation for AED-pegged tokens; Dubai VARA for non-AED FRVA; ADGM FSRA for non-AED FRTs. https://amlzone.com/blog/stablecoin-licence-uae

**United States**
- RegWatch, GENIUS Act (Public Law 119-27) implementation tracker: enacted 18 Jul 2025, effective 18 Jan 2027; federal or qualified state licence, 1:1 HQLA reserves, par redemption, yield restrictions, monthly attestations. https://www.regwatch.io/blog/genius-act-implementation-tracker
- FDIC, Board memo on GENIUS Act permitted payment stablecoin issuers. https://www.fdic.gov/board/board-memo-genius-ppsi.pdf

**Cross-border rails**
- BIS Working Paper 1385, Competing rails for crossborder payments: banks, fintechs and stablecoins. https://www.bis.org/publications/working-paper-1385-competing-rails-crossborder-payments-banks-fintechs-and-stablecoins
- DollarsAndSense, overseas PayNow transfers (SGD 1,000 a day retail cap). https://dollarsandsense.sg/duitnow-promptpay-upi-guide-overseas-paynow-transfers/

**Accounting**
- Deloitte DART, FASB stablecoin technical agenda project (Oct 2025) and the three-part cash-equivalent test. https://dart.deloitte.com/USDART/home/publications/deloitte/heads-up/2025/digital-asset-project-fasb-technical-agenda-stablecoins
- KPMG, Digital assets under IFRS Accounting Standards. https://kpmg.com/us/en/articles/2024/digital-assets-under-ifrs-accounting-standards.html

## Disclaimer

Public information only. This is not legal, regulatory, accounting, tax or investment advice. The MAS stablecoin framework was still at consultation stage on 21 Dec 2026, so check final legislation before relying on it.
