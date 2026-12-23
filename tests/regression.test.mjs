// Regression tests for the five Must-Fix review findings.
// Zero dependencies: node:test + node:assert + node:vm. Run with `node --test`.
//
// app.js and suite-utils.js are loaded unmodified into a vm context with a
// minimal fake DOM, localStorage, history, location, FileReader and clipboard.
// app.js hands its internals to window.__readinessChecklistTestHook.

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SUITE_SRC = readFileSync(join(ROOT, "suite-utils.js"), "utf8");
const APP_SRC = readFileSync(join(ROOT, "app.js"), "utf8");

/* ---------- fake DOM ---------- */

function makeEl(tag) {
  const store = { tagName: tag, innerHTML: "", textContent: "", hidden: false, checked: false, value: "", className: "", style: {} };
  const classes = new Set();
  const listeners = {};
  return new Proxy(store, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === "symbol" || k === "then") return undefined;
      if (k === "classList") {
        return {
          add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c),
          toggle: (c, on) => { const v = on === undefined ? !classes.has(c) : !!on; if (v) classes.add(c); else classes.delete(c); return v; }
        };
      }
      if (k === "addEventListener") return (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
      if (k === "listeners") return listeners;
      if (k === "querySelectorAll") return () => [];
      if (k === "firstChild" || k === "parentNode") return makeEl("div");
      return () => makeEl("div"); // any other DOM method
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}

function makeDocument() {
  const byId = new Map();
  return {
    byId,
    title: "test",
    body: makeEl("body"),
    getElementById(id) { if (!byId.has(id)) byId.set(id, makeEl("div")); return byId.get(id); },
    createElement: (tag) => makeEl(tag),
    querySelector: () => makeEl("div"),
    querySelectorAll: () => [],
    execCommand: () => false,
    activeElement: null
  };
}

/* ---------- fake storage ---------- */

function domError(name) { const e = new Error(name); e.name = name; return e; }

function makeStorage(initial) {
  const data = new Map(Object.entries(initial || {}));
  const s = {
    mode: "ok", // "ok" | "quota" (setItem throws) | "security" (every call throws)
    writes: 0,
    data,
    getItem(k) { if (s.mode === "security") throw domError("SecurityError"); return data.has(k) ? data.get(k) : null; },
    setItem(k, v) {
      if (s.mode === "security") throw domError("SecurityError");
      if (s.mode === "quota") throw domError("QuotaExceededError");
      s.writes++; data.set(k, String(v));
    },
    removeItem(k) { if (s.mode === "security") throw domError("SecurityError"); data.delete(k); }
  };
  return s;
}

/* ---------- boot ---------- */

function boot(opts = {}) {
  const storage = opts.storage || makeStorage();
  const document = makeDocument();
  const toasts = [];
  const confirms = [];
  const replaced = [];
  const clipboard = [];
  let api = null;
  const ctx = {
    document,
    localStorage: storage,
    location: { search: opts.search || "", hash: "", pathname: "/index.html", origin: "https://example.test", href: "https://example.test/index.html" + (opts.search || "") },
    history: { state: null, replaceState: (_s, _t, url) => { replaced.push(url); } },
    navigator: { clipboard: { writeText: (u) => { clipboard.push(u); return Promise.resolve(); } } },
    isSecureContext: true,
    confirm: (msg) => { confirms.push(msg); return typeof opts.confirm === "function" ? opts.confirm(msg) : opts.confirm !== false; },
    FileReader: class {
      readAsText(file) {
        if (file.fail) { this.error = { name: "NotReadableError" }; this.onerror && this.onerror(); }
        else { this.result = file.text; this.onload && this.onload(); }
      }
    },
    Blob: class { constructor(parts) { this.parts = parts; } },
    URL: { createObjectURL: () => "blob:x", revokeObjectURL: () => {} },
    URLSearchParams, TextEncoder, TextDecoder, btoa, atob,
    setTimeout: (fn) => { fn(); return 0; }, clearTimeout: () => {},
    print: () => {},
    addEventListener: () => {},
    console
  };
  ctx.window = ctx;
  ctx.__readinessChecklistTestHook = (a) => { api = a; };
  vm.createContext(ctx);
  vm.runInContext(SUITE_SRC, ctx, { filename: "suite-utils.js" });
  ctx.SuiteUtils.showToast = (msg, kind) => { toasts.push({ msg: String(msg), kind }); };
  vm.runInContext(APP_SRC, ctx, { filename: "app.js" });
  assert.ok(api, "test hook was called");
  return { api, ctx, storage, document, toasts, confirms, replaced, clipboard };
}

