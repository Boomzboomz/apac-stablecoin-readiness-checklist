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

// Tick the "include out-of-scope controls" box the way a user does (fires change).
function optIn(t) {
  const box = t.document.getElementById("f-share-out");
  box.checked = true;
  for (const fn of box.listeners.change || []) fn({ target: box });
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
    optIn(t);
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

/* ======================================================================
   Round 2 (Codex Astra review of e2383ff): four remaining Must-Fix items
   ====================================================================== */

const KEY = "ee-readiness-checklist-v1";

describe("Round 2 Must-Fix 1: import validation is complete and never throws", () => {
  function v2(t, overrides) { return Object.assign(validExport(boot({ search: "?sample=1" }).api), overrides || {}); }

  test('"version":{"toString":null} shows an import error instead of throwing', () => {
    const saved = savedAssessment();
    const storage = makeStorage({ [KEY]: saved });
    const t = boot({ storage });
    const text = JSON.stringify(v2(t)).replace('"version":2', '"version":{"toString":null}');
    assert.match(text, /"version":\{"toString":null\}/);
    let r;
    assert.doesNotThrow(() => { r = t.api.applyImport(text); });
    assert.equal(r, false);
    assert.equal(t.toasts.at(-1).kind, "error");
    assert.match(t.toasts.at(-1).msg, /Unsupported or missing export version/);
    assert.equal(storage.data.get(KEY), saved);
    for (const bad of [{ toString: null }, { valueOf: null }, [2], "2", "1", 2.5, null, true, NaN]) {
      assert.doesNotThrow(() => { r = t.api.validateImport(Object.assign(v2(t), { version: bad })); });
      assert.ok(r.error, String(JSON.stringify(bad)));
    }
  });

  test("a v1 export may not carry v2-only organisations, counterparty roles, profile fields or controls", () => {
    const t = boot();
    const base = () => ({ schema: t.api.SCHEMA, version: 1, profile: { org: "fi", juris: ["hkma"], use: "co", date: "2026-11-01" },
      showNon: true, items: { "REG-01": { status: "in-place", note: "legacy" } } });
    assert.ok(t.api.validateImport(base()).state, "genuine v1 still accepted");
    const cases = [
      (x) => { x.profile.org = "cl"; },
      (x) => { x.profile.cp = "issuer"; },
      (x) => { x.profile.cp = "end-user"; },
      (x) => { x.profile.extra = "x"; },
      (x) => { x.items["REG-12"] = { status: "gap" }; },
      (x) => { x.items["RES-06"] = { status: "gap" }; },
      (x) => { x.showRoleOut = false; }
    ];
    for (const mutate of cases) {
      const x = base(); mutate(x);
      assert.ok(t.api.validateImport(x).error, mutate.toString());
      assert.equal(t.api.applyImport(JSON.stringify(x)), false);
    }
    // The same v2-only values are fine in a v2 export
    const ok2 = v2(t);
    ok2.profile = Object.assign({}, ok2.profile, { org: "cl", cp: "issuer" });
    ok2.items = { "REG-12": { status: "gap" } };
    assert.ok(t.api.validateImport(ok2).state);
    ok2.profile.extra = "x";
    assert.ok(t.api.validateImport(ok2).error, "unknown v2 profile field rejected");
  });

  test("overlength notes, owners and rationales are rejected, not truncated", () => {
    const t = boot();
    for (const [f, max] of [["note", 2000], ["owner", 120], ["rationale", 500]]) {
      const over = v2(t, { items: { "REG-01": { status: "gap", [f]: "x".repeat(max + 1) } } });
      const r = t.api.validateImport(over);
      assert.ok(r.error, f);
      assert.match(r.error, new RegExp(f + " is longer than " + max));
      assert.equal(t.api.applyImport(JSON.stringify(over)), false);
      const exact = v2(t, { items: { "REG-01": { status: "gap", [f]: "x".repeat(max) } } });
      assert.equal(t.api.validateImport(exact).state.items["REG-01"][f].length, max, f + " at the limit is accepted intact");
    }
  });

  test("impossible calendar timestamps are rejected (no Date rollover)", () => {
    const t = boot();
    const stamp = (u) => v2(t, { items: { "REG-01": { status: "gap", updated: u } } });
    for (const bad of ["2026-02-30T00:00:00.000Z", "2026-02-29T00:00:00.000Z", "2026-04-31T10:00:00.000Z",
      "2026-13-01T00:00:00.000Z", "2026-01-01T24:00:00.000Z", "2026-01-01T23:60:00.000Z", "2026-01-01T00:00:00.000",
      "2026-01-01Tgarbage"]) {
      assert.ok(t.api.validateImport(stamp(bad)).error, bad);
    }
    for (const good of ["2028-02-29T12:00:00.000Z", "2026-12-31T23:59:59.999Z", "2026-02-28T00:00:00Z"]) {
      assert.equal(t.api.validateImport(stamp(good)).state.items["REG-01"].updated, good);
    }
    // Stored / linked data is held to the same rule: the bad stamp is dropped, not rolled to 2 March.
    const s = t.api.sanitise({ items: { "REG-01": { status: "gap", updated: "2026-02-30T00:00:00.000Z" } } });
    assert.equal(s.items["REG-01"].updated, "");
  });
});

describe("Round 2 Must-Fix 2: storage recovery never destroys saved work", () => {
  for (const view of ["sample", "link"]) {
    test(view + " view: Close with storage blocked keeps the view and URL, and retry never overwrites saved work", () => {
      const saved = savedAssessment();
      const storage = makeStorage({ [KEY]: saved });
      const t = boot({ search: view === "sample" ? "?sample=1" : shareQuery(), storage });
      const shown = JSON.stringify(t.api.getState());
      storage.mode = "security";
      assert.equal(t.api.exitToSaved(), false);
      assert.equal(t.api.getEphemeral(), view, "still in the shared / sample view");
      assert.equal(t.replaced.length, 0, "URL kept");
      assert.equal(JSON.stringify(t.api.getState()), shown, "view not blanked");
      assert.ok(!t.toasts.some((x) => /Showing the assessment saved/.test(x.msg)), "never claims to show saved work");
      assert.equal(t.toasts.at(-1).kind, "error");
      const warn = t.document.getElementById("storage-warning");
      assert.equal(warn.hidden, false);
      assert.match(warn.innerHTML, /could not be read/);

      // Storage comes back; the warning's retry button reopens the saved assessment, writing nothing.
      storage.mode = "ok";
      assert.equal(t.api.retryStorage(), true);
      assert.equal(t.api.getEphemeral(), "");
      assert.equal(t.replaced.length, 1);
      assert.deepEqual(plain(t.api.getState().items), JSON.parse(saved).items);
      assert.equal(storage.data.get(KEY), saved);
      assert.equal(storage.writes, 0);
      assert.equal(warn.hidden, true);
    });
  }

  test("blocked read at start-up: edits and retries never overwrite unseen saved work", () => {
    const saved = savedAssessment();
    const storage = makeStorage({ [KEY]: saved });
    storage.mode = "security";
    const t = boot({ storage, confirm: false });
    assert.equal(t.api.isReadFailed(), true);
    assert.match(t.document.getElementById("storage-warning").innerHTML, /could not be read/);
    storage.mode = "ok"; // storage recovers, but the saved assessment has still not been read
    t.api.setItem("REG-01", { status: "gap" });
    assert.equal(t.api.save(), false);
    t.api.reset();          // declined
    t.api.loadSample();     // would have been a write
    assert.equal(storage.writes, 0);
    assert.equal(storage.data.get(KEY), saved);
    // Retry, declining both "show saved" and "overwrite": still nothing written
    assert.equal(t.api.retryStorage(), false);
    assert.equal(storage.writes, 0);
    assert.equal(storage.data.get(KEY), saved);
    assert.equal(t.api.isReadFailed(), true);
  });

  test("blocked read at start-up: retry shows the saved assessment once readable", () => {
    const saved = savedAssessment();
    const storage = makeStorage({ [KEY]: saved });
    storage.mode = "security";
    const t = boot({ storage });
    t.api.setItem("REG-02", { status: "gap" }); // not written
    storage.mode = "ok";
    assert.equal(t.api.retryStorage(), true);
    assert.match(t.confirms.at(-1), /can be read again/);
    assert.deepEqual(plain(t.api.getState().items), JSON.parse(saved).items);
    assert.equal(storage.data.get(KEY), saved);
    assert.equal(storage.writes, 0);
    assert.equal(t.api.isReadFailed(), false);
    t.api.setItem("REG-02", { status: "gap" });
    assert.equal(storage.writes, 1, "normal saving resumes after a successful read");
  });

  test("blocked read at start-up: overwrite only after explicit confirmation", () => {
    const saved = savedAssessment();
    const storage = makeStorage({ [KEY]: saved });
    storage.mode = "security";
    let n = 0;
    const t = boot({ storage, confirm: () => ++n === 2 }); // decline "show saved", accept "overwrite"
    t.api.setItem("REG-02", { status: "gap" });
    storage.mode = "ok";
    assert.equal(t.api.retryStorage(), true);
    assert.match(t.confirms.at(-1), /Overwrite the saved assessment/);
    assert.deepEqual(Object.keys(JSON.parse(storage.data.get(KEY)).items), ["REG-02"]);
  });

  test("blocked read with nothing saved: retry saves the on-screen work", () => {
    const storage = makeStorage();
    storage.mode = "security";
    const t = boot({ storage });
    t.api.setItem("REG-02", { status: "gap" });
    storage.mode = "ok";
    assert.equal(t.api.retryStorage(), true);
    assert.equal(t.confirms.length, 0);
    assert.equal(JSON.parse(storage.data.get(KEY)).items["REG-02"].status, "gap");
  });

  test("unreadable storage counts as possibly-saved work, so import asks first", () => {
    const storage = makeStorage();
    storage.mode = "security";
    const t = boot({ storage, confirm: false });
    const src = boot({ search: "?sample=1" });
    assert.equal(t.api.applyImport(JSON.stringify(validExport(src.api))), false);
    assert.equal(t.confirms.length, 1);
  });

  test("after a failed shared-view import, retry saves the imported file, not the shared view", () => {
    const storage = makeStorage();
    const t = boot({ search: shareQuery(), storage });
    const sharedItems = JSON.stringify(t.api.getState().items);
    const imported = validExport(boot({ search: "?sample=1" }).api, {
      items: { "REG-03": { status: "gap", note: "from the imported file" } } });
    storage.mode = "quota";
    assert.equal(t.api.applyImport(JSON.stringify(imported)), false);
    assert.equal(t.api.getEphemeral(), "link");
    assert.equal(JSON.stringify(t.api.getState().items), sharedItems);
    assert.match(t.document.getElementById("storage-warning").innerHTML, /Import not applied/);
    storage.mode = "ok";
    assert.equal(t.api.retryStorage(), true);
    const written = JSON.parse(storage.data.get(KEY));
    assert.deepEqual(Object.keys(written.items), ["REG-03"]);
    assert.equal(written.items["REG-03"].note, "from the imported file");
    assert.notEqual(JSON.stringify(written.items), sharedItems);
    assert.equal(t.api.getEphemeral(), "");
    assert.equal(t.api.getState().items["REG-03"].note, "from the imported file");
  });

  test("after a failed adopt, retry still adopts the shared view", () => {
    const storage = makeStorage();
    const t = boot({ search: shareQuery(), storage });
    const sharedItems = plain(t.api.getState().items);
    storage.mode = "quota";
    t.api.adoptShared();
    storage.mode = "ok";
    t.api.retryStorage();
    assert.equal(t.api.getEphemeral(), "");
    assert.deepEqual(JSON.parse(storage.data.get(KEY)).items, sharedItems);
  });
});

describe("Round 2 Must-Fix 3: Action Plan empty state agrees with the counts", () => {
  function allInPlaceExcept(t, id, patch) {
    const s = t.api.getState();
    s.items = {};
    for (const c of t.api.CONTROLS) if (t.api.appliesTo(c).ok && c.id !== id) t.api.setItem(c.id, { status: "in-place" });
    if (patch) s.items[id] = Object.assign({ status: "", note: "", rationale: "", owner: "", func: "", quarter: "", updated: "" }, patch);
    t.api.renderAll();
    return t.document.getElementById("plan-list").innerHTML;
  }

  test("an Unassessed Recommended control (REG-03) is reported, not hidden behind 'every control is In place'", () => {
    const t = boot();
    const reg03 = t.api.CONTROLS.find((c) => c.id === "REG-03");
    assert.equal(reg03.level, "R");
    assert.ok(t.api.appliesTo(reg03).ok);
    const html = allInPlaceExcept(t, "REG-03");
    assert.equal(t.api.classify(reg03).label, "Unassessed");
    assert.equal(t.api.countFor(t.api.CONTROLS).un, 1);
    assert.doesNotMatch(html, /Every in-scope control is In place/);
    assert.match(html, /1 in-scope control is still Unassessed/);
  });

  test("a malformed [\"gap\"] status is Unassessed in the plan too", () => {
    const t = boot();
    const html = allInPlaceExcept(t, "REG-03", { status: ["gap"] });
    assert.equal(t.api.classify(t.api.CONTROLS.find((c) => c.id === "REG-03")).label, "Unassessed");
    assert.doesNotMatch(html, /Every in-scope control is In place/);
    assert.match(html, /still Unassessed/);
  });

  test("the 'all In place / N/A' message appears only when nothing is unassessed", () => {
    const t = boot();
    const html = allInPlaceExcept(t, "REG-03", { status: "in-place" });
    assert.equal(t.api.countFor(t.api.CONTROLS).un, 0);
    assert.match(html, /Every in-scope control is In place or N\/A/);
  });
});

describe("Round 2 Must-Fix 4: share opt-in does not carry across assessments", () => {
  const SHARED_NOTE = "shared-view-out-of-scope-REG02";
  const LOCAL_NOTE = "local-out-of-scope-REG04-secret";

  // Profile MAS only: REG-02 (HKMA) and REG-04 (US) are out of scope.
  function assessmentWith(id, note) {
    const t = boot();
    t.api.getState().profile.juris = ["mas"];
    t.api.setItem("REG-01", { status: "in-place" });
    t.api.setItem(id, { status: "gap", note });
    return t;
  }

  function linkQuery(t) { return "?" + t.ctx.SuiteUtils.encodeUrlState(t.api.shareState(0, true)); }

  function decodedText(url) {
    const packed = new URLSearchParams(url.slice(url.indexOf("?"))).get("state") || "";
    return Buffer.from(packed.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
  }

  async function copied(t) {
    await t.api.copyLink(null);
    await new Promise((r) => setImmediate(r));
    return decodedText(t.clipboard.at(-1));
  }

  function setup() {
    const local = assessmentWith("REG-04", LOCAL_NOTE);
    const storage = makeStorage({ [KEY]: local.storage.data.get(KEY) });
    const t = boot({ search: linkQuery(assessmentWith("REG-02", SHARED_NOTE)), storage });
    assert.equal(t.api.getEphemeral(), "link");
    assert.deepEqual(plain(t.api.outOfScopeEntries()), ["REG-02"]);
    optIn(t);
    assert.equal(t.api.includeOutOfScope(), true);
    return t;
  }

  test("returning to the saved assessment clears the opt-in and does not leak its out-of-scope note", async () => {
    const t = setup();
    assert.ok((await copied(t)).includes(SHARED_NOTE), "opt-in worked in the shared view");
    t.api.exitToSaved();
    assert.equal(t.api.getEphemeral(), "");
    assert.deepEqual(plain(t.api.outOfScopeEntries()), ["REG-04"]);
    assert.equal(t.document.getElementById("f-share-out").checked, false);
    assert.equal(t.api.includeOutOfScope(), false);
    assert.ok(!(await copied(t)).includes(LOCAL_NOTE));
  });

  test("importing another assessment clears the opt-in", async () => {
    const t = setup();
    const other = assessmentWith("REG-04", LOCAL_NOTE);
    assert.equal(t.api.applyImport(JSON.stringify(validExport(other.api))), true);
    assert.equal(t.document.getElementById("f-share-out").checked, false);
    assert.ok(!(await copied(t)).includes(LOCAL_NOTE));
  });

  test("adopt, reset and loading the sample clear the opt-in", () => {
    for (const act of ["adoptShared", "reset", "loadSample"]) {
      const t = setup();
      t.api[act]();
      assert.equal(t.document.getElementById("f-share-out").checked, false, act);
      assert.equal(t.api.includeOutOfScope(), false, act);
    }
  });

  test("the opt-in is withdrawn when the set of out-of-scope entries changes", async () => {
    const t = assessmentWith("REG-04", LOCAL_NOTE);
    t.api.renderAll();
    optIn(t);
    assert.equal(t.api.includeOutOfScope(), true);
    // A new out-of-scope entry appears (REG-02) without the user opting in again
    t.api.setItem("REG-02", { status: "gap", note: SHARED_NOTE });
    assert.equal(t.api.includeOutOfScope(), false);
    assert.equal(t.document.getElementById("f-share-out").checked, false);
    const text = await copied(t);
    assert.ok(!text.includes(SHARED_NOTE) && !text.includes(LOCAL_NOTE));
    // Also via a profile change re-rendering the option
    optIn(t);
    t.api.getState().profile.juris = ["mas", "us"]; // REG-04 back in scope; set changes
    t.api.renderAll();
    assert.equal(t.document.getElementById("f-share-out").checked, false);
  });
});
