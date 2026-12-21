/* ==========================================================================
   External Engine: shared browser utilities
   Dependency-free, no build step, no network calls. Exposes window.SuiteUtils.

   Use:  <script src="../../shared/suite-utils.js"></script>
   Styles for the toast, badges and print header live in shared/tokens.css.

   Sections
     1. Internal helpers
     2. CSV export          csvEscape, buildCsv, downloadCsv
     3. URL state           encodeUrlState, decodeUrlState, buildShareUrl,
                            syncUrlState, copyShareLink
     4. Toast               showToast
     5. Dates & freshness   parseIsoDate, daysSince, daysUntil, isStale,
                            formatDate, formatToday, formatCountdown,
                            formatFreshnessBadge, formatVerifiedPill
     6. Print brief         preparePrintHeader

   Every date calculation reads the clock at call time (new Date()). Nothing
   is pinned to a build or publication date. The optional `now` argument on
   the date helpers exists only so tests can fix the clock.
   ========================================================================== */

(function (global) {
  "use strict";

  var doc = global.document;

  /* 1. Internal helpers
     ======================================================================== */

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MS_PER_DAY = 86400000;
  var UNSAFE_KEYS = { "__proto__": 1, "constructor": 1, "prototype": 1 };

  function isPlainObject(val) {
    return val !== null && typeof val === "object" &&
      Object.prototype.toString.call(val) === "[object Object]";
  }

  function isPrimitive(val) {
    var t = typeof val;
    return t === "string" || t === "number" || t === "boolean";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  /* 2. CSV export (RFC 4180)
     ======================================================================== */

  // Cells starting with these characters are run as formulas by Excel,
  // Sheets and LibreOffice. Prefixing an apostrophe shows the text as typed.
  var FORMULA_START = /^[=+\-@\t\r]/;
  var PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

  function cellText(val) {
    if (val === null || val === undefined) return "";
    if (val instanceof Date) {
      return isNaN(val.getTime()) ? "" :
        val.getFullYear() + "-" + pad2(val.getMonth() + 1) + "-" + pad2(val.getDate());
    }
    if (Array.isArray(val)) return val.map(cellText).join("; ");
    if (typeof val === "number") return isFinite(val) ? String(val) : "";
    if (isPlainObject(val)) {
      try { return JSON.stringify(val); } catch (e) { return ""; }
    }
    return String(val);
  }

  /**
   * Escape one CSV field. Quotes the field when it contains a comma, double
   * quote, CR or LF, and doubles any internal quotes. Text that would be read
   * as a spreadsheet formula gets a leading apostrophe; real numbers
   * (e.g. -12.5) are left alone.
   */
  function csvEscape(val) {
    var str = cellText(val);
    if (typeof val !== "number" && FORMULA_START.test(str) && !PLAIN_NUMBER.test(str)) {
      str = "'" + str;
    }
    if (/[",\r\n]/.test(str)) {
      str = '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  /**
   * Build a CSV string. `rows` may be arrays (positional) or objects. For
   * object rows, `headers` may be strings (used as both label and key) or
   * { key, label } pairs. Lines end in CRLF per RFC 4180.
   */
  function buildCsv(headers, rows) {
    var cols = (headers || []).map(function (h) {
      return isPlainObject(h) ? { key: h.key, label: h.label != null ? h.label : h.key }
                              : { key: h, label: h };
    });
    var lines = [];
    if (cols.length) {
      lines.push(cols.map(function (c) { return csvEscape(c.label); }).join(","));
    }
    (rows || []).forEach(function (row) {
      var cells;
      if (Array.isArray(row)) {
        cells = row;
      } else if (isPlainObject(row)) {
        cells = cols.length ? cols.map(function (c) { return row[c.key]; })
                            : Object.keys(row).map(function (k) { return row[k]; });
      } else {
        cells = [row];
      }
      lines.push(cells.map(csvEscape).join(","));
    });
    return lines.join("\r\n") + "\r\n";
  }

  /**
   * Build the CSV and download it. Prepends a UTF-8 BOM so Excel detects
   * the encoding. Returns the CSV text (without BOM).
   */
  function downloadCsv(filename, headers, rows) {
    var csv = buildCsv(headers, rows);
    var name = String(filename || "export.csv").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-");
    if (!/\.csv$/i.test(name)) name += ".csv";

    var blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });

    if (global.navigator && typeof global.navigator.msSaveOrOpenBlob === "function") {
      global.navigator.msSaveOrOpenBlob(blob, name);
      return csv;
    }

    var url = global.URL.createObjectURL(blob);
    var a = doc.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    a.style.display = "none";
    doc.body.appendChild(a);
    a.click();
    setTimeout(function () {
      global.URL.revokeObjectURL(url);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 1000);
    return csv;
  }

  /* 3. URL state
     ------------------------------------------------------------------------
     Flat values become readable params: ?region=apac&tier=official,issuer
       string        -> as is
       number        -> String(n)
       boolean       -> 1 / 0
       array         -> comma-joined (primitives without commas only)
     Anything else (nested objects, strings or array items containing a
     comma, the reserved key "state") goes into one ?state= param holding
     base64url JSON. null, undefined, "" and [] are dropped. Keys are sorted,
     so the same state always gives the same link.
     ======================================================================== */

  var JSON_PARAM = "state";
  var MAX_PARAM_LENGTH = 4000;

  function base64UrlEncode(str) {
    var bin;
    if (typeof global.TextEncoder === "function") {
      var bytes = new global.TextEncoder().encode(str);
      bin = "";
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    } else {
      bin = unescape(encodeURIComponent(str));
    }
    return global.btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlDecode(str) {
    var b64 = String(str).replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    var bin = global.atob(b64);
    if (typeof global.TextDecoder === "function") {
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new global.TextDecoder("utf-8", { fatal: true }).decode(bytes);
    }
    return decodeURIComponent(escape(bin));
  }

  function isEmpty(val) {
    return val === null || val === undefined || val === "" ||
      (typeof val === "number" && !isFinite(val)) ||
      (Array.isArray(val) && val.length === 0);
  }

  function flatValue(val) {
    // Returns the readable string form, or null if the value needs JSON.
    if (typeof val === "boolean") return val ? "1" : "0";
    if (typeof val === "number") return String(val);
    if (typeof val === "string") return val.indexOf(",") === -1 ? val : null;
    if (Array.isArray(val)) {
      for (var i = 0; i < val.length; i++) {
        if (!isPrimitive(val[i]) || String(val[i]).indexOf(",") !== -1 || val[i] === "") return null;
      }
      return val.map(function (v) {
        return typeof v === "boolean" ? (v ? "1" : "0") : String(v);
      }).join(",");
    }
    return null;
  }

  function sortKeysDeep(val) {
    if (Array.isArray(val)) return val.map(sortKeysDeep);
    if (!isPlainObject(val)) return val;
    var out = {};
    Object.keys(val).sort().forEach(function (k) {
      if (!UNSAFE_KEYS[k] && val[k] !== undefined) out[k] = sortKeysDeep(val[k]);
    });
    return out;
  }

  /** Encode a state object as a query string (no leading "?"). */
  function encodeUrlState(stateObj) {
    if (!isPlainObject(stateObj)) return "";
    var params = new URLSearchParams();
    var complex = {};
    var hasComplex = false;

    Object.keys(stateObj).sort().forEach(function (key) {
      if (UNSAFE_KEYS[key]) return;
      var val = stateObj[key];
      if (isEmpty(val)) return;
      var flat = key === JSON_PARAM ? null : flatValue(val);
      if (flat !== null) {
        params.append(key, flat);
      } else {
        complex[key] = sortKeysDeep(val);
        hasComplex = true;
      }
    });

    if (hasComplex) {
      try {
        params.append(JSON_PARAM, base64UrlEncode(JSON.stringify(complex)));
      } catch (e) { /* unserialisable value: drop it */ }
    }
    return params.toString();
  }

  function coerce(raw, type) {
    switch (type) {
      case "number":
        var n = Number(raw);
        return raw !== "" && isFinite(n) ? n : undefined;
      case "boolean":
        if (raw === "1" || raw === "true") return true;
        if (raw === "0" || raw === "false") return false;
        return undefined;
      case "array":
        return Array.isArray(raw) ? raw : raw.split(",").filter(function (s) { return s !== ""; });
      case "string":
        return Array.isArray(raw) ? raw.join(",") : raw;
      default:
        return raw;
    }
  }

  function readParams(str) {
    var s = String(str || "").replace(/^[#?]+/, "");
    if (!s || s.indexOf("=") === -1 || s.length > MAX_PARAM_LENGTH * 4) return null;
    try { return new URLSearchParams(s); } catch (e) { return null; }
  }

  /**
   * Parse the current URL's query (or, if empty, a query-style hash such as
   * #region=apac) into a plain object. Malformed values are skipped.
   *
   * options.schema  { key: "string" | "number" | "boolean" | "array" }
   *                 coerces typed keys and drops values that fail. Without a
   *                 schema, values are strings and comma lists become arrays.
   * options.strict  when true with a schema, keys outside it are dropped.
   * options.search / options.hash  override location (for tests).
   */
  function decodeUrlState(options) {
    var opts = options || {};
    var schema = isPlainObject(opts.schema) ? opts.schema : null;
    var loc = global.location || {};
    var params = readParams(opts.search != null ? opts.search : loc.search) ||
                 readParams(opts.hash != null ? opts.hash : loc.hash);
    var out = {};
    if (!params) return out;

    function assign(key, val) {
      if (UNSAFE_KEYS[key] || val === undefined) return;
      if (schema && opts.strict && !Object.prototype.hasOwnProperty.call(schema, key)) return;
      var type = schema && schema[key];
      if (type && typeof val === "string") {
        val = coerce(val, type);
      } else if (type === "array" && !Array.isArray(val)) {
        val = undefined;
      }
      if (val !== undefined) out[key] = val;
    }

    // JSON fallback first, so readable params take precedence on conflict.
    var packed = params.get(JSON_PARAM);
    if (packed && packed.length <= MAX_PARAM_LENGTH) {
      try {
        var parsed = JSON.parse(base64UrlDecode(packed));
        if (isPlainObject(parsed)) {
          Object.keys(parsed).forEach(function (k) {
            var v = parsed[k];
            if (schema && schema[k] && typeof v !== "string") {
              // Typed key carried in JSON: keep only if the type matches.
              var t = schema[k];
              var ok = (t === "array" && Array.isArray(v)) || (t !== "array" && typeof v === t);
              if (!ok) return;
            }
            assign(k, sortKeysDeep(v));
          });
        }
      } catch (e) { /* malformed state param: ignore */ }
    }

    params.forEach(function (raw, key) {
      if (key === JSON_PARAM || raw.length > MAX_PARAM_LENGTH) return;
      if (schema && schema[key]) {
        assign(key, raw);
      } else {
        assign(key, raw.indexOf(",") !== -1
          ? raw.split(",").filter(function (s) { return s !== ""; })
          : raw);
      }
    });
    return out;
  }

  function baseUrl() {
    var loc = global.location;
    if (!loc) return "";
    if (loc.origin && loc.origin !== "null") return loc.origin + loc.pathname;
    return String(loc.href).split(/[?#]/)[0]; // file:// pages
  }

  /** Full shareable URL: origin + pathname + ?encoded-state. */
  function buildShareUrl(stateObj) {
    var qs = encodeUrlState(stateObj);
    return baseUrl() + (qs ? "?" + qs : "");
  }

  /**
   * Write state into the address bar without reloading or adding a history
   * entry. Safe to call on every filter change.
   */
  function syncUrlState(stateObj) {
    var qs = encodeUrlState(stateObj);
    var loc = global.location;
    if (!global.history || typeof global.history.replaceState !== "function" || !loc) return;
    var next = loc.pathname + (qs ? "?" + qs : "");
    if (next === loc.pathname + loc.search) return;
    try { global.history.replaceState(global.history.state, "", next); } catch (e) { /* file:// in some browsers */ }
  }

  function legacyCopy(text) {
    var active = doc.activeElement;
    var ta = doc.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.setAttribute("aria-hidden", "true");
    ta.style.cssText = "position:fixed;top:0;left:-9999px;opacity:0;pointer-events:none;";
    doc.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    var ok = false;
    try { ok = doc.execCommand("copy"); } catch (e) { ok = false; }
    doc.body.removeChild(ta);
    if (active && typeof active.focus === "function") active.focus();
    return ok;
  }

  /**
   * Copy the share link for `stateObj` and confirm with a toast. Uses the
   * async Clipboard API where available (HTTPS, localhost) and a hidden
   * textarea otherwise. If both fail, the link is put in the address bar.
   * `triggerEl` (optional) gets data-copied="true" for 2s for styling.
   * Returns a Promise resolving to true on success.
   */
  function copyShareLink(stateObj, triggerEl) {
    var url = buildShareUrl(stateObj);

    function done(ok) {
      if (ok) {
        showToast("Share link copied to clipboard", "success");
        if (triggerEl && triggerEl.setAttribute) {
          triggerEl.setAttribute("data-copied", "true");
          setTimeout(function () { triggerEl.removeAttribute("data-copied"); }, 2000);
        }
      } else {
        syncUrlState(stateObj);
        showToast("Could not copy. The link is now in the address bar.", "error");
      }
      return ok;
    }

    var clip = global.navigator && global.navigator.clipboard;
    if (clip && typeof clip.writeText === "function" && global.isSecureContext !== false) {
      return clip.writeText(url).then(
        function () { return done(true); },
        function () { return done(legacyCopy(url)); }
      );
    }
    return Promise.resolve(done(legacyCopy(url)));
  }

  /* 4. Toast
     ======================================================================== */

  var TOAST_MS = 2600;
  var toastEl = null;
  var toastTimer = null;
  var toastAnnounce = null;

  function getToastRegion() {
    if (toastEl && doc.body.contains(toastEl)) return toastEl;
    toastEl = doc.querySelector(".suite-toast");
    if (!toastEl) {
      toastEl = doc.createElement("div");
      toastEl.className = "suite-toast no-print";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      toastEl.setAttribute("aria-atomic", "true");
      doc.body.appendChild(toastEl);
    }
    return toastEl;
  }

  /**
   * Show a short message bottom-right. kind: "info" (default), "success",
   * "warn" or "error". Reuses one polite live region; auto-hides after 2.6s.
   */
  function showToast(message, kind) {
    if (!doc || !doc.body) return;
    var el = getToastRegion();
    var k = /^(success|warn|error|info)$/.test(kind) ? kind : "info";

    clearTimeout(toastTimer);
    clearTimeout(toastAnnounce);

    // Clear, then set on the next tick so repeat messages are re-announced.
    el.textContent = "";
    el.className = "suite-toast no-print suite-toast--" + k;
    toastAnnounce = setTimeout(function () {
      el.textContent = String(message == null ? "" : message);
      el.classList.add("is-visible");
    }, 30);

    toastTimer = setTimeout(function () {
      el.classList.remove("is-visible");
    }, TOAST_MS);
  }

  /* 5. Dates & freshness
     ======================================================================== */

  /**
   * Parse "YYYY-MM-DD" (time part ignored) as local midnight. Avoids
   * new Date("2026-12-01"), which is UTC and shows the previous day west of
   * Greenwich. Accepts a Date too. Returns null for invalid input such as
   * 2026-02-30.
   */
  function parseIsoDate(isoStr) {
    if (isoStr instanceof Date) {
      return isNaN(isoStr.getTime()) ? null
        : new Date(isoStr.getFullYear(), isoStr.getMonth(), isoStr.getDate());
    }
    if (typeof isoStr !== "string") return null;
    var m = /^\s*(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(isoStr);
    if (!m) return null;
    var y = +m[1], mo = +m[2] - 1, d = +m[3];
    var date = new Date(y, mo, d);
    date.setFullYear(y); // years 0000-0099
    if (date.getFullYear() !== y || date.getMonth() !== mo || date.getDate() !== d) return null;
    return date;
  }

  function today(now) {
    var n = now instanceof Date && !isNaN(now.getTime()) ? now : new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  // Whole calendar days from a to b, immune to DST (23h/25h days).
  function dayDiff(a, b) {
    var ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    var ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((ub - ua) / MS_PER_DAY);
  }

  /** Days elapsed since isoDate (negative if it is in the future), or null. */
  function daysSince(isoDate, now) {
    var d = parseIsoDate(isoDate);
    return d ? dayDiff(d, today(now)) : null;
  }

  /** Days until isoDate: 0 today, negative if past, or null if invalid. */
  function daysUntil(isoDate, now) {
    var d = parseIsoDate(isoDate);
    return d ? dayDiff(today(now), d) : null;
  }

  /** True when isoDate is more than thresholdDays old. Invalid dates: false. */
  function isStale(isoDate, thresholdDays, now) {
    var limit = typeof thresholdDays === "number" && isFinite(thresholdDays) ? thresholdDays : 30;
    var days = daysSince(isoDate, now);
    return days !== null && days > limit;
  }

  /** "21 Dec 2026" from an ISO string or Date; "" if invalid. */
  function formatDate(isoOrDate) {
    var d = parseIsoDate(isoOrDate);
    return d ? d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear() : "";
  }

  /** Today's date as "21 Dec 2026", read from the clock at call time. */
  function formatToday(now) {
    return formatDate(today(now));
  }

  /** "Today", "Tomorrow", "In 28 days", "Yesterday", "14 days ago"; "" if invalid. */
  function formatCountdown(isoDate, now) {
    var n = daysUntil(isoDate, now);
    if (n === null) return "";
    if (n === 0) return "Today";
    if (n === 1) return "Tomorrow";
    if (n === -1) return "Yesterday";
    return n > 0 ? "In " + n + " days" : (-n) + " days ago";
  }

  /**
   * Badge HTML when isoDate is older than thresholdDays (default 30),
   * otherwise "". Safe to insert with innerHTML.
   */
  function formatFreshnessBadge(isoDate, thresholdDays, now) {
    if (!isStale(isoDate, thresholdDays, now)) return "";
    var days = daysSince(isoDate, now);
    var label = typeof isoDate === "string" ? isoDate : formatDate(isoDate);
    return '<span class="badge-stale" title="Last verified ' + escapeHtml(label) +
      " (" + days + 'd ago)">Verify freshness</span>';
  }

  /**
   * Companion to formatFreshnessBadge: a neutral "Verified 3 Dec 2026" pill
   * for dates within the threshold, the stale badge otherwise, "" if invalid.
   */
  function formatVerifiedPill(isoDate, thresholdDays, now) {
    if (!parseIsoDate(isoDate)) return "";
    if (isStale(isoDate, thresholdDays, now)) return formatFreshnessBadge(isoDate, thresholdDays, now);
    var days = daysSince(isoDate, now);
    var when = days <= 0 ? "today" : days === 1 ? "1d ago" : days + "d ago";
    return '<span class="badge-verified" title="Last verified ' + escapeHtml(formatDate(isoDate)) +
      " (" + when + ')">Verified ' + escapeHtml(formatDate(isoDate)) + "</span>";
  }

  /* 6. Print brief
     ======================================================================== */

  function summariseFilters(filters) {
    if (filters == null || filters === "") return "";
    if (typeof filters === "string") return filters;
    if (Array.isArray(filters)) {
      return filters.filter(function (f) { return !isEmpty(f); }).map(String).join(" · ");
    }
    if (isPlainObject(filters)) {
      return Object.keys(filters).filter(function (k) {
        return !isEmpty(filters[k]) && filters[k] !== "all";
      }).map(function (k) {
        var v = filters[k];
        return k + ": " + (Array.isArray(v) ? v.join(", ") : String(v));
      }).join(" · ");
    }
    return String(filters);
  }

  function el(tag, className, text) {
    var node = doc.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function printRoot() {
    return doc.querySelector(".page-shell") || doc.querySelector("main") || doc.body;
  }

  /**
   * Fill (or create) the print-only .print-brief-header, then open the print
   * dialog. All text is set with textContent.
   *
   * meta.kicker     small caps line above the title (e.g. "External Engine")
   * meta.title      brief title (defaults to document.title)
   * meta.subtitle   one-line description
   * meta.filters    string, array, or { label: value } of active filters
   * meta.scope      scope / caveat note
   * meta.source     attribution for the print-only .print-brief-footer
   * meta.print      false to update the header without opening the dialog
   *
   * Returns the header element.
   */
  function preparePrintHeader(meta) {
    var m = meta || {};
    var root = printRoot();

    var header = doc.querySelector(".print-brief-header");
    if (!header) {
      header = el("header", "print-brief-header");
      root.insertBefore(header, root.firstChild);
    }
    header.textContent = "";

    if (m.kicker) header.appendChild(el("p", "print-brief-kicker", m.kicker));
    header.appendChild(el("p", "print-brief-title", m.title || doc.title || ""));
    if (m.subtitle) header.appendChild(el("p", "print-brief-subtitle", m.subtitle));

    var dl = el("dl", "print-brief-meta");
    function row(label, value) {
      var wrap = el("div");
      wrap.appendChild(el("dt", null, label));
      wrap.appendChild(el("dd", null, value));
      dl.appendChild(wrap);
    }
    row("As of", formatToday());
    row("Filters", summariseFilters(m.filters) || "None (all records)");
    header.appendChild(dl);

    if (m.scope) header.appendChild(el("p", "print-brief-scope", m.scope));

    var footer = doc.querySelector(".print-brief-footer");
    if (m.source) {
      if (!footer) {
        footer = el("footer", "print-brief-footer");
        root.appendChild(footer);
      }
      footer.textContent = m.source + " · Printed " + formatToday();
    } else if (footer) {
      footer.textContent = "";
    }

    if (m.print !== false && typeof global.print === "function") {
      try { global.print(); } catch (e) { /* print blocked (sandboxed iframe) */ }
    }
    return header;
  }

  /* Public API
     ======================================================================== */

  global.SuiteUtils = {
    // CSV
    csvEscape: csvEscape,
    buildCsv: buildCsv,
    downloadCsv: downloadCsv,
    // URL state
    encodeUrlState: encodeUrlState,
    decodeUrlState: decodeUrlState,
    buildShareUrl: buildShareUrl,
    syncUrlState: syncUrlState,
    copyShareLink: copyShareLink,
    // Toast
    showToast: showToast,
    // Dates & freshness
    parseIsoDate: parseIsoDate,
    daysSince: daysSince,
    daysUntil: daysUntil,
    isStale: isStale,
    formatDate: formatDate,
    formatToday: formatToday,
    formatCountdown: formatCountdown,
    formatFreshnessBadge: formatFreshnessBadge,
    formatVerifiedPill: formatVerifiedPill,
    // Print
    preparePrintHeader: preparePrintHeader,
    // Misc
    escapeHtml: escapeHtml
  };
})(typeof window !== "undefined" ? window : this);