const plain = (v) => JSON.parse(JSON.stringify(v)); // strip vm-realm prototypes for deepEqual

// Build a saved assessment and the share-link query for a sample-like state.
function savedAssessment() {
  const t = boot();
  t.api.loadSample();
  return t.storage.data.get(t.api.STORAGE_KEY);
}

function shareQuery(mutate) {
  const t = boot({ search: "?sample=1" });
  if (mutate) mutate(t.api);
  return "?" + t.ctx.SuiteUtils.encodeUrlState(t.api.shareState(0, false));
}

function validExport(api, overrides = {}) {
  const s = plain(api.getState());
  return Object.assign({ schema: api.SCHEMA, version: 2, profile: s.profile, showNon: false, showRoleOut: false, items: s.items }, overrides);
}

/* ======================================================================
   1. Reset in a shared / sample view never destroys the saved assessment
   ====================================================================== */

describe("Must-Fix 1: Reset is ephemeral in shared and sample views", () => {
  test("Reset in ?sample=1 leaves localStorage untouched and stays in sample mode", () => {
    const saved = savedAssessment();
    const storage = makeStorage({ "ee-readiness-checklist-v1": saved });
    const t = boot({ search: "?sample=1", storage });
    assert.equal(t.api.getEphemeral(), "sample");
    t.api.reset();
    assert.equal(t.confirms.length, 1);
    assert.match(t.confirms[0], /not affected/);
    assert.equal(storage.data.get("ee-readiness-checklist-v1"), saved);
    assert.equal(storage.writes, 0);
    assert.equal(t.api.getEphemeral(), "sample");
    assert.equal(Object.keys(t.api.getState().items).length, 0);
    assert.equal(t.replaced.length, 0, "URL is not rewritten");
    // Further edits after reset are still not persisted
    t.api.setItem("REG-01", { status: "gap" });
    assert.equal(storage.writes, 0);
  });

  test("Reset in a share link leaves localStorage untouched and stays in link mode", () => {
    const saved = savedAssessment();
    const storage = makeStorage({ "ee-readiness-checklist-v1": saved });
    const t = boot({ search: shareQuery(), storage });
    assert.equal(t.api.getEphemeral(), "link");
    assert.ok(Object.keys(t.api.getState().items).length > 0);
    t.api.reset();
    assert.equal(storage.data.get("ee-readiness-checklist-v1"), saved);
    assert.equal(storage.writes, 0);
    assert.equal(t.api.getEphemeral(), "link");
    assert.equal(t.replaced.length, 0);
  });

  test("Declining the reset prompt in a shared view changes nothing", () => {
    const t = boot({ search: shareQuery(), confirm: false });
    const before = JSON.stringify(t.api.getState());
    t.api.reset();
    assert.equal(JSON.stringify(t.api.getState()), before);
  });

  test("Normal-mode Reset asks before wiping saved data, and honours a decline", () => {
    const saved = savedAssessment();
    const storage = makeStorage({ "ee-readiness-checklist-v1": saved });
    const t = boot({ storage, confirm: false });
    t.api.reset();
    assert.match(t.confirms[0], /Permanently delete the assessment saved in this browser/);
    assert.equal(storage.data.get("ee-readiness-checklist-v1"), saved);
    assert.ok(Object.keys(t.api.getState().items).length > 0);
  });

  test("Normal-mode Reset clears saved data once confirmed", () => {
    const storage = makeStorage({ "ee-readiness-checklist-v1": savedAssessment() });
    const t = boot({ storage });
    t.api.reset();
    const after = JSON.parse(storage.data.get("ee-readiness-checklist-v1"));
    assert.deepEqual(after.items, {});
  });

  test("Exit from a shared view returns to the saved assessment", () => {
    const saved = savedAssessment();
    const storage = makeStorage({ "ee-readiness-checklist-v1": saved });
    const t = boot({ search: shareQuery((a) => a.setItem("REG-01", { status: "gap", note: "link only" })), storage });
    t.api.reset();
    t.api.exitToSaved();
    assert.equal(t.api.getEphemeral(), "");
    assert.deepEqual(plain(t.api.getState().items), JSON.parse(saved).items);
    assert.equal(storage.data.get("ee-readiness-checklist-v1"), saved);
  });
});

/* ======================================================================
   2. JSON import is strictly validated and confirms before replacing work
   ====================================================================== */

