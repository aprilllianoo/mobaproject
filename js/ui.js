window.G = window.G || {};

G.ui = (function () {
  const U = G.util;
  const D = G.data;
  const actions = {};
  const changes = {};
  const view = {
    screen: "menu",
    tab: "home",
    selectedTeam: null,
    newName: "",
    newDifficulty: "normal",
    settingsReturn: "menu",
  };

  function app() {
    return document.getElementById("app");
  }
  function on(name, fn) {
    actions[name] = fn;
  }
  function onChange(name, fn) {
    changes[name] = fn;
  }

  function luminance(hex) {
    const c = hex.replace("#", "");
    const rgb = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  function setTeamTheme(team) {
    const root = document.documentElement;
    const color = team ? team.color : "#3d6fd1";
    root.style.setProperty("--team", color);
    root.style.setProperty("--team-ink", luminance(color) > 0.35 ? "#0b0b0b" : "#ffffff");
  }

  function logo(team, size) {
    return `<img class="logo ${size || ""}" src="assets/logos/${team.logo}.webp" alt="Logo ${U.esc(team.name)}" loading="lazy">`;
  }
  function portrait(heroId, size) {
    const hero = G.draft.heroById[heroId];
    return `<img class="portrait ${size || ""}" src="assets/heroes/${heroId}.webp" alt="${U.esc(hero ? hero.name : heroId)}" title="${U.esc(hero ? hero.name : heroId)}" loading="lazy">`;
  }
  function teamChip(state, teamId, size) {
    if (!teamId) return `<span class="faint">Menunggu</span>`;
    const team = state.teams[teamId];
    return `<span class="team-chip">${logo(team, size || "sm")}<span>${U.esc(team.name)}</span></span>`;
  }
  function meter(value, max, color) {
    const pctValue = U.clamp((value / max) * 100, 0, 100);
    return `<span class="meter"><i style="width:${pctValue}%;${color ? `background:${color}` : ""}"></i></span>`;
  }

  // Modal & toast
  function modal(html, opts) {
    closeModal();
    const overlay = document.createElement("div");
    overlay.className = "overlay";
    overlay.id = "overlay";
    overlay.innerHTML = `<div class="modal ${opts && opts.wide ? "wide" : ""}" role="dialog" aria-modal="true">${html}</div>`;
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay && !(opts && opts.locked)) closeModal();
    });
    document.body.appendChild(overlay);
    const focusable = overlay.querySelector("button, select, input");
    if (focusable) focusable.focus();
    return overlay;
  }
  function closeModal() {
    const existing = document.getElementById("overlay");
    if (existing) existing.remove();
  }
  function toast(message, type) {
    let wrap = document.querySelector(".toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "toast-wrap";
      document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = `toast ${type || ""}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }
  function confirmBox(title, body, confirmLabel, action, data) {
    const attrs = Object.keys(data || {}).map((k) => `data-${k}="${U.esc(data[k])}"`).join(" ");
    modal(`<div class="modal-head"><h2>${U.esc(title)}</h2></div><p class="muted">${U.esc(body)}</p>
      <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-action="closeModal">Batal</button><button class="btn primary" data-action="${action}" ${attrs}>${U.esc(confirmLabel)}</button></div>`);
  }

  function render() {
    const state = G.state.get();
    if (view.screen === "hub" || view.screen === "match" || view.screen === "seasonEnd") {
      setTeamTheme(state ? state.teams[state.userTeamId] : null);
    } else if (view.screen === "newCareer" && view.selectedTeam) {
      setTeamTheme(D.TEAMS.find((t) => t.id === view.selectedTeam));
    } else {
      setTeamTheme(null);
    }
    const screens = { menu: renderMenu, newCareer: renderNewCareer, load: renderLoad, settings: renderSettings, hub: G.hub.render, match: G.matchui.render, seasonEnd: G.hub.renderSeasonEnd };
    app().innerHTML = (screens[view.screen] || renderMenu)();
    if (view.screen === "hub") G.hub.afterRender();
    if (view.screen === "match") G.matchui.afterRender();
    window.scrollTo(0, view.keepScroll ? window.scrollY : 0);
    view.keepScroll = false;
  }

  function go(screen, extra) {
    Object.assign(view, extra || {});
    view.screen = screen;
    closeModal();
    render();
  }

  // Main menu
  function renderMenu() {
    const saves = G.state.listSaves();
    const auto = saves.find((s) => s.slot === "auto" && s.summary);
    return `<div class="menu-screen">
      <section class="menu-left">
        <div class="menu-title">
          <div class="kicker">Prototype · Data MPL ID Season 18</div>
          <h1>MOBA Career Manager</h1>
          <p class="muted" style="margin-top:8px">Pimpin tim esports dari meja draft sampai laporan keuangan.</p>
        </div>
        <div class="menu-buttons">
          ${auto ? `<button class="menu-btn primary" data-action="loadSlot" data-slot="auto">
            <div><strong>Lanjutkan</strong><span>${U.esc(auto.summary.teamName)} · Season ${auto.summary.season} · Pekan ${auto.summary.week}</span></div><span class="muted">→</span></button>` : ""}
          <button class="menu-btn" data-action="goNewCareer"><div><strong>Career Mode</strong><span>Mulai karier baru dan pilih tim</span></div><span class="muted">→</span></button>
          <button class="menu-btn" data-action="goLoad"><div><strong>Load Career</strong><span>Muat karier yang tersimpan</span></div><span class="muted">→</span></button>
          <button class="menu-btn" data-action="goSettings"><div><strong>Settings</strong><span>Kecepatan simulasi, autosave, dan data</span></div><span class="muted">→</span></button>
        </div>
      </section>
      <section class="menu-right">
        <div class="logo-wall">${D.TEAMS.map((t) => `<img src="assets/logos/${t.logo}.webp" alt="${U.esc(t.name)}">`).join("")}</div>
        <p class="disclaimer">Game fan-made untuk percobaan, tidak berafiliasi dengan Moonton atau MPL. Nama tim dan pemain adalah plesetan. Kekuatan dan popularitas awal mengikuti hasil MPL ID Season 18.</p>
      </section>
    </div>`;
  }

  // New career
  function teamPreview(base) {
    const profile = D.PLACEMENT_PROFILE[base.place];
    return { rating: profile.rating, popularity: profile.popularity, cash: Math.round(profile.cash * G.state.DIFFICULTY[view.newDifficulty].cash), fans: profile.fans };
  }

  function renderNewCareer() {
    const teams = D.TEAMS.slice().sort((a, b) => a.place - b.place);
    const selected = teams.find((t) => t.id === view.selectedTeam);
    const ratings = teams.map((t) => D.PLACEMENT_PROFILE[t.place].rating);
    const minR = Math.min(...ratings) - 2;
    const maxR = Math.max(...ratings);
    const cards = teams.map((t) => {
      const p = teamPreview(t);
      return `<button class="team-card ${view.selectedTeam === t.id ? "on" : ""}" style="--card-color:${t.color}" data-action="selectTeam" data-team="${t.id}">
        <div class="top">${logo(t, "lg")}<div><strong>${U.esc(t.name)}</strong><div class="place">S18: ${t.place === 1 ? "Juara" : `Peringkat ${t.place}`} · RS ${t.record}</div></div></div>
        <div class="meter-row"><span>Kekuatan</span>${meter(p.rating - minR, maxR - minR, t.color)}<span class="num">${p.rating.toFixed(1)}</span></div>
        <div class="meter-row"><span>Popularitas</span>${meter(p.popularity, 100, t.color)}<span class="num">${p.popularity}</span></div>
        <div class="meter-row"><span>Saldo awal</span><span class="num" style="grid-column: span 2">${U.money(p.cash)}</span></div>
      </button>`;
    }).join("");

    let detail = `<div class="card detail-panel"><p class="muted">Pilih tim untuk melihat detail roster dan target manajemen.</p></div>`;
    if (selected) {
      const roster = D.ROSTERS[selected.id];
      const target = G.state.boardTarget(selected.place);
      const p = teamPreview(selected);
      detail = `<div class="card detail-panel stack">
        <div class="row">${logo(selected, "xl")}<div class="stack tight"><h2>${U.esc(selected.name)}</h2><span class="muted">${U.esc(selected.note)}</span><span class="small faint">Pelatih: ${U.esc(selected.coach)}</span></div></div>
        <div class="grid-2">
          <div class="tile"><div class="label">Fans</div><div class="value">${U.fans(p.fans)}</div></div>
          <div class="tile"><div class="label">Saldo awal</div><div class="value">${U.money(p.cash)}</div></div>
        </div>
        <div><h4>Target manajemen</h4><p style="margin-top:4px">${U.esc(target.text)}</p></div>
        <div><h4>Roster</h4>
          <table class="table" style="margin-top:6px"><tbody>${roster.map(([name, role, tier]) =>
            `<tr><td><strong>${U.esc(name)}</strong>${tier === "star" ? ' <span class="tag warn">Bintang</span>' : ""}</td><td class="muted">${D.ROLES[role].label}</td><td class="r faint">${tier === "sub" ? "Cadangan" : "Inti"}</td></tr>`).join("")}</tbody></table>
        </div>
        <button class="btn primary big" data-action="startCareer">Mulai karier bersama ${U.esc(selected.name)}</button>
      </div>`;
    }

    return `<div class="page">
      <div class="page-head">
        <div><h1>Career Mode</h1><p class="muted">Pilih tim untuk MPL Season 19. Kekuatan dan popularitas mengikuti klasemen akhir Season 18.</p></div>
        <button class="btn ghost" data-action="goMenu">Kembali</button>
      </div>
      <div class="card row wrap" style="margin-bottom:16px; gap:20px">
        <div class="field grow" style="max-width:320px"><label for="mgr-name">Nama manajer</label><input id="mgr-name" type="text" maxlength="24" placeholder="Misal: Coach Juan" value="${U.esc(view.newName)}" data-input="newName"></div>
        <div class="field"><label>Tingkat kesulitan</label><div class="seg">${Object.keys(G.state.DIFFICULTY).map((key) =>
          `<button class="${view.newDifficulty === key ? "on" : ""}" data-action="setDifficulty" data-value="${key}">${G.state.DIFFICULTY[key].label}</button>`).join("")}</div></div>
        <p class="small muted grow">Mudah: saldo awal +30%, lawan sedikit lebih lemah. Sulit: saldo awal −25%, lawan lebih kuat dan draft AI lebih tajam.</p>
      </div>
      <div class="team-select"><div class="team-grid">${cards}</div>${detail}</div>
    </div>`;
  }

  // Load
  function renderLoad() {
    const saves = G.state.listSaves();
    const rows = saves.map((save) => {
      const name = save.slot === "auto" ? "Autosave" : `Slot ${save.slot}`;
      if (save.empty) return `<tr><td><strong>${name}</strong></td><td colspan="3" class="faint">Kosong</td><td></td></tr>`;
      if (save.corrupt) return `<tr><td><strong>${name}</strong></td><td colspan="3" class="bad">Data rusak</td><td class="r"><button class="btn small danger" data-action="deleteSlot" data-slot="${save.slot}">Hapus</button></td></tr>`;
      const s = save.summary;
      return `<tr>
        <td><strong>${name}</strong></td>
        <td><span class="team-chip"><img class="logo sm" src="assets/logos/${s.logo}.webp" alt="">${U.esc(s.teamName)}</span><div class="small muted">${U.esc(s.managerName)}</div></td>
        <td>Season ${s.season} · ${s.phase === "seasonEnd" ? "Akhir musim" : `Pekan ${s.week}`}</td>
        <td class="num">${U.money(s.balance)}<div class="small faint">${s.savedAt ? new Date(s.savedAt).toLocaleString("id-ID") : ""}</div></td>
        <td class="r"><div class="row" style="justify-content:flex-end"><button class="btn small primary" data-action="loadSlot" data-slot="${save.slot}">Muat</button><button class="btn small ghost danger" data-action="deleteSlot" data-slot="${save.slot}">Hapus</button></div></td>
      </tr>`;
    }).join("");
    return `<div class="page">
      <div class="page-head"><div><h1>Load Career</h1><p class="muted">Simpanan tersimpan di browser ini. Pakai ekspor file untuk memindahkan ke perangkat lain.</p></div><button class="btn ghost" data-action="goMenu">Kembali</button></div>
      <div class="card flush table-wrap"><table class="table"><thead><tr><th>Slot</th><th>Tim</th><th>Progres</th><th>Saldo</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="card row between" style="margin-top:16px"><div><h3>Impor dari file</h3><p class="muted small">Muat file .json hasil "Ekspor ke file".</p></div><button class="btn" data-action="importFile">Pilih file</button></div>
    </div>`;
  }

  // Settings
  function renderSettings() {
    const s = G.state.settings();
    const seg = (key, options) => `<div class="seg">${options.map(([value, label]) => `<button class="${s[key] === value ? "on" : ""}" data-action="setSetting" data-key="${key}" data-value="${value}">${label}</button>`).join("")}</div>`;
    const toggle = (key) => seg(key, [[true, "Aktif"], [false, "Mati"]]).replace(/data-value="(true|false)"/g, 'data-value="$1" data-bool="1"');
    return `<div class="page" style="max-width:820px">
      <div class="page-head"><div><h1>Settings</h1><p class="muted">Pengaturan berlaku untuk semua karier di browser ini.</p></div><button class="btn ghost" data-action="settingsBack">Kembali</button></div>
      <div class="card stack">
        <div class="row between"><div><h3>Kecepatan simulasi pertandingan</h3><p class="muted small">Seberapa cepat jalannya game saat Anda menonton pertandingan.</p></div>${seg("simSpeed", [["normal", "Normal"], ["cepat", "Cepat"], ["instan", "Instan"]])}</div>
        <div class="row between"><div><h3>Tampilkan peluang menang</h3><p class="muted small">Persentase peluang sebelum seri dan setelah draft.</p></div>${toggle("showOdds")}</div>
        <div class="row between"><div><h3>Autosave</h3><p class="muted small">Simpan otomatis tiap akhir pekan dan setelah pertandingan.</p></div>${toggle("autosave")}</div>
      </div>
      <div class="card stack" style="margin-top:16px">
        <div class="row between"><div><h3>Hapus semua data</h3><p class="muted small">Menghapus semua simpanan dan pengaturan di browser ini.</p></div><button class="btn danger" data-action="askResetAll">Hapus data</button></div>
      </div>
      <div class="card stack" style="margin-top:16px">
        <h3>Tentang data</h3>
        <p class="muted small">${U.esc(D.S18_REFERENCE.note)} ${U.esc(D.S18_REFERENCE.topMeta)}</p>
        <p class="muted small">Klasemen S18: Team Liquid ID juara regular season (12-4), Bigetron by Vitality juara playoff setelah menang 4-3 atas NAVI. Nama tim dan pemain di game ini adalah plesetan.</p>
      </div>
    </div>`;
  }

  // Actions: menu & setup
  on("closeModal", () => closeModal());
  on("goMenu", () => go("menu"));
  on("goNewCareer", () => go("newCareer", { selectedTeam: null }));
  on("goLoad", () => go("load"));
  on("goSettings", () => go("settings", { settingsReturn: G.state.get() && view.screen === "hub" ? "hub" : "menu" }));
  on("settingsBack", () => go(view.settingsReturn === "hub" && G.state.get() ? "hub" : "menu"));
  on("selectTeam", (d) => {
    view.selectedTeam = d.team;
    view.keepScroll = true;
    render();
  });
  on("setDifficulty", (d) => {
    view.newDifficulty = d.value;
    view.keepScroll = true;
    render();
  });
  onChange("newName", (el) => {
    view.newName = el.value;
  });
  on("startCareer", () => {
    if (!view.selectedTeam) return;
    const name = (view.newName || "").trim() || "Manajer";
    G.state.newCareer({ managerName: name, teamId: view.selectedTeam, difficulty: view.newDifficulty });
    G.state.autosave();
    go("hub", { tab: "home" });
    toast(`Karier dimulai. Selamat datang di ${G.state.get().teams[view.selectedTeam].name}.`);
  });
  on("loadSlot", (d) => {
    try {
      const state = G.state.load(d.slot);
      if (!state) return toast("Slot kosong.", "error");
      go(state.phase === "seasonEnd" ? "seasonEnd" : "hub", { tab: "home" });
      toast("Karier dimuat.");
    } catch (err) {
      toast(err.message, "error");
    }
  });
  on("deleteSlot", (d) => confirmBox("Hapus simpanan?", `Simpanan ${d.slot === "auto" ? "autosave" : `slot ${d.slot}`} akan dihapus permanen.`, "Hapus", "confirmDeleteSlot", { slot: d.slot }));
  on("confirmDeleteSlot", (d) => {
    G.state.deleteSave(d.slot);
    go("load");
  });
  on("importFile", () => {
    const input = document.getElementById("import-input");
    input.value = "";
    input.click();
  });
  on("setSetting", (d) => {
    const value = d.bool ? d.value === "true" : d.value;
    G.state.saveSettings({ [d.key]: value });
    view.keepScroll = true;
    render();
  });
  on("askResetAll", () => confirmBox("Hapus semua data?", "Semua simpanan karier dan pengaturan akan dihapus. Tindakan ini tidak bisa dibatalkan.", "Hapus semua", "confirmResetAll"));
  on("confirmResetAll", () => {
    G.state.resetAll();
    G.state.set(null);
    go("menu");
    toast("Semua data dihapus.");
  });

  function bindGlobal() {
    document.addEventListener("click", (ev) => {
      const el = ev.target.closest("[data-action]");
      if (!el || el.disabled) return;
      const fn = actions[el.dataset.action];
      if (!fn) return;
      ev.preventDefault();
      try {
        fn(el.dataset, el, ev);
      } catch (err) {
        console.error(err);
        toast(err.message || String(err), "error");
      }
    });
    const changeHandler = (ev) => {
      const el = ev.target.closest("[data-change], [data-input]");
      if (!el) return;
      const name = ev.type === "input" ? el.dataset.input : el.dataset.change;
      const fn = changes[name];
      if (!fn) return;
      try {
        fn(el, ev);
      } catch (err) {
        console.error(err);
        toast(err.message || String(err), "error");
      }
    };
    document.addEventListener("change", changeHandler);
    document.addEventListener("input", changeHandler);
    document.getElementById("import-input").addEventListener("change", (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      file.text().then((text) => {
        try {
          const state = G.state.importJson(text);
          go(state.phase === "seasonEnd" ? "seasonEnd" : "hub", { tab: "home" });
          toast("Karier diimpor dari file.");
        } catch (err) {
          toast(err.message, "error");
        }
      });
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") closeModal();
      if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches('[role="button"][data-action]')) {
        ev.preventDefault();
        ev.target.click();
      }
    });
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (view.screen === "hub") G.hub.afterRender();
      }, 200);
    });
  }

  return { view, on, onChange, render, go, modal, closeModal, toast, confirmBox, logo, portrait, teamChip, meter, bindGlobal, setTeamTheme };
})();
