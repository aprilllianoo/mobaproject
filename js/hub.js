window.G = window.G || {};

G.hub = (function () {
  const U = G.util;
  const D = G.data;
  const ui = G.ui;
  const view = ui.view;
  const TACTICS = {
    seimbang: { label: "Seimbang", desc: "Bonus kecil yang stabil, cocok untuk komposisi apa pun." },
    agresif: { label: "Agresif (early)", desc: "Invade dan rebut Turtle. Kuat dengan hero early game." },
    objektif: { label: "Kontrol objektif", desc: "Fokus Lord dan tower di mid game." },
    late: { label: "Scaling (late)", desc: "Main aman dan menang di team fight akhir. Kuat dengan hero late game." },
  };
  const TABS = [
    ["home", "Beranda"], ["squad", "Skuad & Taktik"], ["training", "Latihan"], ["schedule", "Jadwal & Hasil"],
    ["table", "Klasemen & Playoff"], ["meta", "Meta & Patch"], ["finance", "Keuangan"], ["sponsor", "Sponsor"], ["inbox", "Kotak Masuk"],
  ];
  const MSG_TYPES = { board: "Manajemen", patch: "Patch", sponsor: "Sponsor", match: "Pertandingan", media: "Media", player: "Pemain" };

  function S() {
    return G.state.get();
  }
  function userTeam(state) {
    return state.teams[state.userTeamId];
  }
  function opponentOf(state, match) {
    return match.home === state.userTeamId ? match.away : match.home;
  }

  function phaseLabel(state) {
    if (state.phase === "seasonEnd") return "Akhir musim";
    if (state.phase === "playoffs") return "Playoff";
    return "Regular season";
  }

  function nextUserMatch(state) {
    if (state.pendingMatchId) return state.matches[state.pendingMatchId];
    if (state.playoffsCreated) G.league.resolvePlayoffs(state);
    for (let i = state.slotIndex; i < state.slots.length; i++) {
      const match = state.slots[i].matchIds.map((id) => state.matches[id]).find((m) => !m.result && (m.home === state.userTeamId || m.away === state.userTeamId));
      if (match) return match;
    }
    return null;
  }

  function continueLabel(state) {
    if (state.phase === "seasonEnd") return "Evaluasi musim";
    if (state.pendingMatchId) return `Main vs ${state.teams[opponentOf(state, state.matches[state.pendingMatchId])].tag}`;
    const slot = state.slots[state.slotIndex];
    if (!slot) return state.playoffsCreated ? "Selesaikan musim" : "Mulai playoff";
    if (state.playoffsCreated) G.league.resolvePlayoffs(state);
    for (let i = state.slotIndex; i < state.slots.length && state.slots[i].week === slot.week; i++) {
      const match = state.slots[i].matchIds.map((id) => state.matches[id]).find((m) => !m.result && (m.home === state.userTeamId || m.away === state.userTeamId));
      if (match) return `Main vs ${state.teams[opponentOf(state, match)].tag}`;
    }
    return `Simulasikan pekan ${slot.week}`;
  }

  function unreadCount(state) {
    return state.inbox.filter((m) => !m.read).length;
  }

  function sidebar(state) {
    const team = userTeam(state);
    const unread = unreadCount(state);
    return `<nav class="sidebar" aria-label="Menu markas">
      <div class="brand">${ui.logo(team)}<div><strong>${U.esc(team.name)}</strong><div class="small muted">${U.esc(state.managerName)}</div></div></div>
      ${TABS.map(([id, label]) => `<button class="nav-item ${view.tab === id ? "on" : ""}" data-action="tab" data-tab="${id}"><span>${label}</span>${id === "inbox" && unread ? `<span class="badge">${unread}</span>` : ""}</button>`).join("")}
      <div class="nav-sep"></div>
      <button class="nav-item" data-action="openSave"><span>Simpan karier</span></button>
      <button class="nav-item" data-action="goSettings"><span>Settings</span></button>
      <button class="nav-item" data-action="askExit"><span>Menu utama</span></button>
    </nav>`;
  }

  function topbar(state) {
    const team = userTeam(state);
    return `<header class="topbar">
      <div class="info">
        <div class="kpi-inline"><span>Season ${state.season}</span><strong>${state.phase === "seasonEnd" ? "Selesai" : `Pekan ${state.week}`} · ${phaseLabel(state)}</strong></div>
        <div class="kpi-inline"><span>Patch</span><strong>${state.patch.version}</strong></div>
        <div class="kpi-inline"><span>Saldo</span><strong class="num ${state.finance.balance < 0 ? "bad" : ""}">${U.money(state.finance.balance)}</strong></div>
        <div class="kpi-inline"><span>Popularitas</span><strong class="num">${Math.round(team.popularity)}/100</strong></div>
        <div class="kpi-inline"><span>Fans</span><strong class="num">${U.fans(team.fans)}</strong></div>
        <div class="kpi-inline"><span>Kepercayaan manajemen</span><strong class="num ${state.board.confidence < 30 ? "bad" : ""}">${state.board.confidence}/100</strong></div>
      </div>
      <button class="btn primary" data-action="continue">${U.esc(continueLabel(state))}</button>
    </header>`;
  }

  function render() {
    const state = S();
    const fn = TAB_RENDER[view.tab] || TAB_RENDER.home;
    return `<div class="hub">${sidebar(state)}<div class="main">${topbar(state)}<main class="content">${fn(state)}</main></div></div>`;
  }

  // HOME
  function nextMatchCard(state) {
    const match = nextUserMatch(state);
    if (!match) {
      return `<div class="card"><div class="card-head"><h3>Pertandingan berikutnya</h3></div><p class="muted">${state.phase === "seasonEnd" ? "Musim sudah selesai." : state.phase === "playoffs" ? "Tim Anda sudah tidak bertanding di musim ini. Lanjutkan simulasi sampai Grand Final." : "Belum ada jadwal."}</p></div>`;
    }
    const oppId = opponentOf(state, match);
    const opp = state.teams[oppId];
    const team = userTeam(state);
    const settings = G.state.settings();
    let odds = "";
    if (settings.showOdds) {
      const p = G.match.winProbability(G.match.lineupPower(state, state.userTeamId), G.match.lineupPower(state, oppId));
      const sp = G.match.seriesProbability(p, match.bestOf);
      odds = `<div class="stack tight" style="margin-top:14px"><div class="row between small"><span>${U.esc(team.tag)} ${U.pct(sp)}</span><span class="muted">Peluang menang seri (perkiraan)</span><span>${U.pct(1 - sp)} ${U.esc(opp.tag)}</span></div>
        <div class="prob-bar"><i style="width:${sp * 100}%;background:var(--team)"></i><i style="width:${(1 - sp) * 100}%;background:#5b6475"></i></div></div>`;
    }
    const h2h = Object.values(state.matches).filter((m) => m.result && ((m.home === oppId && m.away === state.userTeamId) || (m.away === oppId && m.home === state.userTeamId)));
    return `<div class="card">
      <div class="card-head"><h3>Pertandingan berikutnya</h3><span class="tag">${U.esc(match.label)} · Bo${match.bestOf}</span></div>
      <div class="versus">
        <div class="side">${ui.logo(team, "lg")}<strong>${U.esc(team.name)}</strong><span class="small muted">Rating ${G.state.teamRating(state, team.id)}</span></div>
        <div class="vs">VS</div>
        <div class="side">${ui.logo(opp, "lg")}<strong>${U.esc(opp.name)}</strong><span class="small muted">Rating ${G.state.teamRating(state, oppId)} · S18 #${opp.lastSeason.place}</span></div>
      </div>
      ${odds}
      ${h2h.length ? `<p class="small muted" style="margin-top:10px">Pertemuan musim ini: ${h2h.map((m) => `${m.result.winner === state.userTeamId ? "Menang" : "Kalah"} ${m.home === state.userTeamId ? m.result.score.join("-") : m.result.score.slice().reverse().join("-")}`).join(", ")}</p>` : ""}
    </div>`;
  }

  function miniTable(state) {
    const table = G.league.standings(state);
    return `<div class="card flush"><div class="card-head" style="padding:16px 16px 0"><h3>Klasemen</h3><button class="btn small ghost" data-action="tab" data-tab="table">Lihat semua</button></div>
      <table class="table"><thead><tr><th>#</th><th>Tim</th><th class="r">M-K</th><th class="r">Selisih</th></tr></thead><tbody>
      ${table.map((row, i) => `<tr class="${row.teamId === state.userTeamId ? "me" : ""} ${i === 5 ? "cut" : ""}"><td class="num">${i + 1}</td><td>${ui.teamChip(state, row.teamId)}</td><td class="r num">${row.w}-${row.l}</td><td class="r num">${row.gw - row.gl > 0 ? "+" : ""}${row.gw - row.gl}</td></tr>`).join("")}
      </tbody></table></div>`;
  }

  function lastWeekCard(state) {
    const summary = state.lastWeekSummary;
    if (!summary) return `<div class="card"><h3>Pekan lalu</h3><p class="muted" style="margin-top:8px">Belum ada pekan yang selesai. Tekan tombol di kanan atas untuk mulai.</p></div>`;
    return `<div class="card"><div class="card-head"><h3>Hasil pekan ${summary.week}</h3>${summary.patch ? `<span class="tag warn">Patch ${summary.patch}</span>` : ""}</div>
      <div class="stack tight">${summary.results.map((r) => resultLine(state, r)).join("")}</div>
      <div class="row between small" style="margin-top:12px"><span class="muted">Arus kas pekan ini</span><strong class="num ${summary.finance.net >= 0 ? "good" : "bad"}">${U.money(summary.finance.net, { plus: true })}</strong></div></div>`;
  }

  function resultLine(state, r) {
    const me = r.home === state.userTeamId || r.away === state.userTeamId;
    const homeWin = r.winner === r.home;
    return `<div class="row between small" style="${me ? "font-weight:700" : ""}">
      <span class="team-chip" style="${homeWin ? "" : "opacity:.6"}">${ui.logo(state.teams[r.home], "sm")}${U.esc(state.teams[r.home].tag)}</span>
      <span class="num">${r.score[0]} - ${r.score[1]}</span>
      <span class="team-chip" style="${homeWin ? "opacity:.6" : ""}">${U.esc(state.teams[r.away].tag)}${ui.logo(state.teams[r.away], "sm")}</span></div>`;
  }

  function metaSnapshot(state) {
    const heroes = D.HEROES.slice().sort((a, b) => state.heroes[b.id].strength - state.heroes[a.id].strength).slice(0, 5);
    return `<div class="card"><div class="card-head"><h3>Meta patch ${state.patch.version}</h3><button class="btn small ghost" data-action="tab" data-tab="meta">Detail</button></div>
      <p class="small muted" style="margin-bottom:10px">${U.esc(G.patch.CURVE_LABEL[state.patch.meta])} sedang diuntungkan.</p>
      <div class="stack tight">${heroes.map((h) => `<div class="row">${ui.portrait(h.id, "sm")}<span class="grow">${h.name} <span class="faint small">${D.HERO_ROLES[h.role].label}</span></span><span class="tier ${G.patch.tierOf(state.heroes[h.id].strength)}">${G.patch.tierOf(state.heroes[h.id].strength)}</span></div>`).join("")}</div></div>`;
  }

  function inboxPreview(state) {
    const items = state.inbox.slice(0, 5);
    return `<div class="card flush"><div class="card-head" style="padding:16px 16px 0"><h3>Kotak masuk</h3><button class="btn small ghost" data-action="tab" data-tab="inbox">Semua</button></div>
      <div class="inbox-list">${items.map(inboxRow).join("") || `<p class="muted" style="padding:16px">Kosong.</p>`}</div></div>`;
  }

  function inboxRow(msg) {
    return `<div class="inbox-item ${msg.read ? "" : "unread"}" data-action="openMessage" data-id="${msg.id}" role="button" tabindex="0">
      <span class="tag">${MSG_TYPES[msg.type] || msg.type}</span><span class="title">${U.esc(msg.title)}</span><span class="small faint">S${msg.season} · P${msg.week}</span></div>`;
  }

  function renderHome(state) {
    const proj = G.finance.projection(state);
    const team = userTeam(state);
    return `<div class="tiles">
        <div class="tile"><div class="label">Saldo</div><div class="value ${state.finance.balance < 0 ? "bad" : ""}">${U.money(state.finance.balance)}</div><div class="delta muted">Proyeksi ${U.money(proj.net, { plus: true })} per pekan</div></div>
        <div class="tile"><div class="label">Target manajemen</div><div class="value" style="font-size:16px">${U.esc(state.board.target.text)}</div></div>
        <div class="tile"><div class="label">Popularitas</div><div class="value">${Math.round(team.popularity)}/100</div><div class="delta muted">${U.fans(team.fans)} fans</div></div>
        <div class="tile"><div class="label">Rating tim</div><div class="value">${G.state.teamRating(state, team.id)}</div><div class="delta muted">Taktik: ${TACTICS[state.tactic].label}</div></div>
      </div>
      <div class="grid-2">
        <div class="stack">${nextMatchCard(state)}${lastWeekCard(state)}${metaSnapshot(state)}</div>
        <div class="stack">${miniTable(state)}${inboxPreview(state)}</div>
      </div>`;
  }

  // SQUAD
  function attrCell(value) {
    return `<span class="attr ${value >= 85 ? "hi" : value < 70 ? "lo" : ""}">${Math.round(value)}</span>`;
  }
  function topHeroes(player, n) {
    return D.HEROES.slice().sort((a, b) => player.mastery[b.id] - player.mastery[a.id]).slice(0, n);
  }

  function renderSquad(state) {
    const team = userTeam(state);
    const players = team.playerIds.map((id) => state.players[id]);
    const lineupIds = new Set(Object.values(team.lineup));
    const slots = D.ROLE_ORDER.map((role) => {
      const current = state.players[team.lineup[role]];
      return `<div class="lineup-slot"><h4>${D.ROLES[role].label}</h4>
        <select data-change="lineup" data-role="${role}" aria-label="Pemain ${D.ROLES[role].label}">${players.map((p) =>
          `<option value="${p.id}" ${p.id === current.id ? "selected" : ""}>${U.esc(p.name)} (${D.ROLES[p.role].short}, ${Math.round(p.ovr)})</option>`).join("")}</select>
        <div class="small ${current.role !== role ? "warn" : "muted"}">${current.role !== role ? "Di luar posisi asli" : `OVR ${Math.round(current.ovr)} · Stamina ${Math.round(current.stamina)}`}</div>
        <div class="hero-chips">${topHeroes(current, 3).map((h) => ui.portrait(h.id, "sm")).join("")}</div></div>`;
    }).join("");
    const rows = players.sort((a, b) => D.ROLE_ORDER.indexOf(a.role) - D.ROLE_ORDER.indexOf(b.role) || b.ovr - a.ovr).map((p) => `
      <tr class="clickable" data-action="openPlayer" data-id="${p.id}">
        <td><strong>${U.esc(p.name)}</strong>${p.tier === "star" ? ' <span class="tag warn">Bintang</span>' : ""}${lineupIds.has(p.id) ? ' <span class="tag team">Inti</span>' : ""}</td>
        <td class="muted">${D.ROLES[p.role].short}</td><td class="num">${p.age}</td>
        <td class="num"><strong>${Math.round(p.ovr)}</strong></td>
        <td class="r">${attrCell(p.attrs.mek)}</td><td class="r">${attrCell(p.attrs.mak)}</td><td class="r">${attrCell(p.attrs.tw)}</td><td class="r">${attrCell(p.attrs.men)}</td>
        <td><div class="bar-cell">${ui.meter(p.morale, 100)}<span class="num small">${Math.round(p.morale)}</span></div></td>
        <td><div class="bar-cell">${ui.meter(p.stamina, 100, p.stamina < 45 ? "var(--bad)" : null)}<span class="num small">${Math.round(p.stamina)}</span></div></td>
        <td class="num ${p.form > 0 ? "good" : p.form < 0 ? "bad" : "muted"}">${p.form > 0 ? "+" : ""}${p.form}</td>
        <td><div class="hero-chips">${topHeroes(p, 3).map((h) => ui.portrait(h.id, "sm")).join("")}</div></td>
        <td class="r num">${U.money(p.salary)}</td><td class="c num">S${p.contractEnd}</td>
      </tr>`).join("");
    return `<div class="card"><div class="card-head"><h3>Lineup inti</h3><span class="small muted">Pemain di luar posisi asli bermain dengan mastery hero rendah.</span></div><div class="lineup-grid">${slots}</div></div>
      <div class="card"><div class="card-head"><h3>Taktik tim</h3></div>
        <div class="grid-2">${Object.keys(TACTICS).map((key) => `<button class="team-card ${state.tactic === key ? "on" : ""}" style="--card-color:var(--team)" data-action="setTactic" data-value="${key}"><strong>${TACTICS[key].label}</strong><span class="small muted">${TACTICS[key].desc}</span></button>`).join("")}</div>
        <p class="small muted" style="margin-top:10px">Meta patch ${state.patch.version}: ${G.patch.CURVE_LABEL[state.patch.meta]}. Hero dengan kurva yang sama dengan meta dapat bonus kecil.</p></div>
      <div class="card flush table-wrap"><table class="table"><thead><tr><th>Pemain</th><th>Posisi</th><th>Umur</th><th>OVR</th><th class="r">Mek</th><th class="r">Makro</th><th class="r">Team</th><th class="r">Mental</th><th>Morale</th><th>Stamina</th><th>Form</th><th>Hero andalan</th><th class="r">Gaji/bln</th><th class="c">Kontrak</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function playerModal(state, playerId) {
    const p = state.players[playerId];
    const heroes = D.HEROES.slice().sort((a, b) => p.mastery[b.id] - p.mastery[a.id]);
    const attr = (label, value) => `<div class="meter-row"><span>${label}</span>${ui.meter(value, 100)}<span class="num">${Math.round(value)}</span></div>`;
    const st = p.stats;
    const kda = st.deaths ? ((st.kills + st.assists) / st.deaths).toFixed(2) : (st.kills + st.assists).toFixed(1);
    ui.modal(`<div class="modal-head"><div><h2>${U.esc(p.name)}</h2><p class="muted">${D.ROLES[p.role].label} · ${p.age} tahun · ${U.esc(state.teams[p.teamId].name)}</p></div><button class="btn ghost small" data-action="closeModal">Tutup</button></div>
      <div class="grid-2">
        <div class="stack tight"><h4>Atribut</h4>${attr("Mekanik", p.attrs.mek)}${attr("Makro", p.attrs.mak)}${attr("Teamwork", p.attrs.tw)}${attr("Mental", p.attrs.men)}
          <div class="row small muted" style="margin-top:6px">OVR <strong class="num" style="color:var(--ink)">${p.ovr}</strong> · Potensi <strong class="num" style="color:var(--ink)">${p.potential}</strong></div>
          <h4 style="margin-top:12px">Musim ini</h4>
          <p class="small">${st.games} game · ${st.wins} menang · KDA ${st.kills}/${st.deaths}/${st.assists} (${kda}) · MVP ${st.mvp}x</p>
          <p class="small muted">Gaji ${U.money(p.salary)}/bulan · Kontrak sampai Season ${p.contractEnd}</p></div>
        <div class="stack tight"><h4>Mastery hero</h4>${heroes.map((h) => `<div class="row small">${ui.portrait(h.id, "sm")}<span style="width:70px">${h.name}</span>${ui.meter(p.mastery[h.id], 100)}<span class="num" style="width:28px;text-align:right">${Math.round(p.mastery[h.id])}</span></div>`).join("")}</div>
      </div>`, { wide: true });
  }

  // TRAINING
  function renderTraining(state) {
    const plan = state.training;
    const fac = state.finance.facility;
    const nextCost = D.FINANCE.facilityUpgradeCost[fac + 1];
    const team = userTeam(state);
    return `<div class="card"><div class="card-head"><h3>Fokus latihan pekan ini</h3><span class="small muted">Diterapkan di akhir setiap pekan</span></div>
        <div class="grid-3">${Object.keys(G.training.FOCUS).map((key) => `<button class="team-card ${plan.focus === key ? "on" : ""}" style="--card-color:var(--team)" data-action="setTraining" data-key="focus" data-value="${key}"><strong>${G.training.FOCUS[key].label}</strong><span class="small muted">${G.training.FOCUS[key].desc}</span></button>`).join("")}</div>
        ${plan.focus === "heropool" ? `<div class="field" style="margin-top:14px;max-width:320px"><label for="train-hero">Hero yang dilatih</label><select id="train-hero" data-change="trainHero"><option value="">Pilih hero</option>${D.HEROES.map((h) => `<option value="${h.id}" ${plan.heroId === h.id ? "selected" : ""}>${h.name} (${D.HERO_ROLES[h.role].label}, tier ${G.patch.tierOf(state.heroes[h.id].strength)})</option>`).join("")}</select></div>` : ""}
        <div class="row" style="margin-top:14px"><span class="small muted">Intensitas</span><div class="seg">${Object.keys(G.training.INTENSITY).map((key) => `<button class="${plan.intensity === key ? "on" : ""}" data-action="setTraining" data-key="intensity" data-value="${key}">${G.training.INTENSITY[key].label}</button>`).join("")}</div>
        <span class="small muted">Makin berat, makin cepat naik tapi stamina terkuras.</span></div></div>
      <div class="card row between"><div><h3>Fasilitas latihan level ${fac}</h3><p class="small muted">Pengali perkembangan ×${G.training.FACILITY_MULT[fac]} · biaya perawatan ${U.money(D.FINANCE.facilityUpkeep[fac])}/pekan</p></div>
        ${nextCost ? `<button class="btn" data-action="upgradeFacility">Upgrade ke level ${fac + 1} (${U.money(nextCost)})</button>` : `<span class="tag good">Level maksimal</span>`}</div>
      <div class="card flush table-wrap"><table class="table"><thead><tr><th>Pemain</th><th>Posisi</th><th>OVR</th><th>Potensi</th><th>Stamina</th><th>Morale</th></tr></thead><tbody>
        ${team.playerIds.map((id) => state.players[id]).map((p) => `<tr><td>${U.esc(p.name)}</td><td class="muted">${D.ROLES[p.role].short}</td><td class="num">${p.ovr}</td><td class="num">${p.potential}</td>
          <td><div class="bar-cell">${ui.meter(p.stamina, 100, p.stamina < 45 ? "var(--bad)" : null)}<span class="num small">${Math.round(p.stamina)}</span></div></td>
          <td><div class="bar-cell">${ui.meter(p.morale, 100)}<span class="num small">${Math.round(p.morale)}</span></div></td></tr>`).join("")}
      </tbody></table></div>`;
  }

  // SCHEDULE
  function heroList(ids) {
    return `<div class="hero-chips">${ids.map((id) => ui.portrait(id, "sm")).join("")}</div>`;
  }

  function matchDetailModal(state, matchId) {
    const m = state.matches[matchId];
    if (!m.result) return;
    ui.modal(`<div class="modal-head"><div><h2>${U.esc(state.teams[m.home].name)} ${m.result.score[0]} - ${m.result.score[1]} ${U.esc(state.teams[m.away].name)}</h2><p class="muted">${U.esc(m.label)} · Bo${m.bestOf}</p></div><button class="btn ghost small" data-action="closeModal">Tutup</button></div>
      ${m.result.games.map((g, i) => `<div class="card stack tight"><div class="row between"><strong>Game ${i + 1}</strong><span class="small muted">${g.duration} menit · ${g.kills.blue}-${g.kills.red} kill · MVP ${U.esc(state.players[g.mvp].name)}</span></div>
        ${["blue", "red"].map((side) => `<div class="row"><span class="side-pill ${side}"></span><span style="width:120px" class="${g.winner === g[side] ? "" : "muted"}"><strong>${U.esc(state.teams[g[side]].tag)}</strong>${g.winner === g[side] ? " · Menang" : ""}</span>${heroList(g.picks[side])}<span class="small faint">Ban:</span>${heroList(g.bans[side])}</div>`).join("")}</div>`).join("")}`, { wide: true });
  }

  function renderSchedule(state) {
    const mine = Object.values(state.matches).filter((m) => m.home === state.userTeamId || m.away === state.userTeamId).sort((a, b) => a.week - b.week || (a.round || 0) - (b.round || 0));
    const weeks = Array.from(new Set(Object.values(state.matches).map((m) => m.week))).sort((a, b) => a - b);
    const selWeek = view.scheduleWeek && weeks.includes(view.scheduleWeek) ? view.scheduleWeek : Math.min(state.week, weeks[weeks.length - 1]);
    const weekMatches = Object.values(state.matches).filter((m) => m.week === selWeek).sort((a, b) => (a.round || 0) - (b.round || 0));
    const row = (m) => {
      const opp = state.teams[opponentOf(state, m)];
      const won = m.result && m.result.winner === state.userTeamId;
      const score = m.result ? (m.home === state.userTeamId ? m.result.score : m.result.score.slice().reverse()).join(" - ") : "-";
      return `<tr class="${m.result ? "clickable" : ""}" ${m.result ? `data-action="openMatch" data-id="${m.id}"` : ""}><td class="muted">${U.esc(m.label)}</td><td>${opp ? ui.teamChip(state, opp.id) : '<span class="faint">Menunggu hasil</span>'}</td><td class="c">${m.home === state.userTeamId ? "Kandang" : "Tandang"}</td><td class="c num"><strong>${score}</strong></td><td class="c">${m.result ? `<span class="tag ${won ? "good" : "bad"}">${won ? "Menang" : "Kalah"}</span>` : ""}</td></tr>`;
    };
    return `<div class="grid-2" style="align-items:start">
      <div class="card flush"><div class="card-head" style="padding:16px 16px 0"><h3>Jadwal ${U.esc(userTeam(state).name)}</h3></div>
        <table class="table"><thead><tr><th>Waktu</th><th>Lawan</th><th class="c">Status</th><th class="c">Skor</th><th class="c">Hasil</th></tr></thead><tbody>${mine.map(row).join("")}</tbody></table></div>
      <div class="card flush"><div class="card-head" style="padding:16px 16px 0"><h3>Semua pertandingan</h3>
        <select data-change="scheduleWeek" aria-label="Pilih pekan">${weeks.map((w) => `<option value="${w}" ${w === selWeek ? "selected" : ""}>Pekan ${w}${w >= 10 ? " (playoff)" : ""}</option>`).join("")}</select></div>
        <table class="table"><tbody>${weekMatches.map((m) => `<tr class="${m.result ? "clickable" : ""} ${m.home === state.userTeamId || m.away === state.userTeamId ? "me" : ""}" ${m.result ? `data-action="openMatch" data-id="${m.id}"` : ""}>
          <td class="small muted">${U.esc(m.label)}</td><td>${ui.teamChip(state, m.home)}</td><td class="c num"><strong>${m.result ? m.result.score.join(" - ") : "vs"}</strong></td><td>${ui.teamChip(state, m.away)}</td></tr>`).join("")}</tbody></table></div>
    </div>`;
  }

  // TABLE & BRACKET
  function bracketMatch(state, key) {
    const m = state.matches[`S${state.season}_${key}`];
    if (!m) return "";
    const line = (teamId, idx) => {
      if (!teamId) return `<div class="bk-team"><span class="faint">Menunggu</span><span></span></div>`;
      const cls = m.result ? (m.result.winner === teamId ? "win" : "lose") : "";
      return `<div class="bk-team ${cls} ${teamId === state.userTeamId ? "me" : ""}">${ui.teamChip(state, teamId)}<span class="num">${m.result ? m.result.score[idx] : ""}</span></div>`;
    };
    return `<div class="bk-match ${m.result ? "clickable" : ""}" ${m.result ? `data-action="openMatch" data-id="${m.id}"` : ""}><div class="bk-head"><span>${U.esc(m.label)}</span><span>Bo${m.bestOf}</span></div>${line(m.home, 0)}${line(m.away, 1)}</div>`;
  }

  function renderTable(state) {
    const table = G.league.standings(state);
    const standings = `<div class="card flush table-wrap"><div class="card-head" style="padding:16px 16px 0"><h3>Klasemen regular season</h3><span class="small muted">6 besar lolos playoff · Bo3</span></div>
      <table class="table"><thead><tr><th>#</th><th>Tim</th><th class="r">Main</th><th class="r">Menang</th><th class="r">Kalah</th><th class="r">Game</th><th class="r">Selisih</th><th class="r">S18</th></tr></thead><tbody>
      ${table.map((row, i) => `<tr class="${row.teamId === state.userTeamId ? "me" : ""} ${i === 5 ? "cut" : ""}"><td class="num">${i + 1}</td><td>${ui.teamChip(state, row.teamId)}</td><td class="r num">${row.played}</td><td class="r num"><strong>${row.w}</strong></td><td class="r num">${row.l}</td><td class="r num">${row.gw}-${row.gl}</td><td class="r num">${row.gw - row.gl > 0 ? "+" : ""}${row.gw - row.gl}</td><td class="r num faint">#${state.teams[row.teamId].lastSeason.place}</td></tr>`).join("")}
      </tbody></table></div>`;
    let bracket = `<div class="card"><h3>Playoff</h3><p class="muted" style="margin-top:6px">Bracket muncul setelah regular season selesai (pekan 9). Format mengikuti MPL ID S18: 6 tim, upper dan lower bracket, Grand Final Bo7.</p></div>`;
    if (state.playoffsCreated) {
      G.league.resolvePlayoffs(state);
      bracket = `<div class="card"><div class="card-head"><h3>Bracket playoff</h3><span class="small muted">Unggulan: ${state.seeds.map((id, i) => `${i + 1}. ${state.teams[id].tag}`).join(" · ")}</span></div>
        <div class="bracket">
          <div class="bracket-col"><h4>Babak 1</h4>${bracketMatch(state, "R1A")}${bracketMatch(state, "R1B")}</div>
          <div class="bracket-col"><h4>Semifinal upper</h4>${bracketMatch(state, "UB1")}${bracketMatch(state, "UB2")}</div>
          <div class="bracket-col"><h4>Final upper / Semi lower</h4>${bracketMatch(state, "UF")}${bracketMatch(state, "LS")}</div>
          <div class="bracket-col"><h4>Final lower</h4>${bracketMatch(state, "LF")}</div>
          <div class="bracket-col"><h4>Grand Final</h4>${bracketMatch(state, "GF")}</div>
        </div></div>`;
    }
    return standings + bracket;
  }

  // META & PATCH
  function renderMeta(state) {
    const prev = state.patchHistory.length > 1 ? state.patchHistory[state.patchHistory.length - 2] : null;
    const games = Math.max(0, state.heroStats.__games || 0);
    const tiers = ["S", "A", "B", "C", "D"].map((tier) => {
      const heroes = D.HEROES.filter((h) => G.patch.tierOf(state.heroes[h.id].strength) === tier);
      return `<div class="row" style="align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)"><span class="tier ${tier}">${tier}</span><div class="row wrap grow">${heroes.map((h) => `<span class="row small" style="gap:6px">${ui.portrait(h.id)}${h.name}</span>`).join("") || '<span class="faint small">Tidak ada</span>'}</div></div>`;
    }).join("");
    const rows = D.HEROES.slice().sort((a, b) => state.heroes[b.id].strength - state.heroes[a.id].strength).map((h) => {
      const st = state.heroStats[h.id] || { picks: 0, bans: 0, wins: 0 };
      const ref = D.S18_REFERENCE.heroes[h.id];
      const strength = state.heroes[h.id].strength;
      const delta = prev ? strength - prev.strengths[h.id] : 0;

      return `<tr><td><span class="row" style="gap:8px">${ui.portrait(h.id, "sm")}<strong>${h.name}</strong></span></td><td class="muted">${D.HERO_ROLES[h.role].label}</td><td class="muted small">${G.patch.CURVE_LABEL[h.curve]}</td>
        <td class="c"><span class="tier ${G.patch.tierOf(strength)}">${G.patch.tierOf(strength)}</span></td>
        <td class="r num">${(strength * 100).toFixed(1)}</td><td class="r num ${delta > 0.0005 ? "good" : delta < -0.0005 ? "bad" : "faint"}">${Math.abs(delta) > 0.0005 ? `${delta > 0 ? "+" : "−"}${Math.abs(delta * 100).toFixed(1)}` : "0"}</td>
        <td class="r num">${st.picks}</td><td class="r num">${games ? U.pct(st.picks / games) : "-"}</td><td class="r num">${st.bans}</td><td class="r num">${games ? U.pct(st.bans / games) : "-"}</td><td class="r num">${st.picks ? U.pct(st.wins / st.picks) : "-"}</td>
        <td class="r num faint">${ref ? `${ref.picks}/${ref.bans}` : "-"}</td><td class="r num faint">${ref && ref.winRate != null ? `${ref.winRate}%` : "-"}</td></tr>`;
    }).join("");
    const patch = state.patch;
    return `<div class="grid-2" style="align-items:start">
        <div class="card stack"><div class="card-head" style="margin:0"><h3>Patch ${patch.version}</h3><span class="tag warn">Meta ${G.patch.CURVE_LABEL[patch.meta]}</span></div>
          <p class="msg-body small">${U.esc(G.patch.notesText(patch))}</p>
          <p class="small faint">Patch baru keluar di pekan ${G.patch.PATCH_WEEKS.join(", ")} dan di awal musim. Hero yang terlalu dominan cenderung di-nerf, yang jarang dipakai cenderung di-buff.</p></div>
        <div class="card"><h3>Tier list</h3>${tiers}</div>
      </div>
      <div class="card flush table-wrap"><div class="card-head" style="padding:16px 16px 0"><h3>Statistik hero musim ini</h3><span class="small muted">${games} game dimainkan · tiap game memakai 10 pick dan 4 ban dari 15 hero · kolom S18 = referensi MPL ID S18</span></div>
        <table class="table"><thead><tr><th>Hero</th><th>Role</th><th>Kurva</th><th class="c">Tier</th><th class="r">Kekuatan</th><th class="r">Δ patch</th><th class="r">Pick</th><th class="r">Pick %</th><th class="r">Ban</th><th class="r">Ban %</th><th class="r">Win rate</th><th class="r">S18 P/B</th><th class="r">S18 WR</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="card"><h3>Riwayat patch</h3><div class="stack tight" style="margin-top:10px">${state.patchHistory.slice().reverse().map((ph) => `<div class="row small"><strong style="width:60px">${ph.version}</strong><span class="muted">Season ${ph.season}, mulai pekan ${ph.week}</span><span class="tag">${G.patch.CURVE_LABEL[ph.meta]}</span></div>`).join("")}</div>
        <p class="small faint" style="margin-top:10px">${U.esc(D.S18_REFERENCE.note)}</p></div>`;
  }

  // FINANCE
  function renderFinance(state) {
    const seasons = Array.from(new Set(state.finance.ledger.map((e) => e.season).concat([state.season]))).sort((a, b) => b - a);
    const season = view.ledgerSeason && seasons.includes(view.ledgerSeason) ? view.ledgerSeason : state.season;
    const report = G.finance.seasonReport(state, season);
    const proj = G.finance.projection(state);
    const entries = state.finance.ledger.filter((e) => e.season === season);
    const incomeRows = Object.keys(D.INCOME_LABELS).filter((k) => report.income[k]).map((k) => `<tr><td>${D.INCOME_LABELS[k]}</td><td class="r num">${U.money(report.income[k])}</td></tr>`).join("");
    const expenseRows = Object.keys(G.finance.EXPENSE_LABELS).filter((k) => report.expense[k]).map((k) => `<tr><td>${G.finance.EXPENSE_LABELS[k]}</td><td class="r num">${U.money(report.expense[k])}</td></tr>`).join("");
    return `<div class="tiles">
        <div class="tile"><div class="label">Saldo kas</div><div class="value ${state.finance.balance < 0 ? "bad" : ""}">${U.money(state.finance.balance)}</div></div>
        <div class="tile"><div class="label">Pendapatan musim ${season}</div><div class="value">${U.money(report.totalIn)}</div></div>
        <div class="tile"><div class="label">Pengeluaran musim ${season}</div><div class="value">${U.money(report.totalOut)}</div></div>
        <div class="tile"><div class="label">Laba bersih musim ${season}</div><div class="value ${report.net >= 0 ? "good" : "bad"}">${U.money(report.net, { plus: true })}</div><div class="delta muted">Proyeksi pekan depan ${U.money(proj.net, { plus: true })}</div></div>
      </div>
      <div class="card row between wrap"><div class="row"><span class="small muted">Laporan musim</span><select data-change="ledgerSeason">${seasons.map((s) => `<option value="${s}" ${s === season ? "selected" : ""}>Season ${s}</option>`).join("")}</select></div>
        <div class="row"><span class="small muted">Anggaran marketing</span><div class="seg">${Object.keys(D.FINANCE.marketing).map((k) => `<button class="${state.finance.marketing === k ? "on" : ""}" data-action="setMarketing" data-value="${k}">${k[0].toUpperCase() + k.slice(1)} (${U.money(D.FINANCE.marketing[k])}/pkn)</button>`).join("")}</div></div></div>
      <div class="card"><div class="card-head"><h3>Pendapatan vs pengeluaran per pekan</h3></div>${entries.length ? `<div class="chart" id="chart-flow"></div>` : '<p class="muted">Grafik muncul setelah pekan pertama selesai.</p>'}</div>
      <div class="grid-2">
        <div class="card"><div class="card-head"><h3>Saldo kas</h3></div>${entries.length ? `<div class="chart" id="chart-balance"></div>` : '<p class="muted">Belum ada data.</p>'}</div>
        <div class="card"><div class="card-head"><h3>Komposisi pengeluaran</h3></div>${entries.length ? `<div class="chart" id="chart-expense"></div>` : '<p class="muted">Belum ada data.</p>'}</div>
      </div>
      <div class="grid-2" style="align-items:start">
        <div class="card"><div class="card-head"><h3>Laporan laba rugi · Season ${season}</h3><span class="small muted">${report.weeks} periode</span></div>
          <table class="table"><thead><tr><th>Pendapatan</th><th class="r">Jumlah</th></tr></thead><tbody>${incomeRows || '<tr><td class="faint" colspan="2">Belum ada</td></tr>'}</tbody><tfoot><tr><td>Total pendapatan</td><td class="r num">${U.money(report.totalIn)}</td></tr></tfoot></table>
          <table class="table" style="margin-top:12px"><thead><tr><th>Pengeluaran</th><th class="r">Jumlah</th></tr></thead><tbody>${expenseRows || '<tr><td class="faint" colspan="2">Belum ada</td></tr>'}</tbody><tfoot><tr><td>Total pengeluaran</td><td class="r num">${U.money(report.totalOut)}</td></tr></tfoot></table>
          <table class="table" style="margin-top:12px"><tbody><tr><td>Saldo awal musim</td><td class="r num">${U.money(report.start)}</td></tr><tr><td><strong>Laba (rugi) bersih</strong></td><td class="r num ${report.net >= 0 ? "good" : "bad"}"><strong>${U.money(report.net, { plus: true })}</strong></td></tr><tr><td>Saldo akhir</td><td class="r num">${U.money(report.end)}</td></tr></tbody></table></div>
        <div class="card"><div class="card-head"><h3>Komposisi pendapatan</h3></div>${entries.length ? `<div class="chart" id="chart-income"></div>` : '<p class="muted">Belum ada data.</p>'}
          <h4 style="margin-top:16px">Proyeksi per pekan</h4>
          <table class="table"><tbody>${Object.keys(proj.income).map((k) => `<tr><td>${D.INCOME_LABELS[k]}</td><td class="r num good">${U.money(proj.income[k], { plus: true })}</td></tr>`).join("")}
          ${Object.keys(proj.expense).map((k) => `<tr><td>${G.finance.EXPENSE_LABELS[k]}</td><td class="r num">${U.money(-proj.expense[k])}</td></tr>`).join("")}</tbody>
          <tfoot><tr><td>Bersih</td><td class="r num ${proj.net >= 0 ? "good" : "bad"}">${U.money(proj.net, { plus: true })}</td></tr></tfoot></table></div>
      </div>
      <div class="card flush table-wrap"><div class="card-head" style="padding:16px 16px 0"><h3>Buku kas · Season ${season}</h3></div>
        <table class="table"><thead><tr><th>Periode</th><th class="r">Pendapatan</th><th class="r">Pengeluaran</th><th class="r">Bersih</th><th class="r">Saldo</th></tr></thead><tbody>
        ${entries.map((e) => `<tr><td>${U.esc(e.label)}</td><td class="r num">${U.money(e.totalIn)}</td><td class="r num">${U.money(e.totalOut)}</td><td class="r num ${e.net >= 0 ? "good" : "bad"}">${U.money(e.net, { plus: true })}</td><td class="r num">${U.money(e.balance)}</td></tr>`).join("") || '<tr><td colspan="5" class="faint">Belum ada transaksi.</td></tr>'}
        </tbody></table></div>`;
  }

  function drawFinanceCharts(state) {
    const season = view.ledgerSeason || state.season;
    const entries = state.finance.ledger.filter((e) => e.season === season);
    if (!entries.length) return;
    const C = G.charts.COLORS;
    const cats = entries.map((e) => e.label);
    const short = entries.map((e) => e.label.replace("Pekan ", "P").replace("Akhir musim", "Akhir"));
    const flow = document.getElementById("chart-flow");
    if (flow) G.charts.columns(flow, {
      label: "Pendapatan dan pengeluaran per pekan", categories: cats, shortCategories: short, format: (v) => U.money(v),
      series: [{ name: "Pendapatan", color: C.series1, values: entries.map((e) => e.totalIn) }, { name: "Pengeluaran", color: C.series2, values: entries.map((e) => e.totalOut) }],
    });
    const bal = document.getElementById("chart-balance");
    if (bal) G.charts.line(bal, { label: "Saldo kas", categories: cats, shortCategories: short, values: entries.map((e) => e.balance), color: C.series1, seriesName: "Saldo", format: (v) => U.money(v) });
    const report = G.finance.seasonReport(state, season);
    const exp = document.getElementById("chart-expense");
    if (exp) G.charts.hbars(exp, { label: "Komposisi pengeluaran", color: C.series2, format: (v) => U.money(v),
      rows: Object.keys(report.expense).map((k) => ({ label: G.finance.EXPENSE_LABELS[k] || k, value: report.expense[k] })).sort((a, b) => b.value - a.value) });
    const inc = document.getElementById("chart-income");
    if (inc) G.charts.hbars(inc, { label: "Komposisi pendapatan", color: C.series1, format: (v) => U.money(v),
      rows: Object.keys(report.income).map((k) => ({ label: D.INCOME_LABELS[k] || k, value: report.income[k] })).sort((a, b) => b.value - a.value) });
  }

  // SPONSOR
  function renderSponsor(state) {
    const usage = G.finance.slotUsage(state);
    const team = userTeam(state);
    const active = state.finance.sponsors.map((s) => `<tr><td><strong>${U.esc(s.brand)}</strong><div class="small muted">${U.esc(s.industry)}</div></td><td><span class="tag">${s.slot}</span></td><td class="r num">${U.money(s.weekly)}</td>
      <td class="small">Menang seri ${U.money(s.winBonus)} · Playoff ${U.money(s.playoffBonus)} · Juara ${U.money(s.titleBonus)}</td><td class="r num">${Math.max(0, s.endAbs - state.absWeek + 1)} pekan</td>
      <td class="r"><button class="btn small ghost danger" data-action="askEndSponsor" data-id="${s.id}">Akhiri</button></td></tr>`).join("");
    const offers = state.finance.offers.map((o) => `<div class="card stack tight"><div class="row between"><div><strong>${U.esc(o.brand)}</strong> <span class="tag">${o.slot}</span><div class="small muted">${U.esc(o.industry)}</div></div><strong class="num">${U.money(o.weekly)}/pekan</strong></div>
      <p class="small">Durasi ${o.duration} pekan · Bonus menang seri ${U.money(o.winBonus)} · Lolos playoff ${U.money(o.playoffBonus)} · Juara ${U.money(o.titleBonus)}</p>
      <p class="small faint">Berlaku sampai pekan ${state.week + Math.max(0, o.expiresAbs - state.absWeek)}</p>
      <div class="row"><button class="btn small primary" data-action="acceptOffer" data-id="${o.id}">Terima</button><button class="btn small ghost" data-action="rejectOffer" data-id="${o.id}">Tolak</button></div></div>`).join("");
    return `<div class="tiles">${Object.keys(D.SPONSOR_SLOTS).map((slot) => `<div class="tile"><div class="label">Slot ${slot}</div><div class="value">${usage[slot]}/${D.SPONSOR_SLOTS[slot]}</div></div>`).join("")}
        <div class="tile"><div class="label">Total sponsor per pekan</div><div class="value">${U.money(U.sum(state.finance.sponsors, (s) => s.weekly))}</div><div class="delta muted">Popularitas ${Math.round(team.popularity)} menentukan tawaran</div></div></div>
      <div class="card flush table-wrap"><div class="card-head" style="padding:16px 16px 0"><h3>Kontrak aktif</h3><span class="small muted">Mengakhiri kontrak lebih awal kena penalti 2× nilai pekanan</span></div>
        <table class="table"><thead><tr><th>Brand</th><th>Slot</th><th class="r">Per pekan</th><th>Bonus</th><th class="r">Sisa</th><th></th></tr></thead><tbody>${active || '<tr><td colspan="6" class="faint">Belum ada sponsor aktif.</td></tr>'}</tbody></table></div>
      <div><h3 style="margin-bottom:10px">Tawaran masuk</h3>${offers ? `<div class="grid-3">${offers}</div>` : '<div class="card"><p class="muted">Belum ada tawaran. Tawaran baru datang di akhir pekan, lebih sering saat ada slot kosong dan popularitas tinggi.</p></div>'}</div>`;
  }

  // INBOX
  function renderInbox(state) {
    return `<div class="card flush"><div class="card-head" style="padding:16px 16px 0"><h3>Kotak masuk</h3><button class="btn small ghost" data-action="markAllRead">Tandai semua dibaca</button></div>
      <div class="inbox-list">${state.inbox.map(inboxRow).join("") || '<p class="muted" style="padding:16px">Kosong.</p>'}</div></div>`;
  }

  function messageModal(state, id) {
    const msg = state.inbox.find((m) => m.id === id);
    if (!msg) return;
    msg.read = true;
    const offer = msg.offerId ? state.finance.offers.find((o) => o.id === msg.offerId) : null;
    ui.modal(`<div class="modal-head"><div><span class="tag">${MSG_TYPES[msg.type] || msg.type}</span><h2 style="margin-top:8px">${U.esc(msg.title)}</h2><p class="small faint">Season ${msg.season} · Pekan ${msg.week}</p></div><button class="btn ghost small" data-action="closeModalRefresh">Tutup</button></div>
      <p class="msg-body">${U.esc(msg.body)}</p>
      ${offer ? `<div class="row"><button class="btn primary" data-action="acceptOffer" data-id="${offer.id}">Terima tawaran</button><button class="btn ghost" data-action="rejectOffer" data-id="${offer.id}">Tolak</button></div>` : msg.offerId ? '<p class="small faint">Tawaran ini sudah tidak berlaku.</p>' : ""}`);
  }

  // Week summary & season end
  function weekSummaryModal(state, summary) {
    const user = summary.results.filter((r) => r.home === state.userTeamId || r.away === state.userTeamId);
    ui.modal(`<div class="modal-head"><div><h2>Pekan ${summary.week} selesai</h2><p class="muted">Season ${state.season} · ${phaseLabel(state)}</p></div><button class="btn ghost small" data-action="closeModal">Tutup</button></div>
      ${summary.results.length ? `<div class="card stack tight"><h4>Hasil</h4>${summary.results.map((r) => resultLine(state, r)).join("")}</div>` : ""}
      <div class="grid-2">
        <div class="tile"><div class="label">Arus kas pekan ini</div><div class="value ${summary.finance.net >= 0 ? "good" : "bad"}">${U.money(summary.finance.net, { plus: true })}</div><div class="delta muted">Masuk ${U.money(summary.finance.totalIn)} · Keluar ${U.money(summary.finance.totalOut)}</div></div>
        <div class="tile"><div class="label">Saldo</div><div class="value">${U.money(summary.balance)}</div><div class="delta muted">Popularitas ${Math.round(summary.popularity)}/100</div></div>
      </div>
      ${summary.patch ? `<p><span class="tag warn">Patch ${summary.patch}</span> <span class="muted">Patch baru dirilis. Cek tab Meta & Patch untuk perubahan hero.</span></p>` : ""}
      ${user.length === 0 && state.phase !== "seasonEnd" ? '<p class="small muted">Tim Anda tidak bertanding pekan ini.</p>' : ""}
      <div class="row" style="justify-content:flex-end">${unreadCount(state) ? `<button class="btn ghost" data-action="tabFromModal" data-tab="inbox">Kotak masuk (${unreadCount(state)})</button>` : ""}<button class="btn primary" data-action="closeModal">Lanjut</button></div>`);
  }

  function renderSeasonEnd() {
    const state = S();
    const h = state.seasonHistory[state.seasonHistory.length - 1];
    const report = G.finance.seasonReport(state, h.season);
    const order = Object.keys(h.places).sort((a, b) => h.places[a] - h.places[b]);
    const champ = state.teams[h.champion];
    return `<div class="page">
      <div class="page-head"><div><h1>Akhir Season ${h.season}</h1><p class="muted">Evaluasi manajemen untuk ${U.esc(userTeam(state).name)}</p></div><div class="row"><button class="btn ghost" data-action="tab" data-tab="home">Ke markas</button><button class="btn ghost" data-action="askExit">Menu utama</button></div></div>
      <div class="grid-2" style="align-items:start">
        <div class="card stack">
          <div class="row">${ui.logo(champ, "xl")}<div><h4>Juara Season ${h.season}</h4><h2 style="margin-top:6px">${U.esc(champ.name)}</h2></div></div>
          <table class="table"><thead><tr><th>Posisi</th><th>Tim</th><th class="r">Hadiah</th></tr></thead><tbody>${order.map((id) => `<tr class="${id === state.userTeamId ? "me" : ""}"><td class="num">#${h.places[id]}</td><td>${ui.teamChip(state, id)}</td><td class="r num">${U.money(D.FINANCE.prizeByPlace[h.places[id]])}</td></tr>`).join("")}</tbody></table>
        </div>
        <div class="stack">
          <div class="card stack tight"><h3>Evaluasi manajemen</h3>
            <p>Target: ${U.esc(h.target)}</p>
            <p>Hasil: posisi <strong>#${h.place}</strong> · regular season ${h.record}</p>
            <p class="${h.met ? "good" : "bad"}"><strong>${h.met ? "Target tercapai" : "Target tidak tercapai"}</strong></p>
            <p class="muted">Kepercayaan manajemen: ${state.board.confidence}/100${state.board.confidence < 20 ? ". Manajemen mulai meragukan Anda. Musim depan harus lebih baik." : ""}</p></div>
          <div class="card stack tight"><h3>Ringkasan keuangan</h3>
            <div class="row between"><span class="muted">Pendapatan</span><strong class="num">${U.money(report.totalIn)}</strong></div>
            <div class="row between"><span class="muted">Pengeluaran</span><strong class="num">${U.money(report.totalOut)}</strong></div>
            <div class="row between"><span class="muted">Laba bersih</span><strong class="num ${report.net >= 0 ? "good" : "bad"}">${U.money(report.net, { plus: true })}</strong></div>
            <div class="row between"><span class="muted">Saldo akhir</span><strong class="num">${U.money(state.finance.balance)}</strong></div>
            <button class="btn ghost small" data-action="tab" data-tab="finance">Lihat laporan lengkap</button></div>
          <button class="btn primary big" data-action="nextSeason">Mulai Season ${h.season + 1}</button>
        </div>
      </div>
    </div>`;
  }

  const TAB_RENDER = { home: renderHome, squad: renderSquad, training: renderTraining, schedule: renderSchedule, table: renderTable, meta: renderMeta, finance: renderFinance, sponsor: renderSponsor, inbox: renderInbox };

  function afterRender() {
    const state = S();
    if (view.tab === "finance") drawFinanceCharts(state);
  }

  function refresh(keepScroll) {
    view.keepScroll = keepScroll !== false;
    ui.render();
  }

  // Actions
  ui.on("tab", (d) => {
    const state = S();
    view.tab = d.tab;
    view.screen = "hub";
    if (state && state.phase === "seasonEnd" && d.tab === "home" && ui.view.screen === "seasonEnd") view.screen = "hub";
    ui.render();
  });
  ui.on("tabFromModal", (d) => {
    ui.closeModal();
    view.tab = d.tab;
    view.screen = "hub";
    ui.render();
  });
  ui.on("closeModalRefresh", () => {
    ui.closeModal();
    refresh();
  });
  ui.on("continue", () => {
    const state = S();
    if (state.phase === "seasonEnd") return ui.go("seasonEnd");
    if (state.pendingMatchId) return G.matchui.open(state.pendingMatchId);
    const result = G.league.advance(state);
    handleAdvance(result);
  });

  function handleAdvance(result) {
    const state = S();
    if (result.type === "userMatch") {
      G.matchui.open(result.matchId);
      return;
    }
    G.state.autosave();
    if (result.type === "seasonEnd") {
      ui.go("seasonEnd");
      return;
    }
    view.screen = "hub";
    refresh(false);
    if (result.type === "weekEnd") weekSummaryModal(state, result.summary);
  }

  ui.on("openSave", () => {
    const saves = G.state.listSaves().filter((s) => s.slot !== "auto");
    ui.modal(`<div class="modal-head"><div><h2>Simpan karier</h2><p class="muted">Pilih slot. Slot yang terisi akan ditimpa.</p></div><button class="btn ghost small" data-action="closeModal">Tutup</button></div>
      <div class="stack tight">${saves.map((s) => `<div class="row between card" style="padding:12px"><div><strong>Slot ${s.slot}</strong><div class="small muted">${s.summary ? `${U.esc(s.summary.teamName)} · Season ${s.summary.season} · Pekan ${s.summary.week}` : "Kosong"}</div></div><button class="btn small primary" data-action="saveSlot" data-slot="${s.slot}">Simpan di sini</button></div>`).join("")}</div>
      <div class="row between"><span class="small muted">Atau unduh sebagai file untuk dipindah ke perangkat lain.</span><button class="btn" data-action="exportFile">Ekspor ke file</button></div>`);
  });
  ui.on("saveSlot", (d) => {
    if (G.state.save(d.slot)) {
      ui.closeModal();
      ui.toast(`Tersimpan di slot ${d.slot}.`);
    } else {
      ui.toast("Gagal menyimpan. Penyimpanan browser mungkin penuh.", "error");
    }
  });
  ui.on("exportFile", () => {
    const state = S();
    const blob = new Blob([G.state.exportJson()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `karier-${state.teams[state.userTeamId].tag.toLowerCase()}-s${state.season}-p${state.week}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  });
  ui.on("askExit", () => ui.confirmBox("Kembali ke menu utama?", "Progres sejak autosave atau simpanan terakhir akan hilang jika belum disimpan.", "Ke menu utama", "confirmExit"));
  ui.on("confirmExit", () => {
    G.state.autosave();
    ui.go("menu");
  });
  ui.on("openPlayer", (d) => playerModal(S(), d.id));
  ui.on("openMatch", (d) => matchDetailModal(S(), d.id));
  ui.on("openMessage", (d) => messageModal(S(), d.id));
  ui.on("markAllRead", () => {
    S().inbox.forEach((m) => {
      m.read = true;
    });
    refresh();
  });
  ui.on("setTactic", (d) => {
    S().tactic = d.value;
    refresh();
  });
  ui.on("setTraining", (d) => {
    S().training[d.key] = d.value;
    refresh();
  });
  ui.onChange("trainHero", (el) => {
    S().training.heroId = el.value || null;
  });
  ui.on("upgradeFacility", () => {
    const cost = G.finance.upgradeFacility(S());
    ui.toast(`Fasilitas di-upgrade. Biaya ${U.money(cost)} dicatat di buku kas pekan ini.`);
    refresh();
  });
  ui.onChange("lineup", (el) => {
    const state = S();
    const team = userTeam(state);
    const role = el.dataset.role;
    const newId = el.value;
    const otherRole = Object.keys(team.lineup).find((r) => team.lineup[r] === newId);
    if (otherRole && otherRole !== role) team.lineup[otherRole] = team.lineup[role];
    team.lineup[role] = newId;
    refresh();
  });
  ui.onChange("scheduleWeek", (el) => {
    view.scheduleWeek = Number(el.value);
    refresh();
  });
  ui.onChange("ledgerSeason", (el) => {
    view.ledgerSeason = Number(el.value);
    refresh();
  });
  ui.on("setMarketing", (d) => {
    S().finance.marketing = d.value;
    refresh();
  });
  ui.on("acceptOffer", (d) => {
    const offer = G.finance.acceptOffer(S(), d.id);
    ui.closeModal();
    ui.toast(`Kontrak dengan ${offer.brand} ditandatangani.`);
    refresh();
  });
  ui.on("rejectOffer", (d) => {
    G.finance.rejectOffer(S(), d.id);
    ui.closeModal();
    refresh();
  });
  ui.on("askEndSponsor", (d) => {
    const sponsor = S().finance.sponsors.find((s) => s.id === d.id);
    ui.confirmBox(`Akhiri kontrak ${sponsor.brand}?`, `Penalti ${U.money(G.finance.terminationPenalty(sponsor))} dicatat di buku kas pekan ini dan slot ${sponsor.slot} jadi kosong.`, "Akhiri kontrak", "endSponsor", { id: d.id });
  });
  ui.on("endSponsor", (d) => {
    G.finance.endSponsor(S(), d.id);
    ui.closeModal();
    refresh();
  });
  ui.on("nextSeason", () => {
    G.league.startNextSeason(S());
    G.state.autosave();
    view.tab = "home";
    ui.go("hub");
    ui.toast(`Season ${S().season} dimulai.`);
  });

  return { render, afterRender, renderSeasonEnd, handleAdvance, TACTICS, refresh, nextUserMatch, userTeam };
})();