describe("Must-Fix 2: strict JSON import", () => {
  const rejects = [
    ["profile-only object", '{"profile":{}}'],
    ["malformed JSON", "{not json"],
    ["array", "[]"],
    ["null", "null"]
  ];
  for (const [name, text] of rejects) {
    test("rejects " + name + " without touching storage or asking to confirm", () => {
      const saved = savedAssessment();
      const storage = makeStorage({ "ee-readiness-checklist-v1": saved });
      const t = boot({ storage });
      const before = JSON.stringify(t.api.getState());
      assert.equal(t.api.applyImport(text), false);
      assert.equal(storage.data.get("ee-readiness-checklist-v1"), saved);
      assert.equal(JSON.stringify(t.api.getState()), before);
      assert.equal(t.confirms.length, 0);
      assert.equal(t.toasts.at(-1).kind, "error");
    });
  }

  test("rejects wrong schema, unsupported or non-numeric version", () => {
    const t = boot({ search: "?sample=1" });
    const base = validExport(t.api);
    for (const o of [{ schema: "something-else" }, { schema: undefined }, { version: 3 }, { version: "2" }, { version: undefined }, { version: 0 }]) {
      const r = t.api.validateImport(Object.assign({}, base, o));
      assert.ok(r.error, JSON.stringify(o));
    }
  });

  test("rejects invalid profile values, including prototype keys and wrong types", () => {
    const t = boot({ search: "?sample=1" });
    const base = validExport(t.api);
    const bad = [
      { org: "constructor" }, { org: ["ct"] }, { org: "zz" },
      { cp: "__proto__" }, { cp: undefined },
      { juris: [] }, { juris: "mas" }, { juris: ["mas", "mas"] }, { juris: ["mas", "toString"] },
      { use: "hasOwnProperty" }, { date: "2026-02-30" }, { date: 20261221 }
    ];
    for (const o of bad) {
      const raw = Object.assign({}, base, { profile: Object.assign({}, base.profile, o) });
      assert.ok(t.api.validateImport(raw).error, JSON.stringify(o));
    }
    assert.ok(t.api.validateImport(Object.assign({}, base, { profile: [] })).error);
    assert.ok(t.api.validateImport(Object.assign({}, base, { showNon: "yes" })).error);
  });

  test("rejects malformed item statuses, ids and fields", () => {
    const t = boot({ search: "?sample=1" });
    const base = validExport(t.api);
    const itemsCases = [
      { "REG-01": { status: ["gap"] } },
      { "REG-01": { status: { toString: "gap" } } },
      { "REG-01": { status: "constructor" } },
      { "REG-01": { status: "__proto__" } },
      { "REG-01": { status: "toString" } },
      { "REG-01": ["gap"] },
      { "REG-01": "gap" },
      { "NOPE-99": { status: "gap" } },
      { "constructor": { status: "gap" } },
      { "REG-01": { status: "gap", extra: "x" } },
      { "REG-01": { status: "gap", note: 5 } },
      { "REG-01": { func: "CEO" } },
      { "REG-01": { quarter: "Q9 2099" } },
      { "REG-01": { updated: "yesterday" } }
    ];
    for (const items of itemsCases) {
      assert.ok(t.api.validateImport(Object.assign({}, base, { items })).error, JSON.stringify(items));
    }
    // A literal "__proto__" key from JSON.parse is an own property and must be rejected too
    const proto = JSON.parse('{"__proto__":{"status":"gap"}}');
    assert.ok(t.api.validateImport(Object.assign({}, base, { items: proto })).error);
    assert.ok(t.api.validateImport(Object.assign({}, base, { items: [] })).error);
  });

  test("accepts a genuine v2 export and confirms before replacing saved work", () => {
    const src = boot({ search: "?sample=1" });
    const text = JSON.stringify(validExport(src.api));
    const storage = makeStorage({ "ee-readiness-checklist-v1": JSON.stringify({ profile: {}, items: { "REG-02": { status: "gap" } } }) });
    const t = boot({ storage, confirm: false });
    assert.equal(t.api.applyImport(text), false, "declined");
    assert.equal(t.confirms.length, 1);
    assert.match(t.confirms[0], /Replace the assessment saved in this browser/);
    assert.equal(JSON.parse(storage.data.get("ee-readiness-checklist-v1")).items["REG-02"].status, "gap");

    const t2 = boot({ storage });
    assert.equal(t2.api.applyImport(text), true);
    assert.deepEqual(JSON.parse(storage.data.get("ee-readiness-checklist-v1")).items, plain(src.api.getState().items));
  });

  test("no confirmation is needed when nothing is saved yet", () => {
    const src = boot({ search: "?sample=1" });
    const t = boot();
    assert.equal(t.api.applyImport(JSON.stringify(validExport(src.api))), true);
    assert.equal(t.confirms.length, 0);
  });

  test("accepts a recognised legacy v1 export (no counterparty role, status and note only)", () => {
    const t = boot();
    const v1 = { schema: t.api.SCHEMA, version: 1, profile: { org: "fi", juris: ["hkma"], use: "co", date: "2026-11-01" }, showNon: true,
      items: { "REG-01": { status: "in-place", note: "legacy" } } };
    assert.equal(t.api.applyImport(JSON.stringify(v1)), true);
    assert.equal(t.api.getState().items["REG-01"].note, "legacy");
    assert.equal(t.api.getState().profile.cp, "end-user");
    // v1 never carried owner fields: reject them
    v1.items["REG-01"].owner = "x";
    assert.ok(t.api.validateImport(v1).error);
  });

  test("import from a shared view confirms, then leaves the view only after saving", () => {
    const saved = savedAssessment();
    const storage = makeStorage({ "ee-readiness-checklist-v1": saved });
    const src = boot({ search: "?sample=1" });
    const t = boot({ search: shareQuery(), storage });
    assert.equal(t.api.applyImport(JSON.stringify(validExport(src.api))), true);
    assert.equal(t.confirms.length, 1);
    assert.equal(t.api.getEphemeral(), "");
    assert.equal(t.replaced.length, 1);
  });

  test("import into a shared view with storage full is not applied and keeps the view", () => {
    const storage = makeStorage();
    const t = boot({ search: shareQuery(), storage });
    storage.mode = "quota";
    const before = JSON.stringify(t.api.getState());
    const src = boot({ search: "?sample=1" });
    assert.equal(t.api.applyImport(JSON.stringify(validExport(src.api, { profile: Object.assign({}, src.api.getState().profile, { org: "fi" }) }))), false);
    assert.equal(t.api.getEphemeral(), "link");
    assert.equal(JSON.stringify(t.api.getState()), before);
    assert.equal(t.replaced.length, 0);
    assert.ok(!t.toasts.some((x) => x.kind === "success"));
  });

  test("FileReader.onerror shows a clear error and changes nothing", () => {
    const saved = savedAssessment();
    const storage = makeStorage({ "ee-readiness-checklist-v1": saved });
    const t = boot({ storage });
    t.api.importJson({ size: 10, fail: true });
    assert.equal(t.toasts.at(-1).kind, "error");
    assert.match(t.toasts.at(-1).msg, /Could not read that file \(NotReadableError\)\. Nothing was changed/);
    assert.equal(storage.data.get("ee-readiness-checklist-v1"), saved);
  });

  test("oversized files are refused before reading", () => {
    const t = boot();
    t.api.importJson({ size: 5e6, text: "{}" });
    assert.match(t.toasts.at(-1).msg, /too large/);
  });
});

