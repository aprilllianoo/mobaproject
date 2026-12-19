window.G = window.G || {};

G.league = (function () {
  const U = G.util;
  const D = G.data;
  const REGULAR_WEEKS = 9;

  const PLAYOFF_PLAN = [
    { id: "R1A", label: "Babak 1", week: 10, bestOf: 5, home: { seed: 3 }, away: { seed: 6 } },
    { id: "R1B", label: "Babak 1", week: 10, bestOf: 5, home: { seed: 4 }, away: { seed: 5 } },
    { id: "UB1", label: "Semifinal Upper", week: 11, bestOf: 5, home: { seed: 1 }, away: { from: "R1B", take: "winner" } },
    { id: "UB2", label: "Semifinal Upper", week: 11, bestOf: 5, home: { seed: 2 }, away: { from: "R1A", take: "winner" } },
    { id: "UF", label: "Final Upper", week: 12, bestOf: 5, home: { from: "UB1", take: "winner" }, away: { from: "UB2", take: "winner" } },
    { id: "LS", label: "Semifinal Lower", week: 12, bestOf: 5, home: { from: "UB1", take: "loser" }, away: { from: "UB2", take: "loser" } },
    { id: "LF", label: "Final Lower", week: 13, bestOf: 7, home: { from: "UF", take: "loser" }, away: { from: "LS", take: "winner" } },
    { id: "GF", label: "Grand Final", week: 14, bestOf: 7, home: { from: "UF", take: "winner" }, away: { from: "LF", take: "winner" } },
  ];
  const LAST_WEEK = 14;

  function roundRobin(teamIds) {
    const list = teamIds.slice();
    if (list.length % 2) list.push(null);
    const n = list.length;
    const rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) {
        const a = list[i];
        const b = list[n - 1 - i];
        if (a && b) pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
      }
      rounds.push(pairs);
      list.splice(1, 0, list.pop());
    }
    return rounds;
  }

  function startSeason(state) {
    const teamIds = U.shuffle(Object.keys(state.teams));
    const first = roundRobin(teamIds);
    const second = first.map((round) => round.map(([a, b]) => [b, a]));
    const rounds = first.concat(second);
    state.matches = {};
    state.slots = [];
    state.slotIndex = 0;
    state.pendingMatchId = null;
    state.playoffsCreated = false;
    state.heroStats = { __games: 0 };
    rounds.forEach((pairs, index) => {
      const week = Math.floor(index / 2) + 1;
      const ids = pairs.map(([home, away], j) => {
        const id = `S${state.season}_R${index + 1}_${j + 1}`;
        state.matches[id] = { id, stage: "regular", label: `Pekan ${week} · Hari ${index % 2 + 1}`, week, round: index + 1, home, away, bestOf: 3, result: null };
        return id;
      });
      state.slots.push({ week, label: `Pekan ${week}, Hari ${index % 2 + 1}`, matchIds: ids });
    });
  }

  function standings(state) {
    const rows = {};
    Object.keys(state.teams).forEach((id) => {
      rows[id] = { teamId: id, played: 0, w: 0, l: 0, gw: 0, gl: 0, h2h: {} };
    });
    Object.values(state.matches).forEach((match) => {
      if (match.stage !== "regular" || !match.result) return;
      const [hs, as] = match.result.score;
      const home = rows[match.home];
      const away = rows[match.away];
      home.played += 1;
      away.played += 1;
      home.gw += hs; home.gl += as;
      away.gw += as; away.gl += hs;
      if (match.result.winner === match.home) {
        home.w += 1; away.l += 1;
        home.h2h[match.away] = (home.h2h[match.away] || 0) + 1;
      } else {
        away.w += 1; home.l += 1;
        away.h2h[match.home] = (away.h2h[match.home] || 0) + 1;
      }
    });
    return Object.values(rows).sort((a, b) =>
      b.w - a.w || (b.gw - b.gl) - (a.gw - a.gl) || b.gw - a.gw ||
      (b.h2h[a.teamId] || 0) - (a.h2h[b.teamId] || 0) || state.teams[a.teamId].lastSeason.place - state.teams[b.teamId].lastSeason.place);
  }

  function createPlayoffs(state) {
    const table = standings(state);
    state.seeds = table.slice(0, 6).map((row) => row.teamId);
    state.regularTable = table.map((row) => ({ teamId: row.teamId, w: row.w, l: row.l, gw: row.gw, gl: row.gl }));
    PLAYOFF_PLAN.forEach((plan) => {
      const id = `S${state.season}_${plan.id}`;
      state.matches[id] = { id, stage: "playoff", key: plan.id, label: plan.label, week: plan.week, bestOf: plan.bestOf, home: null, away: null, homeSrc: plan.home, awaySrc: plan.away, result: null };
    });
    [10, 11, 12, 13, 14].forEach((week) => {
      const ids = PLAYOFF_PLAN.filter((p) => p.week === week).map((p) => `S${state.season}_${p.id}`);
      state.slots.push({ week, label: week === 14 ? "Grand Final" : `Playoff pekan ${week - 9}`, matchIds: ids });
    });
    state.playoffsCreated = true;
    state.phase = "playoffs";
    const userSeed = state.seeds.indexOf(state.userTeamId);
    const winnerBonus = table[0].teamId === state.userTeamId;
    if (winnerBonus) G.finance.addIncome(state, "prize", D.FINANCE.regularSeasonWinnerBonus);
    G.state.addMessage(state, "match", userSeed >= 0 ? `Lolos playoff sebagai unggulan ${userSeed + 1}` : "Gagal lolos playoff",
      userSeed >= 0
        ? `Regular season selesai. ${state.teams[state.userTeamId].name} finis di posisi ${userSeed + 1}.${winnerBonus ? ` Juara regular season: bonus ${U.money(D.FINANCE.regularSeasonWinnerBonus)}.` : ""}\n\nPlayoff memakai format MPL ID S18: Babak 1 (unggulan 3 vs 6 dan 4 vs 5), lalu upper dan lower bracket hingga Grand Final Bo7.`
        : `Regular season selesai. ${state.teams[state.userTeamId].name} finis di posisi ${table.findIndex((r) => r.teamId === state.userTeamId) + 1} dan tidak lolos ke playoff. Musim akan berlanjut sampai Grand Final.`);
  }

  function resolveSide(state, src) {
    if (src.seed) return state.seeds[src.seed - 1];
    const source = state.matches[`S${state.season}_${src.from}`];
    if (!source || !source.result) return null;
    return source.result[src.take];
  }

  function resolvePlayoffs(state) {
    Object.values(state.matches).forEach((match) => {
      if (match.stage !== "playoff" || match.result) return;
      match.home = resolveSide(state, match.homeSrc);
      match.away = resolveSide(state, match.awaySrc);
    });
  }

  function userMatchInSlot(state, slot) {
    return slot.matchIds.map((id) => state.matches[id]).find((m) => !m.result && (m.home === state.userTeamId || m.away === state.userTeamId));
  }

  function nextUserMatch(state) {
    for (let i = state.slotIndex; i < state.slots.length; i++) {
      const found = state.slots[i].matchIds.map((id) => state.matches[id])
        .find((m) => !m.result && (m.home === state.userTeamId || m.away === state.userTeamId || (m.stage === "playoff" && (!m.home || !m.away))));
      if (found && (found.home === state.userTeamId || found.away === state.userTeamId)) return found;
    }
    return null;
  }

  // Advance the career to the next decision point.
  function advance(state) {
    for (let guard = 0; guard < 200; guard++) {
      if (state.phase === "seasonEnd") return { type: "seasonEnd" };
      let slot = state.slots[state.slotIndex];
      if (!slot) {
        if (!state.playoffsCreated) {
          createPlayoffs(state);
          continue;
        }
        endSeason(state);
        return { type: "seasonEnd" };
      }
      if (state.playoffsCreated) resolvePlayoffs(state);
      const userMatch = userMatchInSlot(state, slot);
      if (userMatch) {
        state.pendingMatchId = userMatch.id;
        return { type: "userMatch", matchId: userMatch.id };
      }
      slot.matchIds.forEach((id) => {
        const match = state.matches[id];
        if (!match.result && match.home && match.away) G.match.simulateSeriesAI(state, match);
      });
      state.slotIndex += 1;
      const next = state.slots[state.slotIndex];
      const weekEnds = !next ? (state.playoffsCreated || true) : next.week !== slot.week;
      if (weekEnds) {
        const summary = endWeek(state, slot.week);
        if (!next && state.playoffsCreated) {
          endSeason(state);
          return { type: "seasonEnd", summary };
        }
        return { type: "weekEnd", summary };
      }
    }
    throw new Error("Simulasi berhenti: terlalu banyak langkah tanpa keputusan.");
  }

  function completeUserMatch(state) {
    state.pendingMatchId = null;
    return advance(state);
  }

  function weekResults(state, week) {
    return Object.values(state.matches).filter((m) => m.week === week && m.result);
  }

  function endWeek(state, week) {
    const userTeam = state.teams[state.userTeamId];
    const results = weekResults(state, week);
    const userResults = results.filter((m) => m.home === state.userTeamId || m.away === state.userTeamId);

    G.training.applyWeek(state);
    Object.keys(state.teams).forEach((teamId) => {
      if (teamId !== state.userTeamId) G.training.aiWeek(state, teamId);
    });
    const finance = G.finance.processWeek(state);
    G.finance.maybeOffer(state);
    G.finance.expireOffers(state);
    updateBoard(state, userResults);

    state.week = week + 1;
    state.absWeek += 1;
    let patch = null;
    if (G.patch.shouldPatch(state.week) && state.week <= LAST_WEEK) {
      patch = G.patch.newPatch(state);
      G.state.addMessage(state, "patch", `Patch ${patch.version} dirilis`, G.patch.notesText(patch));
    }
    media(state, results, userResults);
    const summary = {
      week,
      results: results.map((m) => ({ id: m.id, home: m.home, away: m.away, score: m.result.score, winner: m.result.winner })),
      userResults: userResults.map((m) => m.id),
      finance,
      patch: patch ? patch.version : null,
      balance: state.finance.balance,
      popularity: userTeam.popularity,
    };
    state.lastWeekSummary = summary;
    return summary;
  }

  function updateBoard(state, userResults) {
    let delta = 0;
    userResults.forEach((m) => {
      delta += m.result.winner === state.userTeamId ? 2 : -2;
    });
    if (state.finance.balance < 0) delta -= 4;
    else if (state.finance.balance < 500) delta -= 1;
    state.board.confidence = U.clamp(state.board.confidence + delta, 0, 100);
    if (state.finance.balance < 0) {
      state.finance.negativeWeeks = (state.finance.negativeWeeks || 0) + 1;
      if (state.finance.negativeWeeks === 2) {
        G.state.addMessage(state, "board", "Peringatan keuangan dari manajemen",
          "Saldo tim sudah negatif dua pekan berturut-turut. Kurangi pengeluaran (marketing, fasilitas) atau cari sponsor baru. Kepercayaan manajemen akan terus turun selama saldo negatif.");
      }
    } else {
      state.finance.negativeWeeks = 0;
    }
  }

  function media(state, results, userResults) {
    const upset = results.find((m) => {
      const winnerPlace = state.teams[m.result.winner].lastSeason.place;
      const loserPlace = state.teams[m.result.loser].lastSeason.place;
      return winnerPlace - loserPlace >= 5;
    });
    if (upset) {
      G.state.addMessage(state, "media", `Kejutan! ${state.teams[upset.result.winner].name} menumbangkan ${state.teams[upset.result.loser].name}`,
        `${state.teams[upset.result.winner].name} menang ${Math.max(...upset.result.score)}-${Math.min(...upset.result.score)} atas ${state.teams[upset.result.loser].name}, tim yang musim lalu finis jauh di atas mereka.`);
    }
    userResults.forEach((m) => {
      const won = m.result.winner === state.userTeamId;
      const opponent = state.teams[m.home === state.userTeamId ? m.away : m.home];
      const mvpCounts = {};
      m.result.games.forEach((g) => {
        mvpCounts[g.mvp] = (mvpCounts[g.mvp] || 0) + 1;
      });
      const mvpId = Object.keys(mvpCounts).sort((a, b) => mvpCounts[b] - mvpCounts[a])[0];
      const mvp = state.players[mvpId];
      G.state.addMessage(state, "match", `${won ? "Menang" : "Kalah"} ${Math.max(...m.result.score)}-${Math.min(...m.result.score)} vs ${opponent.name}`,
        `${m.label}. ${won ? "Kemenangan penting" : "Hasil yang mengecewakan"} untuk tim. Pemain terbaik seri: ${mvp.name} (${state.teams[mvp.teamId].tag}).`);
    });
  }

  function finalPlacements(state) {
    const m = (key) => state.matches[`S${state.season}_${key}`].result;
    const places = {};
    places[m("GF").winner] = 1;
    places[m("GF").loser] = 2;
    places[m("LF").loser] = 3;
    places[m("LS").loser] = 4;
    const r1Losers = [m("R1A").loser, m("R1B").loser].sort((a, b) => state.seeds.indexOf(a) - state.seeds.indexOf(b));
    places[r1Losers[0]] = 5;
    places[r1Losers[1]] = 6;
    state.regularTable.slice(6).forEach((row, i) => {
      places[row.teamId] = 7 + i;
    });
    return places;
  }

  function endSeason(state) {
    if (state.phase === "seasonEnd") return;
    const places = finalPlacements(state);
    const userPlace = places[state.userTeamId];
    const prize = D.FINANCE.prizeByPlace[userPlace];
    G.finance.addIncome(state, "prize", prize);
    G.finance.onSeasonEnd(state, userPlace);
    G.finance.closeLedgerWeek(state, "Akhir musim");
    Object.keys(places).forEach((teamId) => {
      const team = state.teams[teamId];
      const place = places[teamId];
      team.popularity = U.clamp(U.round(team.popularity + (5 - place) * 1.2, 1), 10, 100);
      team.fans = U.round(team.fans * (1 + (5 - place) * 0.02), 3);
    });
    const met = userPlace <= state.board.target.maxPlace;
    state.board.confidence = U.clamp(state.board.confidence + (met ? 15 : -18) + (userPlace === 1 ? 10 : 0), 0, 100);
    const champion = Object.keys(places).find((id) => places[id] === 1);
    const record = state.regularTable.find((r) => r.teamId === state.userTeamId);
    state.seasonHistory.push({
      season: state.season,
      place: userPlace,
      champion,
      record: `${record.w}-${record.l}`,
      target: state.board.target.text,
      met,
      prize,
      places,
      balance: state.finance.balance,
    });
    state.phase = "seasonEnd";
    state.pendingMatchId = null;
    G.state.addMessage(state, "board", `Evaluasi musim ${state.season}`,
      `Juara MPL Season ${state.season}: ${state.teams[champion].name}.\n` +
      `${state.teams[state.userTeamId].name} finis di posisi ${userPlace}. Hadiah: ${U.money(prize)}.\n` +
      `Target manajemen (${state.board.target.text}) ${met ? "TERCAPAI" : "TIDAK tercapai"}. Kepercayaan manajemen sekarang ${state.board.confidence}/100.`);
  }

  function startNextSeason(state) {
    const last = state.seasonHistory[state.seasonHistory.length - 1];
    state.season += 1;
    state.week = 1;
    state.absWeek += 1;
    state.phase = "regular";
    Object.values(state.teams).forEach((team) => {
      team.lastSeason = {
        place: last.places[team.id],
        record: "",
        regRank: null,
        note: `Finis ke-${last.places[team.id]} di Season ${last.season}.`,
      };
    });
    Object.values(state.players).forEach((player) => G.training.seasonDevelopment(state, player));
    Object.values(state.teams).forEach((team) => {
      if (team.id !== state.userTeamId) team.lineup = G.state.pickLineup(team, state.players);
    });
    state.board.target = G.state.boardTarget(last.place);
    G.patch.newPatch(state, { newSeason: true });
    startSeason(state);
    G.finance.startSeason(state);
    G.state.addMessage(state, "board", `Musim ${state.season} dimulai`, `Target manajemen: ${state.board.target.text}. Saldo saat ini ${U.money(state.finance.balance)}.`);
    G.state.addMessage(state, "patch", `Patch ${state.patch.version} berlaku`, G.patch.notesText(state.patch));
  }

  function placeLabel(place) {
    return place ? `#${place}` : "-";
  }

  return {
    REGULAR_WEEKS, LAST_WEEK, PLAYOFF_PLAN, startSeason, standings, advance, completeUserMatch, nextUserMatch,
    resolvePlayoffs, finalPlacements, startNextSeason, placeLabel, endSeason,
  };
})();
