window.G = window.G || {};

G.charts = (function () {
  const C = {
    series1: "#338ced",
    series2: "#e76624",
    red: "#eb6263",
    grid: "#2a303c",
    axis: "#454c5a",
    ink: "#e8eaef",
    ink2: "#9aa3b2",
    surface: "#161a22",
  };

  function niceTicks(min, max, count) {
    if (min === max) {
      max = min + 1;
    }
    const span = max - min;
    const step0 = span / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag;
    const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
    return ticks;
  }

  function compact(value) {
    const abs = Math.abs(value);
    const sign = value < 0 ? "−" : "";
    if (abs >= 1000) return `${sign}${(abs / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
    return `${sign}${Math.round(abs).toLocaleString("id-ID")}`;
  }

  function topRoundedBar(x, yTop, w, yBase) {
    const h = yBase - yTop;
    if (h <= 0.5) return "";
    const r = Math.min(4, h, w / 2);
    return `M${x},${yBase} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + w - r} Q${x + w},${yTop} ${x + w},${yTop + r} V${yBase} Z`;
  }

  function rightRoundedBar(xBase, y, xEnd, h) {
    const w = xEnd - xBase;
    if (w <= 0.5) return "";
    const r = Math.min(4, w, h / 2);
    return `M${xBase},${y} H${xEnd - r} Q${xEnd},${y} ${xEnd},${y + r} V${y + h - r} Q${xEnd},${y + h} ${xEnd - r},${y + h} H${xBase} Z`;
  }

  function setupTooltip(container) {
    container.style.position = "relative";
    let tip = container.querySelector(".chart-tip");
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "chart-tip";
      tip.setAttribute("role", "status");
      container.appendChild(tip);
    }
    return tip;
  }

  function showTip(container, tip, title, rows, x, y) {
    tip.textContent = "";
    const head = document.createElement("div");
    head.className = "chart-tip-title";
    head.textContent = title;
    tip.appendChild(head);
    rows.forEach((row) => {
      const line = document.createElement("div");
      line.className = "chart-tip-row";
      const key = document.createElement("span");
      key.className = "chart-tip-key";
      key.style.background = row.color;
      const value = document.createElement("strong");
      value.textContent = row.value;
      const name = document.createElement("span");
      name.className = "chart-tip-name";
      name.textContent = row.name;
      line.append(key, value, name);
      tip.appendChild(line);
    });
    tip.style.display = "block";
    const box = container.getBoundingClientRect();
    const tw = tip.offsetWidth;
    let left = x + 14;
    if (left + tw > box.width - 4) left = x - tw - 14;
    tip.style.left = `${Math.max(4, left)}px`;
    tip.style.top = `${Math.max(4, y - 10)}px`;
  }

  function hideTip(tip) {
    tip.style.display = "none";
  }

  function legend(items) {
    return `<div class="chart-legend">${items.map((item) =>
      `<span class="legend-item"><span class="legend-swatch ${item.shape === "line" ? "is-line" : ""}" style="background:${item.color}"></span>${G.util.esc(item.name)}</span>`).join("")}</div>`;
  }

  // Grouped columns: categories on X, one or two series.
  function columns(container, cfg) {
    const width = Math.max(320, container.clientWidth || 640);
    const height = cfg.height || 240;
    const pad = { l: 52, r: 12, t: 14, b: 30 };
    const plotW = width - pad.l - pad.r;
    const plotH = height - pad.t - pad.b;
    const maxV = Math.max(1, ...cfg.series.flatMap((s) => s.values));
    const ticks = niceTicks(0, maxV, 4);
    const top = ticks[ticks.length - 1];
    const y = (v) => pad.t + plotH - (v / top) * plotH;
    const band = plotW / Math.max(1, cfg.categories.length);
    const barW = Math.min(24, Math.max(3, (band - 8) / cfg.series.length - 2));
    const groupW = barW * cfg.series.length + 2 * (cfg.series.length - 1);
    let svg = `<svg width="${width}" height="${height}" role="img" aria-label="${G.util.esc(cfg.label)}">`;
    ticks.forEach((t) => {
      svg += `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${t === 0 ? C.axis : C.grid}" stroke-width="1"/>`;
      svg += `<text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end" class="axis-text">${compact(t)}</text>`;
    });
    const labelEvery = Math.ceil(cfg.categories.length / Math.max(1, Math.floor(plotW / 44)));
    cfg.categories.forEach((cat, i) => {
      const gx = pad.l + band * i + (band - groupW) / 2;
      cfg.series.forEach((s, j) => {
        const x = gx + j * (barW + 2);
        svg += `<path d="${topRoundedBar(x, y(s.values[i]), barW, y(0))}" fill="${s.color}" class="bar"/>`;
      });
      if (i % labelEvery === 0) svg += `<text x="${pad.l + band * i + band / 2}" y="${height - 10}" text-anchor="middle" class="axis-text">${G.util.esc(cfg.shortCategories ? cfg.shortCategories[i] : cat)}</text>`;
      svg += `<rect x="${pad.l + band * i}" y="${pad.t}" width="${band}" height="${plotH}" fill="transparent" class="hit" data-i="${i}" tabindex="0"/>`;
    });
    svg += "</svg>";
    container.innerHTML = (cfg.series.length > 1 ? legend(cfg.series.map((s) => ({ name: s.name, color: s.color }))) : "") + svg;
    const tip = setupTooltip(container);
    container.querySelectorAll(".hit").forEach((rect) => {
      const handler = (ev) => {
        const i = Number(rect.dataset.i);
        container.querySelectorAll(".hit").forEach((r) => r.classList.toggle("is-active", r === rect));
        const box = container.getBoundingClientRect();
        const px = ev.clientX ? ev.clientX - box.left : pad.l + band * i + band / 2;
        const py = ev.clientY ? ev.clientY - box.top : pad.t + 20;
        showTip(container, tip, cfg.categories[i], cfg.series.map((s) => ({ color: s.color, name: s.name, value: cfg.format(s.values[i]) })), px, py);
      };
      rect.addEventListener("pointermove", handler);
      rect.addEventListener("focus", handler);
      rect.addEventListener("pointerleave", () => hideTip(tip));
      rect.addEventListener("blur", () => hideTip(tip));
    });
  }

  // Single line with crosshair; optional zero reference line.
  function line(container, cfg) {
    const width = Math.max(320, container.clientWidth || 640);
    const height = cfg.height || 220;
    const pad = { l: 52, r: 70, t: 14, b: 30 };
    const plotW = width - pad.l - pad.r;
    const plotH = height - pad.t - pad.b;
    const values = cfg.values;
    const ticks = niceTicks(Math.min(0, ...values), Math.max(1, ...values), 4);
    const lo = ticks[0];
    const hi = ticks[ticks.length - 1];
    const x = (i) => pad.l + (values.length <= 1 ? plotW / 2 : (i / (values.length - 1)) * plotW);
    const y = (v) => pad.t + plotH - ((v - lo) / (hi - lo)) * plotH;
    let svg = `<svg width="${width}" height="${height}" role="img" aria-label="${G.util.esc(cfg.label)}">`;
    ticks.forEach((t) => {
      svg += `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${t === 0 ? C.axis : C.grid}" stroke-width="1"/>`;
      svg += `<text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end" class="axis-text">${compact(t)}</text>`;
    });
    const labelEvery = Math.ceil(values.length / Math.max(1, Math.floor(plotW / 44)));
    cfg.categories.forEach((cat, i) => {
      if (i % labelEvery === 0) svg += `<text x="${x(i)}" y="${height - 10}" text-anchor="middle" class="axis-text">${G.util.esc(cfg.shortCategories ? cfg.shortCategories[i] : cat)}</text>`;
    });
    const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
    if (values.length > 1) {
      svg += `<polygon points="${x(0)},${y(Math.max(lo, 0))} ${pts} ${x(values.length - 1)},${y(Math.max(lo, 0))}" fill="${cfg.color}" opacity="0.1"/>`;
    }
    svg += `<polyline points="${pts}" fill="none" stroke="${cfg.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const last = values.length - 1;
    if (last >= 0) {
      svg += `<circle cx="${x(last)}" cy="${y(values[last])}" r="4" fill="${cfg.color}" stroke="${C.surface}" stroke-width="2"/>`;
      svg += `<text x="${x(last) + 8}" y="${y(values[last]) + 4}" class="end-label">${G.util.esc(cfg.format(values[last]))}</text>`;
    }
    svg += `<line class="crosshair" x1="0" x2="0" y1="${pad.t}" y2="${pad.t + plotH}" stroke="${C.ink2}" stroke-width="1" style="display:none"/>`;
    svg += `<rect class="hit-area" x="${pad.l}" y="${pad.t}" width="${plotW}" height="${plotH}" fill="transparent" tabindex="0"/>`;
    svg += "</svg>";
    container.innerHTML = svg;
    const tip = setupTooltip(container);
    const area = container.querySelector(".hit-area");
    const cross = container.querySelector(".crosshair");
    const show = (i, py) => {
      cross.setAttribute("x1", x(i));
      cross.setAttribute("x2", x(i));
      cross.style.display = "block";
      showTip(container, tip, cfg.categories[i], [{ color: cfg.color, name: cfg.seriesName, value: cfg.format(values[i]) }], x(i), py);
    };
    area.addEventListener("pointermove", (ev) => {
      const box = container.getBoundingClientRect();
      const px = ev.clientX - box.left;
      const i = Math.round(((px - pad.l) / plotW) * (values.length - 1));
      show(Math.max(0, Math.min(values.length - 1, i)), ev.clientY - box.top);
    });
    area.addEventListener("focus", () => show(values.length - 1, pad.t + 20));
    const hide = () => {
      cross.style.display = "none";
      hideTip(tip);
    };
    area.addEventListener("pointerleave", hide);
    area.addEventListener("blur", hide);
  }

  // Horizontal bars, one series, value at the tip.
  function hbars(container, cfg) {
    const width = Math.max(300, container.clientWidth || 480);
    const rowH = 30;
    const pad = { l: Math.min(170, Math.round(width * 0.38)), r: width < 420 ? 74 : 90, t: 6, b: 6 };
    const height = pad.t + pad.b + rowH * cfg.rows.length;
    const maxV = Math.max(1, ...cfg.rows.map((r) => r.value));
    const plotW = width - pad.l - pad.r;
    let svg = `<svg width="${width}" height="${height}" role="img" aria-label="${G.util.esc(cfg.label)}">`;
    svg += `<line x1="${pad.l}" x2="${pad.l}" y1="${pad.t}" y2="${height - pad.b}" stroke="${C.axis}" stroke-width="1"/>`;
    cfg.rows.forEach((row, i) => {
      const yy = pad.t + i * rowH + (rowH - 16) / 2;
      const xEnd = pad.l + (row.value / maxV) * plotW;
      svg += `<text x="${pad.l - 10}" y="${yy + 12}" text-anchor="end" class="axis-text strong">${G.util.esc(row.label)}</text>`;
      svg += `<path d="${rightRoundedBar(pad.l, yy, xEnd, 16)}" fill="${cfg.color}"/>`;
      svg += `<text x="${xEnd + 8}" y="${yy + 12}" class="end-label">${G.util.esc(cfg.format(row.value))}</text>`;
    });
    svg += "</svg>";
    container.innerHTML = svg;
  }

  // Gold difference by minute. Positive = blue side ahead.
  function goldDiff(container, cfg) {
    const width = Math.max(320, container.clientWidth || 600);
    const height = cfg.height || 180;
    const pad = { l: 52, r: 16, t: 12, b: 26 };
    const plotW = width - pad.l - pad.r;
    const plotH = height - pad.t - pad.b;
    const values = cfg.values;
    const extent = Math.max(2000, ...values.map((v) => Math.abs(v)));
    const ticks = niceTicks(-extent, extent, 4);
    const lo = ticks[0];
    const hi = ticks[ticks.length - 1];
    const maxMin = Math.max(1, cfg.totalMinutes || values.length - 1);
    const x = (i) => pad.l + (i / maxMin) * plotW;
    const y = (v) => pad.t + plotH - ((v - lo) / (hi - lo)) * plotH;
    let svg = `<svg width="${width}" height="${height}" role="img" aria-label="Grafik selisih gold">`;
    ticks.forEach((t) => {
      svg += `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${t === 0 ? C.axis : C.grid}" stroke-width="1"/>`;
      svg += `<text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end" class="axis-text">${t === 0 ? "0" : (Math.abs(t) / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "k"}</text>`;
    });
    for (let m = 0; m <= maxMin; m += 5) {
      svg += `<text x="${x(m)}" y="${height - 8}" text-anchor="middle" class="axis-text">${m}'</text>`;
    }
    svg += `<text x="${pad.l + 6}" y="${pad.t + 12}" class="axis-text">${G.util.esc(cfg.blueName)} unggul</text>`;
    svg += `<text x="${pad.l + 6}" y="${pad.t + plotH - 6}" class="axis-text">${G.util.esc(cfg.redName)} unggul</text>`;
    if (values.length > 1) {
      const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
      svg += `<clipPath id="gd-top"><rect x="0" y="0" width="${width}" height="${y(0)}"/></clipPath>`;
      svg += `<clipPath id="gd-bot"><rect x="0" y="${y(0)}" width="${width}" height="${height}"/></clipPath>`;
      const poly = `${x(0)},${y(0)} ${pts} ${x(values.length - 1)},${y(0)}`;
      svg += `<polygon points="${poly}" fill="${C.series1}" opacity="0.14" clip-path="url(#gd-top)"/>`;
      svg += `<polygon points="${poly}" fill="${C.red}" opacity="0.14" clip-path="url(#gd-bot)"/>`;
      svg += `<polyline points="${pts}" fill="none" stroke="${C.series1}" stroke-width="2" stroke-linejoin="round" clip-path="url(#gd-top)"/>`;
      svg += `<polyline points="${pts}" fill="none" stroke="${C.red}" stroke-width="2" stroke-linejoin="round" clip-path="url(#gd-bot)"/>`;
      const last = values.length - 1;
      svg += `<circle cx="${x(last)}" cy="${y(values[last])}" r="4" fill="${values[last] >= 0 ? C.series1 : C.red}" stroke="${C.surface}" stroke-width="2"/>`;
    }
    svg += `<line class="crosshair" x1="0" x2="0" y1="${pad.t}" y2="${pad.t + plotH}" stroke="${C.ink2}" stroke-width="1" style="display:none"/>`;
    svg += `<rect class="hit-area" x="${pad.l}" y="${pad.t}" width="${plotW}" height="${plotH}" fill="transparent"/>`;
    svg += "</svg>";
    container.innerHTML = svg;
    const tip = setupTooltip(container);
    const area = container.querySelector(".hit-area");
    const cross = container.querySelector(".crosshair");
    area.addEventListener("pointermove", (ev) => {
      if (values.length < 2) return;
      const box = container.getBoundingClientRect();
      const i = Math.max(0, Math.min(values.length - 1, Math.round(((ev.clientX - box.left - pad.l) / plotW) * maxMin)));
      cross.setAttribute("x1", x(i));
      cross.setAttribute("x2", x(i));
      cross.style.display = "block";
      const v = values[i];
      showTip(container, tip, `Menit ${i}`, [{ color: v >= 0 ? C.series1 : C.red, name: v >= 0 ? cfg.blueName : cfg.redName, value: `+${Math.abs(v).toLocaleString("id-ID")} gold` }], x(i), ev.clientY - box.top);
    });
    area.addEventListener("pointerleave", () => {
      cross.style.display = "none";
      hideTip(tip);
    });
  }

  return { columns, line, hbars, goldDiff, COLORS: C };
})();