/* ======================================================================
   3. Storage failures are surfaced, never reported as success
   ====================================================================== */

describe("Must-Fix 3: storage failures", () => {
  for (const mode of ["quota", "security"]) {
    test(mode + ": adopting a shared link keeps shared mode and URL, warns, never claims saved", () => {
      const storage = makeStorage();
      const t = boot({ search: shareQuery(), storage });
      storage.mode = mode;
      t.api.adoptShared();
      assert.equal(t.api.getEphemeral(), "link");
      assert.equal(t.replaced.length, 0, "share URL params preserved");
      assert.ok(!t.toasts.some((x) => /saved to this browser/i.test(x.msg) && x.kind === "success"));
      assert.equal(t.toasts.at(-1).kind, "error");
      const warn = t.document.getElementById("storage-warning");
      assert.equal(warn.hidden, false);
      assert.match(warn.innerHTML, /Export JSON/);
      assert.equal(t.api.isStorageFailed(), true);
    });
  }

  test("adopt succeeds once storage works again, then leaves shared mode", () => {
    const storage = makeStorage();
    const t = boot({ search: shareQuery(), storage });
    storage.mode = "quota";
    t.api.adoptShared();
    storage.mode = "ok";
    t.api.adoptShared();
    assert.equal(t.api.getEphemeral(), "");
    assert.equal(t.replaced.length, 1);
    assert.equal(t.toasts.at(-1).kind, "success");
    assert.equal(t.document.getElementById("storage-warning").hidden, true);
    assert.ok(storage.data.get("ee-readiness-checklist-v1"));
  });

  test("save() returns a boolean and ordinary edits surface a persistent warning", () => {
    const storage = makeStorage();
    const t = boot({ storage });
    assert.equal(t.api.save(), true);
    storage.mode = "quota";
    assert.equal(t.api.save(), false);
    t.api.setItem("REG-01", { status: "gap" });
    assert.equal(t.document.getElementById("storage-warning").hidden, false);
    t.api.renderAll(); // stays visible across re-renders
    assert.equal(t.document.getElementById("storage-warning").hidden, false);
    storage.mode = "ok";
    assert.equal(t.api.save(), true);
    assert.equal(t.document.getElementById("storage-warning").hidden, true);
  });

  test("blocked storage at boot shows the warning immediately", () => {
    const storage = makeStorage();
    storage.mode = "security";
    const t = boot({ storage });
    assert.equal(t.document.getElementById("storage-warning").hidden, false);
  });

  test("save() reports false in sample/shared views (nothing persisted)", () => {
    const t = boot({ search: "?sample=1" });
    assert.equal(t.api.save(), false);
    assert.equal(t.storage.writes, 0);
    assert.equal(t.document.getElementById("storage-warning").hidden, true);
  });
});

