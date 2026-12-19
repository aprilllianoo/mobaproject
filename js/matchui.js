window.G = window.G || {};

G.matchui = (function () {
  const U = G.util;
  const D = G.data;
  const ui = G.ui;
  const SPEED_MS = { normal: 650, cepat: 220, instan: 0 };
  let session = null;
  let timer = null;

  function S() {
    return G.state.get();
  }
  function stopTimer() {
    if (timer) {
      clearTimeout(timer);
      clearInterval(timer);
      timer = null;
    }
  }

  function open(matchId) {
    const state = S();
    const match = state.matches[matchId];
    stopTimer();
    session = { matchId, phase: "pre", series: G.match.startSeries(match), draft: null, game: null, minute: 0, gameNo: 1 };
    ui.go("match");
  }

  function userSide() {
    const state = S();
    if (!session.draft) return null;
    return session.draft.blue === state.userTeamId ? "blue" : "red";
  }

  function header(state, match) {
    const home = state.teams[match.home];
    const away = state.teams[match.away];
    const s = session.series.wins;
    return `<div class="card"><div class="scoreboard">
      <div class="team">${ui.logo(home, "lg")}<div><h2>${U.esc(home.name)}</h2><span class="small muted">${match.home === state.userTeamId ? "Tim Anda" : `S18 #${home.lastSeason.place}`}</span></div></div>
      <div class="clock"><div class="small muted">${U.esc(match.label)} · Bo${match.bestOf}</div><strong>${s[match.home]} - ${s[match.away]}</strong></div>
      <div class="team red"><div style="text-align:right"><h2>${U.esc(away.name)}</h2><span class="small muted">${match.away === state.userTeamId ? "Tim Anda" : `S18 #${away.lastSeason.place}`}</span></div>${ui.logo(away, "lg")}</div>
    </div></div>`;
  }

  function lineupTable(state, teamId) {
    const team = state.teams[teamId];
    return `<table class="table"><tbody>${D.ROLE_ORDER.map((role) => {
      const p = state.players[team.lineup[role]];
      return `<tr><td class="muted small">${D.ROLES[role].short}</td><td><strong>${U.esc(p.name)}</strong></td><td class="num">${Math.round(p.ovr)}</td>
        <td><div class="bar-cell">${ui.meter(p.stamina, 100, p.stamina < 45 ? "var(--bad)" : null)}<span class="small num">${Math.round(p.stamina)}</span></div></td>
        <td><div class="hero-chips">${D.HEROES.slice().sort((a, b) => p.mastery[b.id] - p.mastery[a.id]).slice(0, 3).map((h) => ui.portrait(h.id, "sm")).join("")}</div></td></tr>`;
    }).join("")}</tbody></table>`;
  }

  function renderPre(state, match) {
    const oppId = match.home === state.userTeamId ? match.away : match.home;
    const settings = G.state.settings();
    let odds = "";
    if (settings.showOdds) {
      const p = G.match.winProbability(G.match.lineupPower(state, state.userTeamId), G.match.lineupPower(state, oppId));
      const sp = G.match.seriesProbability(p, match.bestOf);
      odds = `<p class="small muted">Perkiraan peluang menang seri: <strong style="color:var(--ink)">${U.pct(sp)}</strong> (per game ${U.pct(p)}). Draft, taktik, dan patch bisa mengubahnya.</p>`;
    }
    return `${header(state, match)}
      <div class="grid-2" style="align-items:start">
        <div class="card"><div class="card-head"><h3>${U.esc(state.teams[state.userTeamId].name)}</h3><button class="btn small ghost" data-action="matchGoSquad">Ubah lineup</button></div>${lineupTable(state, state.userTeamId)}</div>
        <div class="card"><div class="card-head"><h3>${U.esc(state.teams[oppId].name)}</h3><span class="small muted">Taktik lawan: ${G.hub.TACTICS[state.teams[oppId].tactic].label}</span></div>${lineupTable(state, oppId)}</div>
      </div>
      <div class="card stack"><div class="card-head" style="margin:0"><h3>Taktik</h3>${odds ? "" : ""}</div>
        <div class="seg">${Object.keys(G.hub.TACTICS).map((k) => `<button class="${state.tactic === k ? "on" : ""}" data-action="matchTactic" data-value="${k}">${G.hub.TACTICS[k].label}</button>`).join("")}</div>
        <p class="small muted">${G.hub.TACTICS[state.tactic].desc} Meta patch ${state.patch.version}: ${G.patch.CURVE_LABEL[state.patch.meta]}.</p>
        ${odds}
      </div>
      <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-action="matchAutoSeries">Simulasikan seri otomatis</button><button class="btn primary big" data-action="matchStartDraft">Mulai draft game ${session.gameNo}</button></div>`;
  }

  function sidePanel(state, side) {
    const draft = session.draft;
    const turn = G.draft.current(draft);
    const teamId = draft[side];
    const team = state.teams[teamId];
    const assign = draft.picks[side].length === 5 ? G.draft.assign(state, teamId, draft.picks[side]) : [];
    const pickedFor = {};
    if (draft.picks[side].length === 5) assign.forEach((a) => { pickedFor[a.heroId] = a; });
    const banIndex = draft.bans[side].length;
    const pickIndex = draft.picks[side].length;
    const bans = [0, 1].map((i) => {
      const id = draft.bans[side][i];
      const active = turn && turn.side === side && turn.type === "ban" && i === banIndex;
      return `<div class="ban-slot ${active ? "active" : ""}">${id ? `<img src="assets/heroes/${id}.webp" alt="Ban ${G.draft.heroById[id].name}" title="Ban: ${G.draft.heroById[id].name}">` : ""}</div>`;
    }).join("");
    const picks = [0, 1, 2, 3, 4].map((i) => {
      const id = draft.picks[side][i];
      const active = turn && turn.side === side && turn.type === "pick" && i === pickIndex;
      let who = "";
      if (id && pickedFor[id]) {
        const p = state.players[pickedFor[id].playerId];
        who = `<span class="small ${pickedFor[id].offRole ? "warn" : "muted"}">${U.esc(p.name)} · ${D.ROLES[pickedFor[id].role].short}${pickedFor[id].offRole ? " (off-role)" : ""}</span>`;
      } else if (id) {
        who = `<span class="small muted">${D.HERO_ROLES[G.draft.heroById[id].role].label}</span>`;
      }
      return `<div class="pick-slot ${active ? "active" : ""}">${id ? `<img src="assets/heroes/${id}.webp" alt="${G.draft.heroById[id].name}">` : '<span class="ph"></span>'}<div>${id ? `<strong>${G.draft.heroById[id].name}</strong><br>${who}` : `<span class="faint small">Pick ${i + 1}</span>`}</div></div>`;
    }).join("");
    return `<div class="draft-side ${side}"><div class="side-head"><span class="side-pill ${side}"></span>${ui.logo(team, "sm")}<strong>${U.esc(team.name)}</strong><span class="small muted">${side === "blue" ? "Blue" : "Red"}${teamId === state.userTeamId ? " · Anda" : ""}</span></div>
      <div><h4 style="margin-bottom:6px">Ban</h4><div class="ban-row">${bans}</div></div><div class="stack tight"><h4>Pick</h4>${picks}</div></div>`;
  }

  function renderDraft(state, match) {
    const draft = session.draft;
    const turn = G.draft.current(draft);
    const mySide = userSide();
    const myTurn = turn && turn.side === mySide;
    const available = new Set(G.draft.available(draft).map((h) => h.id));
    const suggestion = myTurn ? G.draft.suggest(state, draft) : null;
    const myTeam = state.teams[state.userTeamId];
    const banNo = turn && turn.type === "ban" ? draft.bans[turn.side].length + 1 : 0;
    const pickNo = turn && turn.type === "pick" ? draft.picks[turn.side].length + 1 : 0;
    const banner = turn
      ? `<div class="turn-banner ${turn.side}">${myTurn ? "Giliran Anda" : `Giliran ${U.esc(state.teams[draft[turn.side]].name)}`}: ${turn.type === "ban" ? `BAN ${banNo}/2` : `PICK ${pickNo}/5`}</div>`
      : `<div class="turn-banner">Draft selesai</div>`;
    const rows = ["assassin", "marksman", "support", "fighter", "mage"].map((role) => {
      const lane = D.HERO_ROLES[role].lane;
      const player = state.players[myTeam.lineup[lane]];
      return `<div class="hero-row"><span class="role-label">${D.HERO_ROLES[role].label}<br><span class="faint">${U.esc(player.name)}</span></span>${D.HEROES.filter((h) => h.role === role).map((h) => {
        const tier = G.patch.tierOf(state.heroes[h.id].strength);
        const disabled = !available.has(h.id) || !myTurn;
        return `<button class="hero-card ${suggestion === h.id ? "suggest" : ""}" data-action="draftHero" data-hero="${h.id}" ${disabled ? "disabled" : ""} title="${U.esc(h.style)}">
          ${ui.portrait(h.id)}<span class="meta"><strong>${h.name}</strong><span>Mastery ${Math.round(player.mastery[h.id])}</span></span><span class="tier ${tier}">${tier}</span></button>`;
      }).join("")}</div>`;
    }).join("");
    let footer = "";
    if (G.draft.isDone(draft)) {
      const settings = G.state.settings();
      let odds = "";
      if (settings.showOdds) {
        const blueA = G.draft.assign(state, draft.blue, draft.picks.blue);
        const redA = G.draft.assign(state, draft.red, draft.picks.red);
        const pb = G.match.winProbability(G.match.power(state, draft.blue, blueA, redA).value, G.match.power(state, draft.red, redA, blueA).value);
        const mine = mySide === "blue" ? pb : 1 - pb;
        odds = `<span class="muted">Peluang menang game ini: <strong style="color:var(--ink)">${U.pct(mine)}</strong></span>`;
      }
      footer = `<div class="card row between">${odds}<button class="btn primary big" data-action="matchStartGame">Mulai game ${session.gameNo}</button></div>`;
    } else {
      footer = `<div class="row between"><span class="small muted">${suggestion ? `Saran analis: <strong style="color:var(--ink)">${G.draft.heroById[suggestion].name}</strong> (bingkai kuning)` : "Menunggu lawan memilih..."}</span><button class="btn ghost" data-action="draftAuto" ${myTurn ? "" : "disabled"}>Auto draft sisa giliran</button></div>`;
    }
    return `${header(state, match)}
      <div class="draft">${sidePanel(state, "blue")}
        <div class="stack">${banner}<div class="hero-pool">${rows}</div>${footer}</div>
        ${sidePanel(state, "red")}</div>`;
  }

  function scoreAt(game, minute) {
    let score = { blue: 0, red: 0 };
    game.timeline.forEach((e) => {
      if (e.min <= minute && e.score) score = e.score;
    });
    return score;
  }

  function renderLive(state, match) {
    const game = session.game;
    const minute = session.minute;
    const done = minute >= game.duration;
    const score = scoreAt(game, minute);
    const gold = game.gold[Math.min(minute, game.gold.length - 1)];
    const events = game.timeline.filter((e) => e.min <= minute).slice().reverse();
    const blue = state.teams[game.blue];
    const red = state.teams[game.red];
    const speed = G.state.settings().simSpeed;
    return `${header(state, match)}
      <div class="card"><div class="scoreboard">
        <div class="team"><span class="side-pill blue"></span>${ui.logo(blue)}<strong>${U.esc(blue.tag)}</strong><span class="kills">${score.blue}</span></div>
        <div class="clock"><div class="small muted">Game ${session.gameNo}</div><strong>${String(minute).padStart(2, "0")}:00</strong><div class="small ${gold >= 0 ? "" : ""}">Gold ${gold === 0 ? "imbang" : `${U.esc(gold > 0 ? blue.tag : red.tag)} +${Math.abs(gold).toLocaleString("id-ID")}`}</div></div>
        <div class="team red"><span class="kills">${score.red}</span><strong>${U.esc(red.tag)}</strong>${ui.logo(red)}<span class="side-pill red"></span></div>
      </div>
      <div class="row between live-heroes" style="margin-top:12px"><div class="row"><span class="side-pill blue"></span>${G.draft.assign(state, game.blue, game.picks.blue).map((a) => ui.portrait(a.heroId, "sm")).join("")}</div>
        <div class="row">${G.draft.assign(state, game.red, game.picks.red).map((a) => ui.portrait(a.heroId, "sm")).join("")}<span class="side-pill red"></span></div></div></div>
      <div class="grid-2" style="align-items:start">
        <div class="card"><div class="card-head"><h3>Selisih gold</h3></div><div class="chart" id="chart-gold"></div></div>
        <div class="card"><div class="card-head"><h3>Jalannya game</h3>
          ${done ? "" : `<div class="row"><div class="seg">${["normal", "cepat"].map((k) => `<button class="${speed === k ? "on" : ""}" data-action="liveSpeed" data-value="${k}">${k === "normal" ? "Normal" : "Cepat"}</button>`).join("")}</div><button class="btn small" data-action="liveSkip">Lewati</button></div>`}</div>
          <div class="feed" id="feed">${events.map((e) => `<div class="feed-item ${e.kind}"><span class="t">${String(e.min).padStart(2, "0")}:00</span><span class="side-pill ${e.side}"></span><span class="txt">${U.esc(e.text)}</span></div>`).join("") || '<p class="muted small">Game dimulai...</p>'}</div></div>
      </div>
      ${done ? `<div class="row" style="justify-content:flex-end"><button class="btn primary big" data-action="liveFinish">Lihat hasil game</button></div>` : ""}`;
  }

  function statTable(state, game, side) {
    const team = state.teams[game[side]];
    const rows = game.playerStats[side].map((row) => {
      const p = state.players[row.playerId];
      return `<tr><td><div class="row" style="gap:10px">${ui.portrait(row.heroId)}<div><strong>${U.esc(p.name)}</strong>${game.mvp === row.playerId ? ' <span class="tag warn">MVP</span>' : ""}<div class="small muted">${G.draft.heroById[row.heroId].name} · ${D.ROLES[row.role].short}${row.offRole ? " · off-role" : ""}</div></div></div></td><td class="r num">${row.k}/${row.d}/${row.a}</td></tr>`;
    }).join("");
    return `<div class="card flush"><div class="card-head" style="padding:12px 16px 0"><span class="team-chip"><span class="side-pill ${side}"></span>${ui.logo(team, "sm")}${U.esc(team.name)}</span><strong class="${game.winnerSide === side ? "good" : "muted"}">${game.winnerSide === side ? "Menang" : "Kalah"}</strong></div>
      <table class="table"><thead><tr><th>Pemain</th><th class="r">K/D/A</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function renderPost(state, match) {
    const game = session.game;
    const over = G.match.seriesOver(match, session.series);
    const winner = state.teams[game.winner];
    const won = game.winner === state.userTeamId;
    return `${header(state, match)}
      <div class="card row between"><div><h2 class="${won ? "good" : "bad"}">${won ? "Menang" : "Kalah"} di game ${session.gameNo}</h2><p class="muted">${U.esc(winner.name)} menang dalam ${game.duration} menit · Kill ${game.kills.blue} - ${game.kills.red} · MVP ${U.esc(state.players[game.mvp].name)}</p></div>
        <div class="row">${over ? `<button class="btn primary big" data-action="seriesFinish">Selesaikan seri</button>` : `<button class="btn ghost" data-action="matchAutoRest">Simulasikan sisa seri</button><button class="btn primary big" data-action="matchNextGame">Draft game ${session.gameNo + 1}</button>`}</div></div>
      <div class="grid-2" style="align-items:start">${statTable(state, game, "blue")}${statTable(state, game, "red")}</div>
      <div class="card"><div class="card-head"><h3>Selisih gold</h3></div><div class="chart" id="chart-gold"></div></div>`;
  }

  function renderDone(state, match) {
    const result = match.result;
    const won = result.winner === state.userTeamId;
    return `${header(state, match)}
      <div class="card stack"><h2 class="${won ? "good" : "bad"}">${won ? "Seri dimenangkan" : "Seri kalah"} ${Math.max(...result.score)}-${Math.min(...result.score)}</h2>
        ${result.games.map((g, i) => `<div class="row small"><strong style="width:70px">Game ${i + 1}</strong><span class="grow">${U.esc(state.teams[g.winner].name)} menang · ${g.duration} menit · ${g.kills.blue}-${g.kills.red} kill</span><span class="muted">MVP ${U.esc(state.players[g.mvp].name)}</span></div>`).join("")}
        <p class="small muted">Morale dan form pemain ${won ? "naik" : "turun"}. Bonus sponsor tercatat di buku kas akhir pekan.</p></div>
      <div class="row" style="justify-content:flex-end"><button class="btn primary big" data-action="backToHub">Kembali ke markas</button></div>`;
  }

  function render() {
    const state = S();
    if (!session) return G.hub.render();
    const match = state.matches[session.matchId];
    const body = { pre: renderPre, draft: renderDraft, live: renderLive, post: renderPost, done: renderDone }[session.phase](state, match);
    return `<div class="page" style="max-width:1260px">${body}</div>`;
  }

  function afterRender() {
    if (!session) return;
    const state = S();
    const chart = document.getElementById("chart-gold");
    if (chart && session.game) {
      const game = session.game;
      const upto = session.phase === "live" ? session.minute : game.duration;
      G.charts.goldDiff(chart, { values: game.gold.slice(0, upto + 1), totalMinutes: game.duration, blueName: state.teams[game.blue].tag, redName: state.teams[game.red].tag });
    }
    if (session.phase === "draft") scheduleAiTurn();
  }

  function scheduleAiTurn() {
    const state = S();
    const draft = session.draft;
    const turn = G.draft.current(draft);
    if (!turn || turn.side === userSide()) return;
    stopTimer();
    const delay = G.state.settings().simSpeed === "instan" ? 0 : 420;
    timer = setTimeout(() => {
      timer = null;
      if (!session || session.phase !== "draft") return;
      G.draft.apply(draft, G.draft.aiChoose(state, draft));
      ui.render();
    }, delay);
  }

  function startDraft() {
    const state = S();
    const match = state.matches[session.matchId];
    const sides = G.match.nextGameSides(match, session.series);
    session.draft = G.draft.create(sides.blue, sides.red);
    session.phase = "draft";
    ui.render();
  }

  function startGame() {
    const state = S();
    const draft = session.draft;
    session.game = G.match.simulateGame(state, { blue: draft.blue, red: draft.red, draft });
    session.minute = 0;
    session.recorded = false;
    session.phase = "live";
    ui.render();
    tick();
  }

  function tick() {
    stopTimer();
    const ms = SPEED_MS[G.state.settings().simSpeed];
    if (!ms) {
      session.minute = session.game.duration;
      ui.render();
      return;
    }
    timer = setInterval(() => {
      if (!session || session.phase !== "live") return stopTimer();
      session.minute += 1;
      if (session.minute >= session.game.duration) {
        session.minute = session.game.duration;
        stopTimer();
      }
      ui.render();
    }, ms);
  }

  function recordCurrentGame() {
    if (session.recorded) return;
    const state = S();
    const match = state.matches[session.matchId];
    G.match.addGameToSeries(state, match, session.series, session.game);
    session.recorded = true;
  }

  function autoPlayRest() {
    const state = S();
    const match = state.matches[session.matchId];
    if (session.game && !session.recorded) recordCurrentGame();
    while (!G.match.seriesOver(match, session.series)) {
      const sides = G.match.nextGameSides(match, session.series);
      const draft = G.draft.create(sides.blue, sides.red);
      G.draft.autoComplete(state, draft, false);
      const game = G.match.simulateGame(state, { blue: sides.blue, red: sides.red, draft });
      G.match.addGameToSeries(state, match, session.series, game);
      session.game = game;
      session.gameNo = session.series.games.length;
    }
    finishSeries();
  }

  function finishSeries() {
    const state = S();
    const match = state.matches[session.matchId];
    if (!match.result) G.match.finishSeries(state, match, session.series);
    session.phase = "done";
    ui.render();
  }

  // Actions
  ui.on("matchGoSquad", () => {
    stopTimer();
    ui.view.tab = "squad";
    ui.go("hub");
    ui.toast("Atur lineup, lalu tekan tombol pertandingan di kanan atas.");
  });
  ui.on("matchTactic", (d) => {
    S().tactic = d.value;
    ui.view.keepScroll = true;
    ui.render();
  });
  ui.on("matchStartDraft", () => startDraft());
  ui.on("matchAutoSeries", () => autoPlayRest());
  ui.on("draftHero", (d) => {
    const turn = G.draft.current(session.draft);
    if (!turn || turn.side !== userSide()) return;
    G.draft.apply(session.draft, d.hero);
    ui.view.keepScroll = true;
    ui.render();
  });
  ui.on("draftAuto", () => {
    stopTimer();
    G.draft.autoComplete(S(), session.draft, false);
    ui.view.keepScroll = true;
    ui.render();
  });
  ui.on("matchStartGame", () => startGame());
  ui.on("liveSpeed", (d) => {
    G.state.saveSettings({ simSpeed: d.value });
    ui.view.keepScroll = true;
    tick();
    ui.render();
  });
  ui.on("liveSkip", () => {
    stopTimer();
    session.minute = session.game.duration;
    ui.view.keepScroll = true;
    ui.render();
  });
  ui.on("liveFinish", () => {
    recordCurrentGame();
    session.phase = "post";
    ui.render();
  });
  ui.on("matchNextGame", () => {
    session.gameNo += 1;
    startDraft();
  });
  ui.on("matchAutoRest", () => autoPlayRest());
  ui.on("seriesFinish", () => finishSeries());
  ui.on("backToHub", () => {
    stopTimer();
    session = null;
    const state = S();
    const result = G.league.completeUserMatch(state);
    ui.view.tab = "home";
    if (result.type === "userMatch") {
      G.state.autosave();
      ui.go("hub");
      const next = state.matches[result.matchId];
      const opp = state.teams[next.home === state.userTeamId ? next.away : next.home];
      ui.toast(`Pertandingan berikutnya: vs ${opp.name} (${next.label}).`);
      return;
    }
    G.hub.handleAdvance(result);
  });

  return { open, render, afterRender, session: () => session };
})();
