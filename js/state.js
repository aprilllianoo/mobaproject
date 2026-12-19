window.G = window.G || {};

G.state = (function () {
  const U = G.util;
  const D = G.data;
  const SAVE_PREFIX = "mmm_save_";
  const SETTINGS_KEY = "mmm_settings";
  const SAVE_VERSION = 1;
  const SLOTS = ["1", "2", "3"];

  const DIFFICULTY = {
    mudah: { label: "Mudah", cash: 1.3, aiBonus: -1.2, aiNoise: 10 },
    normal: { label: "Normal", cash: 1.0, aiBonus: 0, aiNoise: 6 },
    sulit: { label: "Sulit", cash: 0.75, aiBonus: 1.2, aiNoise: 3 },
  };

  const DEFAULT_SETTINGS = { simSpeed: "normal", showOdds: true, autosave: true, confirmNewCareer: true };

  let current = null;

  function settings() {
    try {
      return Object.assign({}, DEFAULT_SETTINGS, JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
    } catch (e) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }
  function saveSettings(next) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(Object.assign(settings(), next)));
  }

  function overallOf(attrs) {
    return U.round(attrs.mek * 0.35 + attrs.mak * 0.3 + attrs.tw * 0.2 + attrs.men * 0.15, 1);
  }

  function makePlayer(teamId, entry, profile, placement) {
    const [name, role, tier, age] = entry;
    const tierOffset = tier === "star" ? 3.6 : tier === "sub" ? -4.6 : 0;
    const target = profile.rating + tierOffset + U.gauss() * 1.1;
    const attrs = {
      mek: U.clamp(Math.round(target + U.randRange(-4, 4)), 50, 99),
      mak: U.clamp(Math.round(target + U.randRange(-4, 4)), 50, 99),
      tw: U.clamp(Math.round(target + U.randRange(-4, 4)), 50, 99),
      men: U.clamp(Math.round(target + U.randRange(-5, 5)), 50, 99),
    };
    const heroRole = D.ROLES[role].heroRole;
    const ownHeroes = U.shuffle(D.HEROES.filter((h) => h.role === heroRole));
    const mastery = {};
    D.HEROES.forEach((hero) => {
      mastery[hero.id] = U.randInt(22, 48);
    });
    ownHeroes.forEach((hero, index) => {
      const top = index === 0 ? U.randInt(86, 96) : index === 1 ? U.randInt(74, 88) : U.randInt(58, 78);
      mastery[hero.id] = U.clamp(Math.round(top - (82 - target) * 0.6), 40, 99);
    });
    const placementFactor = 1.25 - (placement - 1) * 0.06;
    const baseSalary = tier === "star" ? U.randRange(110, 160) : tier === "sub" ? U.randRange(18, 30) : U.randRange(55, 90);
    return {
      id: `${teamId}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "")}`,
      name,
      teamId,
      role,
      tier,
      age,
      attrs,
      ovr: overallOf(attrs),
      potential: U.clamp(Math.round(overallOf(attrs) + (age <= 20 ? U.randRange(4, 9) : age <= 22 ? U.randRange(1, 5) : U.randRange(-1, 2))), 60, 99),
      mastery,
      salary: Math.round(baseSalary * placementFactor),
      contractEnd: 19 + U.randInt(0, 2),
      morale: U.randInt(68, 84),
      form: 0,
      stamina: U.randInt(88, 100),
      stats: { games: 0, wins: 0, kills: 0, deaths: 0, assists: 0, mvp: 0 },
    };
  }

  function pickLineup(team, players) {
    const lineup = {};
    D.ROLE_ORDER.forEach((role) => {
      const candidates = team.playerIds.map((id) => players[id]).filter((p) => p.role === role);
      candidates.sort((a, b) => b.ovr - a.ovr);
      if (candidates[0]) lineup[role] = candidates[0].id;
    });
    D.ROLE_ORDER.forEach((role) => {
      if (!lineup[role]) {
        const used = new Set(Object.values(lineup));
        const spare = team.playerIds.map((id) => players[id]).filter((p) => !used.has(p.id)).sort((a, b) => b.ovr - a.ovr)[0];
        if (spare) lineup[role] = spare.id;
      }
    });
    return lineup;
  }

  function teamRating(state, teamId) {
    const team = state.teams[teamId];
    const ids = D.ROLE_ORDER.map((role) => team.lineup[role]).filter(Boolean);
    return U.round(U.sum(ids, (id) => state.players[id].ovr) / Math.max(1, ids.length), 1);
  }

  function boardTarget(place) {
    if (place <= 2) return { maxPlace: 2, text: "Minimal masuk Grand Final (Top 2)" };
    if (place <= 4) return { maxPlace: 4, text: "Minimal finis Top 4" };
    if (place <= 6) return { maxPlace: 6, text: "Lolos ke playoff (Top 6)" };
    return { maxPlace: 6, text: "Bangkit dan lolos ke playoff (Top 6)" };
  }

  function newCareer(options) {
    const seedValue = options.seed || Math.floor(Math.random() * 2 ** 31);
    U.seed(seedValue);
    const difficulty = DIFFICULTY[options.difficulty] ? options.difficulty : "normal";
    const state = {
      version: SAVE_VERSION,
      id: U.uid("career"),
      managerName: (options.managerName || "Manajer").slice(0, 24),
      difficulty,
      createdAt: new Date().toISOString(),
      savedAt: null,
      season: 19,
      week: 1,
      absWeek: 1,
      phase: "regular",
      userTeamId: options.teamId,
      teams: {},
      players: {},
      heroes: {},
      patch: null,
      patchHistory: [],
      matches: {},
      slots: [],
      slotIndex: 0,
      pendingMatchId: null,
      heroStats: {},
      finance: null,
      inbox: [],
      training: { focus: "seimbang", intensity: "normal", heroId: null },
      tactic: "seimbang",
      board: { confidence: 60, target: null },
      seasonHistory: [],
      lastWeekSummary: null,
      rng: 0,
    };

    D.TEAMS.forEach((base) => {
      const profile = D.PLACEMENT_PROFILE[base.place];
      const team = {
        id: base.id,
        name: base.name,
        tag: base.tag,
        logo: base.logo,
        color: base.color,
        coach: base.coach,
        coachRating: U.clamp(Math.round(84 - (base.place - 1) * 1.6 + U.randRange(-3, 3)), 60, 92),
        lastSeason: { place: base.place, record: base.record, regRank: base.regRank, note: base.note },
        popularity: profile.popularity,
        fans: profile.fans,
        playerIds: [],
        lineup: {},
        tactic: U.pick(["seimbang", "agresif", "late", "objektif"]),
      };
      D.ROSTERS[base.id].forEach((entry) => {
        const player = makePlayer(base.id, entry, profile, base.place);
        if (team.id !== options.teamId && DIFFICULTY[difficulty].aiBonus) {
          Object.keys(player.attrs).forEach((key) => {
            player.attrs[key] = U.clamp(Math.round(player.attrs[key] + DIFFICULTY[difficulty].aiBonus), 45, 99);
          });
          player.ovr = overallOf(player.attrs);
        }
        state.players[player.id] = player;
        team.playerIds.push(player.id);
      });
      team.lineup = pickLineup(team, state.players);
      state.teams[team.id] = team;
    });

    const userTeam = state.teams[options.teamId];
    state.board.target = boardTarget(userTeam.lastSeason.place);
    state.tactic = "seimbang";

    G.patch.init(state);
    G.league.startSeason(state);
    G.finance.init(state, DIFFICULTY[difficulty].cash);

    addMessage(state, "board", `Selamat datang di ${userTeam.name}`,
      `Halo ${state.managerName}. Manajemen menunjuk Anda sebagai manajer ${userTeam.name} untuk MPL Season ${state.season}.\n\n` +
      `Musim lalu (S18): ${userTeam.lastSeason.note}\n` +
      `Target manajemen musim ini: ${state.board.target.text}.\n\n` +
      `Jaga juga keuangan tim: saldo awal ${U.money(state.finance.balance)}. Saldo negatif terus-menerus akan menurunkan kepercayaan manajemen.`);
    addMessage(state, "patch", `Patch ${state.patch.version} berlaku`, G.patch.notesText(state.patch));

    state.rng = U.getSeed();
    current = state;
    return state;
  }

  function addMessage(state, type, title, body, extra) {
    state.inbox.unshift(Object.assign({
      id: U.uid("msg"),
      season: state.season,
      week: state.week,
      type,
      title,
      body,
      read: false,
    }, extra || {}));
    if (state.inbox.length > 120) state.inbox.length = 120;
  }

  function get() {
    return current;
  }
  function set(state) {
    current = state;
    if (state) U.seed(state.rng || 1);
  }

  function summaryOf(state) {
    const team = state.teams[state.userTeamId];
    return {
      managerName: state.managerName,
      teamName: team.name,
      logo: team.logo,
      season: state.season,
      week: state.week,
      phase: state.phase,
      balance: state.finance.balance,
      savedAt: state.savedAt,
    };
  }

  function save(slot) {
    const state = current;
    if (!state) return false;
    state.rng = U.getSeed();
    state.savedAt = new Date().toISOString();
    const payload = JSON.stringify({ summary: summaryOf(state), state });
    try {
      localStorage.setItem(SAVE_PREFIX + slot, payload);
      return true;
    } catch (e) {
      console.error("Save failed", e);
      return false;
    }
  }

  function autosave() {
    if (settings().autosave) save("auto");
  }

  function listSaves() {
    return ["auto"].concat(SLOTS).map((slot) => {
      const raw = localStorage.getItem(SAVE_PREFIX + slot);
      if (!raw) return { slot, empty: true };
      try {
        return { slot, summary: JSON.parse(raw).summary };
      } catch (e) {
        return { slot, corrupt: true };
      }
    });
  }

  function validate(state) {
    return state && state.version === SAVE_VERSION && state.teams && state.players && state.finance && state.userTeamId;
  }

  function load(slot) {
    const raw = localStorage.getItem(SAVE_PREFIX + slot);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!validate(parsed.state)) throw new Error("Data simpanan tidak valid atau dari versi lain.");
    set(parsed.state);
    return parsed.state;
  }

  function deleteSave(slot) {
    localStorage.removeItem(SAVE_PREFIX + slot);
  }

  function exportJson() {
    current.rng = U.getSeed();
    return JSON.stringify({ summary: summaryOf(current), state: current });
  }

  function importJson(text) {
    const parsed = JSON.parse(text);
    if (!validate(parsed.state)) throw new Error("File bukan simpanan karier yang valid.");
    set(parsed.state);
    return parsed.state;
  }

  function resetAll() {
    Object.keys(localStorage).filter((key) => key.startsWith("mmm_")).forEach((key) => localStorage.removeItem(key));
  }

  return {
    DIFFICULTY, SLOTS, settings, saveSettings, newCareer, get, set, save, autosave, listSaves, load, deleteSave,
    exportJson, importJson, resetAll, addMessage, teamRating, overallOf, pickLineup, boardTarget,
  };
})();