/* ======================================================================
   4. One classification drives cards, counts and CSV
   ====================================================================== */

describe("Must-Fix 4: consistent status classification", () => {
  function cardLabel(html) {
    const m = /class="status-pill [^"]*">([^<]*)</.exec(html);
    return m && m[1];
  }

  function assertConsistent(api) {
    const rows = api.csvRows();
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    let blockers = 0;
    for (const c of api.CONTROLS) {
      if (!api.appliesTo(c).ok) continue;
      const k = api.classify(c);
      assert.equal(cardLabel(api.controlCard(c)), k.label, c.id + " card");
      assert.equal(byId[c.id].status, k.label, c.id + " csv status");
      assert.equal(byId[c.id].blocker, k.blocker ? "Yes: " + k.blocker : "No", c.id + " csv blocker");
      assert.equal(/is-blocker/.test(api.controlCard(c)), !!k.blocker, c.id + " card blocker");
      if (k.blocker) blockers++;
    }
    const counts = api.countFor(api.CONTROLS);
    assert.equal(counts.blockers, blockers);
    assert.equal(counts.total, rows.length);
    assert.equal(counts.un, rows.filter((r) => r.status === "Unassessed").length);
    assert.equal(counts.gap, rows.filter((r) => r.status === "Gap").length);
  }

  test("sample assessment: cards, summary and CSV agree", () => {
    const t = boot({ search: "?sample=1" });
    assertConsistent(t.api);
  });

  test("an array status [\"gap\"] injected into state is Unassessed everywhere", () => {
    const t = boot({ search: "?sample=1" });
    const s = t.api.getState();
    const mand = t.api.CONTROLS.find((c) => c.level === "M" && t.api.appliesTo(c).ok);
    s.items[mand.id] = { status: ["gap"], note: "", rationale: "", owner: "", func: "", quarter: "", updated: "" };
    const k = t.api.classify(mand);
    assert.equal(k.status, "");
    assert.equal(k.label, "Unassessed");
    assert.equal(k.blocker, "Unassessed");
    assertConsistent(t.api);
  });

  test("inherited keys are never treated as statuses or controls", () => {
    const t = boot({ search: "?sample=1" });
    const c = t.api.CONTROLS[0];
    for (const bad of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      assert.equal(t.api.classify(c, { status: bad, rationale: "" }).status, "");
    }
    const it = t.api.item("constructor");
    assert.equal(typeof it, "object");
    assert.equal(it.status, "");
  });

  test("sanitise drops array/prototype statuses and prototype control IDs from links and storage", () => {
    const t = boot();
    const raw = JSON.parse('{"profile":{"org":"constructor"},"items":{"REG-01":{"status":["gap"],"note":"n"},"__proto__":{"status":"gap"},"constructor":{"status":"gap"},"REG-02":{"status":"constructor"}}}');
    const s = plain(t.api.sanitise(raw));
    assert.equal(s.profile.org, "ct");
    assert.deepEqual(Object.keys(s.items), ["REG-01"]);
    assert.equal(s.items["REG-01"].status, "");
  });

  test("Mandatory N/A without rationale is a blocker in every view", () => {
    const t = boot({ search: "?sample=1" });
    const mand = t.api.CONTROLS.find((c) => c.level === "M" && t.api.appliesTo(c).ok);
    t.api.setItem(mand.id, { status: "na", rationale: "   " });
    assert.equal(t.api.classify(mand).blocker, "Mandatory N/A — rationale required");
    assertConsistent(t.api);
    t.api.setItem(mand.id, { rationale: "Not used" });
    assert.equal(t.api.classify(mand).blocker, "");
    assertConsistent(t.api);
  });
});

