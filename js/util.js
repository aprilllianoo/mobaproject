window.G = window.G || {};

G.util = (function () {
  let rngState = 123456789;

  function seed(value) {
    rngState = value >>> 0 || 1;
  }
  function getSeed() {
    return rngState;
  }
  function rand() {
    rngState = (rngState + 0x6d2b79f5) >>> 0;
    let t = rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function randInt(min, max) {
    return Math.floor(rand() * (max - min + 1)) + min;
  }
  function randRange(min, max) {
    return rand() * (max - min) + min;
  }
  function pick(list) {
    return list[Math.floor(rand() * list.length)];
  }
  function gauss() {
    const u = Math.max(rand(), 1e-9);
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function weightedPick(items, weightOf) {
    const weights = items.map((item) => Math.max(0, weightOf(item)));
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) return items[0];
    let r = rand() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
  function round(value, digits) {
    const f = Math.pow(10, digits || 0);
    return Math.round(value * f) / f;
  }
  function sum(list, fn) {
    return list.reduce((acc, item) => acc + (fn ? fn(item) : item), 0);
  }
  function esc(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  // Money is stored in millions of rupiah (juta).
  function money(juta, opts) {
    const sign = juta < 0 ? "−" : (opts && opts.plus && juta > 0 ? "+" : "");
    const abs = Math.abs(juta);
    if (abs >= 1000) {
      return `${sign}Rp ${(abs / 1000).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} M`;
    }
    return `${sign}Rp ${Math.round(abs).toLocaleString("id-ID")} jt`;
  }
  function fans(millions) {
    if (millions >= 1) return `${millions.toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt`;
    return `${Math.round(millions * 1000).toLocaleString("id-ID")} rb`;
  }
  function pct(value, digits) {
    return `${(value * 100).toLocaleString("id-ID", { maximumFractionDigits: digits == null ? 0 : digits })}%`;
  }
  function stars(score, max) {
    const full = Math.round(clamp(score, 0, max));
    return "★".repeat(full) + "☆".repeat(max - full);
  }
  function uid(prefix) {
    return `${prefix}_${Math.floor(rand() * 1e9).toString(36)}${Date.now().toString(36).slice(-4)}`;
  }
  function deepCopy(value) {
    return JSON.parse(JSON.stringify(value));
  }
  function logistic(x) {
    return 1 / (1 + Math.exp(-x));
  }

  return {
    seed, getSeed, rand, randInt, randRange, pick, gauss, shuffle, weightedPick,
    clamp, round, sum, esc, money, fans, pct, stars, uid, deepCopy, logistic,
  };
})();
