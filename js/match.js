window.G = window.G || {};

G.match = (function () {
  const U = G.util;
  const D = G.data;
  const KILL_WEIGHT = { jungle: 0.3, gold: 0.26, mid: 0.22, exp: 0.15, roam: 0.07 };
  const DEATH_WEIGHT = { jungle: 0.17, gold: 0.22, mid: 0.22, exp: 0.19, roam: 0.2 };

  function tacticOf(state, teamId) {
    return teamId === state.userTeamId ? state.tactic : state.teams[teamId].tactic;
  }

  function playerSkill(player) {
    return player.ovr + player.form * 0.6 + (player.morale - 70) * 0.05 + (player.stamina - 80) * 0.04;
  }

  function power(state, teamId, assignment, enemyAssignment) {
    const team = state.teams[teamId];
    const tactic = tacticOf(state, teamId);
    const ownHeroes = assignment.map((slot) => slot.heroId);
    const enemyHeroes = enemyAssignment ? enemyAssignment.map((slot) => slot.heroId) : [];
    const parts = { base: 0, synergy: 0, counter: 0, tactic: 0, meta: 0, coach: 0 };
    let total = 0;
    assignment.forEach((slot) => {
      const player = state.players[slot.playerId];
      const mastery = player.mastery[slot.heroId];
      const roleFit = slot.offRole ? 0.88 : 1;
      total += playerSkill(player) * (0.72 + 0.28 * mastery / 100) * state.heroes[slot.heroId].strength * roleFit;
    });
    parts.base = total / assignment.length;
    parts.synergy = D.SYNERGIES.filter((pair) => ownHeroes.includes(pair[0]) && ownHeroes.includes(pair[1])).length * 0.8;
    parts.counter = U.sum(ownHeroes, (id) => G.draft.counterScore(id, enemyHeroes)) * 0.3;
    const curves = ownHeroes.map((id) => G.draft.heroById[id].curve);
    const count = (curve) => curves.filter((c) => c === curve).length;
    if (tactic === "agresif") parts.tactic = count("early") * 0.3 - count("late") * 0.1;
    else if (tactic === "late") parts.tactic = count("late") * 0.3 - count("early") * 0.1;
    else if (tactic === "objektif") parts.tactic = count("mid") * 0.2 + 0.3;
    else parts.tactic = 0.4;
    parts.meta = count(state.patch.meta) * 0.2;
    parts.coach = (team.coachRating - 75) * 0.03;
    const value = parts.base + parts.synergy + parts.counter + parts.tactic + parts.meta + parts.coach;
    return { value, parts };
  }

  function lineupPower(state, teamId) {
    const team = state.teams[teamId];
    const ovr = U.sum(D.ROLE_ORDER, (role) => playerSkill(state.players[team.lineup[role]])) / 5;
    return ovr * 0.98 + (team.coachRating - 75) * 0.03;
  }

  function winProbability(powerA, powerB) {
    return U.logistic((powerA - powerB) / 5);
  }

  function seriesProbability(p, bestOf) {
    const need = Math.ceil(bestOf / 2);
    function f(a, b) {
      if (a === need) return 1;
      if (b === need) return 0;
      return p * f(a + 1, b) + (1 - p) * f(a, b + 1);
    }
    return f(0, 0);
  }

  function distribute(total, weights, roles) {
    const result = {};
    roles.forEach((role) => {
      result[role] = 0;
    });
    for (let i = 0; i < total; i++) {
      const role = U.weightedPick(roles, (r) => weights[r]);
      result[role] += 1;
    }
    return result;
  }

  function simulateGame(state, ctx) {
    const blueAssign = G.draft.assign(state, ctx.blue, ctx.draft.picks.blue);
    const redAssign = G.draft.assign(state, ctx.red, ctx.draft.picks.red);
    const bluePower = power(state, ctx.blue, blueAssign, redAssign);
    const redPower = power(state, ctx.red, redAssign, blueAssign);
    const blueRoll = bluePower.value + U.gauss() * 2.2;
    const redRoll = redPower.value + U.gauss() * 2.2;
    const pBlue = winProbability(blueRoll, redRoll);
    const winnerSide = U.rand() < pBlue ? "blue" : "red";
    const favored = (winnerSide === "blue" ? pBlue : 1 - pBlue);
    const duration = Math.round(U.clamp(U.randRange(12, 21) - (favored - 0.5) * 8 + (state.patch.meta === "late" ? 2 : state.patch.meta === "early" ? -1 : 0), 9, 24));

    const sign = winnerSide === "blue" ? 1 : -1;
    const finalLead = sign * U.randRange(5000, 15000) * (0.7 + favored * 0.6);
    const gold = [0];
    let noise = 0;
    for (let m = 1; m <= duration; m++) {
      noise = noise * 0.75 + U.gauss() * 1300;
      const trend = finalLead * Math.pow(m / duration, 1.35);
      const bridge = noise * Math.sqrt((m * (duration - m)) / duration) / Math.sqrt(duration / 4);
      gold.push(Math.round(m === duration ? finalLead : trend + bridge));
    }

    const timeline = [];
    const teamName = (side) => state.teams[ctx[side]].name;
    const score = { blue: 0, red: 0 };
    const towers = { blue: 0, red: 0 };
    const push = (event) => {
      event.score = { blue: score.blue, red: score.red };
      event.gold = gold[event.min];
      timeline.push(event);
    };
    const favoredSide = (bias) => (U.rand() < U.logistic(bias / 2400) ? "blue" : "red");
    const otherSide = (side) => (side === "blue" ? "red" : "blue");
    for (let m = 1; m <= duration; m++) {
      const delta = gold[m] - gold[m - 1];
      const lead = gold[m];
      if (m === 1 || (m === 2 && score.blue + score.red === 0)) {
        if (m === 2 || U.rand() < 0.6) {
          const fb = favoredSide(delta * 2 + lead * 0.3);
          score[fb] += 1;
          push({ min: m, side: fb, kind: "kill", text: `First blood untuk ${teamName(fb)}.` });
        }
      }
      if (m === 2 || m === 4 || m === 6) {
        const turtle = favoredSide(lead * 0.6 + delta);
        push({ min: m, side: turtle, kind: "objective", text: `${teamName(turtle)} mengamankan Turtle${m === 2 ? " pertama" : ""}.` });
      }
      if (m >= 8 && (m - 8) % 4 === 0 && m < duration) {
        const lord = favoredSide(lead * 0.6 + delta);
        const won = U.randInt(1, 3);
        const lost = U.randInt(0, 1);
        score[lord] += won;
        score[otherSide(lord)] += lost;
        push({ min: m, side: lord, kind: "objective", text: `Perebutan Lord dimenangkan ${teamName(lord)}, ${won} untuk ${lost}.` });
      } else if (Math.abs(delta) > 1200 && m > 2 && m < duration) {
        const side = delta > 0 ? "blue" : "red";
        const won = U.clamp(Math.round(Math.abs(delta) / 800), 2, 5);
        const lost = U.randInt(0, 2);
        score[side] += won;
        score[otherSide(side)] += lost;
        push({ min: m, side, kind: "fight", text: `Team fight dimenangkan ${teamName(side)}, ${won} untuk ${lost}.` });
      } else if (m > 1 && m < duration && U.rand() < 0.4) {
        const side = favoredSide(delta * 1.5 + lead * 0.2);
        score[side] += 1;
        push({ min: m, side, kind: "kill", text: `${teamName(side)} mendapat pick-off di ${U.pick(["jungle", "river", "lane tengah", "dekat tower"])}.` });
      }
      const leader = lead >= 0 ? "blue" : "red";
      if (m >= 5 && m < duration && Math.abs(lead) > 2500 + towers[leader] * 1800 && towers[leader] < 8 && U.rand() < 0.6) {
        towers[leader] += 1;
        push({ min: m, side: leader, kind: "tower", text: `${teamName(leader)} menghancurkan tower ke-${towers[leader]}.` });
      }
    }
    const finalWon = U.randInt(2, 5);
    const finalLost = U.randInt(0, 2);
    score[winnerSide] += finalWon;
    score[otherSide(winnerSide)] += finalLost;
    push({ min: duration, side: winnerSide, kind: "end", text: `Team fight terakhir ${finalWon} untuk ${finalLost}. ${teamName(winnerSide)} menghancurkan base lawan. GG!` });
    const kills = { blue: score.blue, red: score.red };

    const playerStats = {};
    ["blue", "red"].forEach((side) => {
      const assign = side === "blue" ? blueAssign : redAssign;
      const enemy = side === "blue" ? "red" : "blue";
      const killSplit = distribute(kills[side], KILL_WEIGHT, D.ROLE_ORDER);
      const deathSplit = distribute(kills[enemy], DEATH_WEIGHT, D.ROLE_ORDER);
      const assistSplit = distribute(Math.round(kills[side] * 2.1), { exp: 0.18, jungle: 0.18, mid: 0.2, gold: 0.14, roam: 0.3 }, D.ROLE_ORDER);
      playerStats[side] = assign.map((slot) => ({
        role: slot.role,
        playerId: slot.playerId,
        heroId: slot.heroId,
        offRole: slot.offRole,
        k: killSplit[slot.role],
        d: deathSplit[slot.role],
        a: Math.min(assistSplit[slot.role], kills[side]),
      }));
    });
    const mvp = playerStats[winnerSide]
      .map((row) => ({ row, score: row.k * 1.2 + row.a * 0.7 - row.d * 0.6 + U.rand() * 2 }))
      .sort((a, b) => b.score - a.score)[0].row.playerId;

    return {
      blue: ctx.blue,
      red: ctx.red,
      winner: ctx[winnerSide],
      winnerSide,
      duration,
      gold,
      kills,
      timeline,
      playerStats,
      mvp,
      bans: { blue: ctx.draft.bans.blue.slice(), red: ctx.draft.bans.red.slice() },
      picks: { blue: ctx.draft.picks.blue.slice(), red: ctx.draft.picks.red.slice() },
      odds: { blue: winProbability(bluePower.value, redPower.value), bluePower: bluePower.value, redPower: redPower.value },
    };
  }

  function recordGame(state, game) {
    const stats = state.heroStats;
    stats.__games = (stats.__games || 0) + 1;
    ["blue", "red"].forEach((side) => {
      game.bans[side].forEach((id) => {
        stats[id] = stats[id] || { picks: 0, bans: 0, wins: 0 };
        stats[id].bans += 1;
      });
      game.picks[side].forEach((id) => {
        stats[id] = stats[id] || { picks: 0, bans: 0, wins: 0 };
        stats[id].picks += 1;
        if (game.winnerSide === side) stats[id].wins += 1;
      });
      game.playerStats[side].forEach((row) => {
        const player = state.players[row.playerId];
        player.stats.games += 1;
        if (game.winnerSide === side) player.stats.wins += 1;
        player.stats.kills += row.k;
        player.stats.deaths += row.d;
        player.stats.assists += row.a;
        player.stamina = U.clamp(player.stamina - 2, 20, 100);
        player.mastery[row.heroId] = U.clamp(player.mastery[row.heroId] + 0.4, 0, 99);
      });
    });
    state.players[game.mvp].stats.mvp += 1;
  }

  function startSeries(match) {
    return { matchId: match.id, games: [], wins: { [match.home]: 0, [match.away]: 0 }, nextBlue: match.home };
  }

  function seriesOver(match, series) {
    const need = Math.ceil(match.bestOf / 2);
    return series.wins[match.home] >= need || series.wins[match.away] >= need;
  }

  function nextGameSides(match, series) {
    const blue = series.nextBlue;
    return { blue, red: blue === match.home ? match.away : match.home };
  }

  function addGameToSeries(state, match, series, game) {
    recordGame(state, game);
    series.games.push(game);
    series.wins[game.winner] += 1;
    series.nextBlue = game.winner === game.blue ? game.red : game.blue;
  }

  function finishSeries(state, match, series) {
    const winner = series.wins[match.home] > series.wins[match.away] ? match.home : match.away;
    const loser = winner === match.home ? match.away : match.home;
    match.result = {
      winner,
      loser,
      score: [series.wins[match.home], series.wins[match.away]],
      games: series.games.map((game) => ({
        blue: game.blue, red: game.red, winner: game.winner, duration: game.duration, kills: game.kills,
        picks: game.picks, bans: game.bans, mvp: game.mvp,
      })),
    };
    [winner, loser].forEach((teamId) => {
      const won = teamId === winner;
      const team = state.teams[teamId];
      D.ROLE_ORDER.forEach((role) => {
        const player = state.players[team.lineup[role]];
        player.morale = U.clamp(player.morale + (won ? 4 : -4), 25, 100);
        player.form = U.clamp(player.form + (won ? 1 : -1), -5, 5);
      });
      team.popularity = U.clamp(U.round(team.popularity + (won ? 0.6 : -0.4), 1), 10, 100);
      team.fans = U.round(team.fans * (won ? 1.004 : 0.998), 3);
    });
    if (winner === state.userTeamId || loser === state.userTeamId) G.finance.onSeriesResult(state, winner === state.userTeamId);
    return match.result;
  }

  function simulateSeriesAI(state, match) {
    const series = startSeries(match);
    while (!seriesOver(match, series)) {
      const sides = nextGameSides(match, series);
      const draft = G.draft.create(sides.blue, sides.red);
      G.draft.autoComplete(state, draft, false);
      addGameToSeries(state, match, series, simulateGame(state, { blue: sides.blue, red: sides.red, draft }));
    }
    return finishSeries(state, match, series);
  }

  return {
    power, lineupPower, winProbability, seriesProbability, simulateGame, startSeries, seriesOver, nextGameSides,
    addGameToSeries, finishSeries, simulateSeriesAI, playerSkill,
  };
})();
