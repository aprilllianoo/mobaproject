window.G = window.G || {};

G.draft = (function () {
  const U = G.util;
  const D = G.data;

  const ORDER = [
    { side: "blue", type: "ban" }, { side: "red", type: "ban" },
    { side: "blue", type: "ban" }, { side: "red", type: "ban" },
    { side: "blue", type: "pick" },
    { side: "red", type: "pick" }, { side: "red", type: "pick" },
    { side: "blue", type: "pick" }, { side: "blue", type: "pick" },
    { side: "red", type: "pick" }, { side: "red", type: "pick" },
    { side: "blue", type: "pick" }, { side: "blue", type: "pick" },
    { side: "red", type: "pick" },
  ];

  const heroById = {};
  D.HEROES.forEach((hero) => {
    heroById[hero.id] = hero;
  });

  function create(blueTeamId, redTeamId) {
    return { blue: blueTeamId, red: redTeamId, step: 0, bans: { blue: [], red: [] }, picks: { blue: [], red: [] } };
  }

  function current(draft) {
    return ORDER[draft.step] || null;
  }

  function isDone(draft) {
    return draft.step >= ORDER.length;
  }

  function taken(draft) {
    return new Set([].concat(draft.bans.blue, draft.bans.red, draft.picks.blue, draft.picks.red));
  }

  function available(draft) {
    const used = taken(draft);
    return D.HEROES.filter((hero) => !used.has(hero.id));
  }

  function apply(draft, heroId) {
    const turn = current(draft);
    if (!turn) throw new Error("Draft sudah selesai");
    if (taken(draft).has(heroId)) throw new Error("Hero sudah dipakai");
    (turn.type === "ban" ? draft.bans : draft.picks)[turn.side].push(heroId);
    draft.step += 1;
  }

  function neededRoles(picks) {
    const filled = new Set(picks.map((id) => heroById[id].role));
    return D.ROLE_ORDER.map((role) => D.ROLES[role].heroRole).filter((heroRole) => !filled.has(heroRole));
  }

  function bestMastery(state, teamId, heroId) {
    const team = state.teams[teamId];
    const hero = heroById[heroId];
    const lane = D.HERO_ROLES[hero.role].lane;
    const playerId = team.lineup[lane];
    return playerId ? state.players[playerId].mastery[heroId] : 40;
  }

  function counterScore(heroId, enemyPicks) {
    let score = 0;
    enemyPicks.forEach((enemy) => {
      if ((D.COUNTERS[heroId] || []).includes(enemy)) score += 1;
      if ((D.COUNTERS[enemy] || []).includes(heroId)) score -= 1;
    });
    return score;
  }

  function synergyScore(heroId, ownPicks) {
    return D.SYNERGIES.filter((pair) => pair.includes(heroId) && ownPicks.some((id) => id !== heroId && pair.includes(id))).length;
  }

  function tacticCurveBonus(tactic, hero, metaCurve) {
    let bonus = 0;
    if (tactic === "agresif" && hero.curve === "early") bonus += 3;
    if (tactic === "late" && hero.curve === "late") bonus += 3;
    if (tactic === "objektif" && hero.curve === "mid") bonus += 2;
    if (hero.curve === metaCurve) bonus += 2;
    return bonus;
  }

  function scoreHero(state, draft, side, heroId, mode) {
    const enemySide = side === "blue" ? "red" : "blue";
    const ownTeam = draft[side];
    const enemyTeam = draft[enemySide];
    const hero = heroById[heroId];
    const strength = state.heroes[heroId].strength;
    if (mode === "ban") {
      const enemyNeeds = neededRoles(draft.picks[enemySide]);
      const enemyComfort = bestMastery(state, enemyTeam, heroId);
      const roleRelevance = enemyNeeds.includes(hero.role) ? 1 : 0.35;
      return (strength - 0.95) * 260 + enemyComfort * 0.35 * roleRelevance + counterScore(heroId, draft.picks[side]) * -4;
    }
    const needs = neededRoles(draft.picks[side]);
    const tactic = ownTeam === state.userTeamId ? state.tactic : state.teams[ownTeam].tactic;
    let score = (strength - 0.95) * 240 + bestMastery(state, ownTeam, heroId) * 0.45;
    score += counterScore(heroId, draft.picks[enemySide]) * 6;
    score += synergyScore(heroId, draft.picks[side]) * 5;
    score += tacticCurveBonus(tactic, hero, state.patch.meta);
    if (!needs.includes(hero.role)) score -= 40;
    return score;
  }

  function aiChoose(state, draft) {
    const turn = current(draft);
    const teamId = draft[turn.side];
    const noise = teamId === state.userTeamId ? 4 : G.state.DIFFICULTY[state.difficulty].aiNoise;
    const options = available(draft).map((hero) => ({
      id: hero.id,
      score: scoreHero(state, draft, turn.side, hero.id, turn.type) + U.gauss() * noise,
    }));
    options.sort((a, b) => b.score - a.score);
    return options[0].id;
  }

  function suggest(state, draft) {
    const turn = current(draft);
    if (!turn) return null;
    const options = available(draft).map((hero) => ({ id: hero.id, score: scoreHero(state, draft, turn.side, hero.id, turn.type) }));
    options.sort((a, b) => b.score - a.score);
    return options[0] ? options[0].id : null;
  }

  function autoComplete(state, draft, stopAtUserSide) {
    while (!isDone(draft)) {
      const turn = current(draft);
      if (stopAtUserSide && draft[turn.side] === state.userTeamId) return;
      apply(draft, aiChoose(state, draft));
    }
  }

  function assign(state, teamId, picks) {
    const team = state.teams[teamId];
    const result = {};
    const remainingHeroes = picks.slice();
    const remainingRoles = D.ROLE_ORDER.slice();
    D.ROLE_ORDER.forEach((role) => {
      const index = remainingHeroes.findIndex((id) => heroById[id].role === D.ROLES[role].heroRole);
      if (index >= 0) {
        result[role] = remainingHeroes[index];
        remainingHeroes.splice(index, 1);
        remainingRoles.splice(remainingRoles.indexOf(role), 1);
      }
    });
    remainingRoles.forEach((role) => {
      if (!remainingHeroes.length) return;
      const playerId = team.lineup[role];
      remainingHeroes.sort((a, b) => state.players[playerId].mastery[b] - state.players[playerId].mastery[a]);
      result[role] = remainingHeroes.shift();
    });
    return D.ROLE_ORDER.filter((role) => result[role]).map((role) => ({ role, playerId: team.lineup[role], heroId: result[role], offRole: heroById[result[role]].role !== D.ROLES[role].heroRole }));
  }

  return { ORDER, create, current, isDone, available, apply, aiChoose, suggest, scoreHero, autoComplete, assign, heroById, neededRoles, counterScore, synergyScore };
})();