/* ======================================================================
   5. Share links carry only in-scope controls by default
   ====================================================================== */

describe("Must-Fix 5: share link scope", () => {
  const SECRET = "issuer-secret-note-7f3a";

  function issuerScenario() {
    const t = boot();
    const s = t.api.getState();
    s.profile.cp = "issuer";
    const issuerOnly = t.api.CONTROLS.find((c) => c.cp.length === 1 && c.cp[0] === "issuer" && t.api.appliesTo(c).ok);
    assert.ok(issuerOnly, "an issuer-only control is in scope for the issuer profile");
    t.api.setItem(issuerOnly.id, { status: "gap", note: SECRET, owner: "Issuer Owner", rationale: "" });
    const shared = t.api.CONTROLS.find((c) => c.cp.length === 3 && t.api.appliesTo(c).ok);
    t.api.setItem(shared.id, { status: "in-place", note: "visible note" });
    s.profile.cp = "end-user";
    t.api.renderAll();
    assert.equal(t.api.appliesTo(issuerOnly).ok, false);
    return { t, issuerOnly, shared };
  }

  function decode(t, url) {
    return t.ctx.SuiteUtils.decodeUrlState({ search: url.slice(url.indexOf("?")) });
  }

  function decodedText(url) {
    const q = new URLSearchParams(url.slice(url.indexOf("?")));
    const packed = q.get("state") || "";
    return Buffer.from(packed.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8") + url;
  }

  test("default share state excludes out-of-scope controls and their notes", () => {
    const { t, issuerOnly, shared } = issuerScenario();
    const st = plain(t.api.shareState(0, false));
    assert.ok(st.a[shared.id]);
    assert.equal(st.a[issuerOnly.id], undefined);
    assert.ok(!JSON.stringify(st).includes(SECRET));
    assert.deepEqual(plain(t.api.outOfScopeEntries()), [issuerOnly.id]);
  });

  test("copied link never contains the hidden note unless opted in", async () => {
    const { t, issuerOnly } = issuerScenario();
    assert.equal(t.document.getElementById("share-out-wrap").hidden, false);
    assert.match(t.document.getElementById("share-out-label").textContent, /Also include 1 out-of-scope control/);
    await t.api.copyLink(null);
    await new Promise((r) => setImmediate(r));
    const url = t.clipboard.at(-1);
    assert.ok(url, "link copied");
    assert.ok(!decodedText(url).includes(SECRET));
    assert.equal(decode(t, url).a[issuerOnly.id], undefined);
    assert.ok(t.toasts.some((x) => /1 out-of-scope control was left out/.test(x.msg)));

    // Explicit opt-in
    t.document.getElementById("f-share-out").checked = true;
    assert.equal(t.api.includeOutOfScope(), true);
    await t.api.copyLink(null);
    await new Promise((r) => setImmediate(r));
    assert.ok(decodedText(t.clipboard.at(-1)).includes(SECRET));
  });

  test("a recipient of the default link cannot recover hidden notes by changing filters", () => {
    const { t, issuerOnly } = issuerScenario();
    const url = t.ctx.SuiteUtils.buildShareUrl(t.api.shareState(0, false));
    const r = boot({ search: url.slice(url.indexOf("?")) });
    assert.equal(r.api.getEphemeral(), "link");
    r.api.getState().profile.cp = "issuer";
    assert.equal(r.api.item(issuerOnly.id).note, "");
    assert.equal(r.api.getState().items[issuerOnly.id], undefined);
  });

  test("opt-in checkbox is hidden and ignored when nothing is out of scope", () => {
    const t = boot({ search: "?sample=1" });
    t.api.getState().items = {};
    t.api.renderAll();
    assert.equal(t.document.getElementById("share-out-wrap").hidden, true);
    t.document.getElementById("f-share-out").checked = true;
    assert.equal(t.api.includeOutOfScope(), false);
  });
});
