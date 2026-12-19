window.G = window.G || {};

G.training = (function () {
  const U = G.util;
  const D = G.data;

  const FOCUS = {
    seimbang: { label: "Seimbang", desc: "Semua atribut naik sedikit." },
    mekanik: { label: "Mekanik", desc: "Fokus kontrol hero dan eksekusi skill." },
    makro: { label: "Makro", desc: "Rotasi, timing objektif, dan game sense." },
    teamwork: { label: "Teamwork", desc: "Koordinasi team fight dan komunikasi." },
    heropool: { label: "Latih hero", desc: "Scrim khusus satu hero, mastery naik cepat." },
    istirahat: { label: "Istirahat", desc: "Pulihkan stamina dan morale, tanpa kenaikan atribut." },
  };
  const INTENSITY = {
    ringan: { label: "Ringan", gain: 0.15, stamina: 2 },
    normal: { label: "Normal", gain: 0.3, stamina: 6 },
    berat: { label: "Berat", gain: 0.45, stamina: 11 },
  };
  const FACILITY_MULT = { 1: 1, 2: 1.2, 3: 1.4 };

  function ageFactor(age) {
    if (age <= 20) return 1.3;
    if (age <= 22) return 1.1;
    if (age <= 24) return 0.9;
    return 0.7;
  }

  function raise(player, key, amount) {
    player.attrs[key] = U.clamp(U.round(player.attrs[key] + amount, 2), 30, 99);
  }

  function applyWeek(state) {
    const team = state.teams[state.userTeamId];
    const plan = state.training;
    const intensity = INTENSITY[plan.intensity] || INTENSITY.normal;
    const facility = FACILITY_MULT[state.finance.facility] || 1;
    team.playerIds.forEach((id) => {
      const player = state.players[id];
      player.stamina = U.clamp(player.stamina + 15, 0, 100);
      if (plan.focus === "istirahat") {
        player.stamina = U.clamp(player.stamina + 15, 0, 100);
        player.morale = U.clamp(player.morale + 3, 0, 100);
        return;
      }
      player.stamina = U.clamp(player.stamina - intensity.stamina, 10, 100);
      const room = player.ovr >= player.potential ? 0.2 : 1;
      const g = intensity.gain * facility * ageFactor(player.age) * room * U.randRange(0.7, 1.3);
      if (plan.focus === "seimbang") {
        ["mek", "mak", "tw", "men"].forEach((key) => raise(player, key, g * 0.7));
      } else if (plan.focus === "heropool") {
        ["mek", "mak", "tw", "men"].forEach((key) => raise(player, key, g * 0.2));
        if (plan.heroId) {
          const hero = G.draft.heroById[plan.heroId];
          const lane = D.HERO_ROLES[hero.role].lane;
          const boost = (player.role === lane ? 2.6 : 0.8) * (intensity.gain / 0.3) * facility;
          player.mastery[plan.heroId] = U.clamp(U.round(player.mastery[plan.heroId] + boost, 1), 0, 99);
        }
      } else {
        const key = { mekanik: "mek", makro: "mak", teamwork: "tw" }[plan.focus];
        raise(player, key, g * 1.6);
        ["mek", "mak", "tw", "men"].filter((k) => k !== key).forEach((k) => raise(player, k, g * 0.25));
      }
      if (player.stamina < 40) player.morale = U.clamp(player.morale - 2, 0, 100);
      player.morale = U.clamp(player.morale + (player.morale < 70 ? 1 : player.morale > 85 ? -1 : 0), 0, 100);
      player.ovr = G.state.overallOf(player.attrs);
    });
  }

  function aiWeek(state, teamId) {
    state.teams[teamId].playerIds.forEach((id) => {
      const player = state.players[id];
      player.stamina = U.clamp(player.stamina + 6, 0, 100);
      if (player.ovr < player.potential) {
        const key = U.pick(["mek", "mak", "tw", "men"]);
        raise(player, key, 0.25 * ageFactor(player.age) * U.rand());
        player.ovr = G.state.overallOf(player.attrs);
      }
      player.morale = U.clamp(player.morale + (player.morale < 70 ? 1 : player.morale > 85 ? -1 : 0), 0, 100);
    });
  }

  function seasonDevelopment(state, player) {
    player.age += 1;
    const delta = player.age <= 22 && player.ovr < player.potential ? U.randRange(0.5, 2.5) : player.age >= 26 ? -U.randRange(0, 1.5) : U.randRange(-0.5, 1);
    ["mek", "mak", "tw", "men"].forEach((key) => raise(player, key, delta * U.randRange(0.6, 1.4)));
    player.ovr = G.state.overallOf(player.attrs);
    player.form = 0;
    player.morale = 72;
    player.stamina = 95;
    player.lastSeasonStats = Object.assign({ season: state.season - 1 }, player.stats);
    player.stats = { games: 0, wins: 0, kills: 0, deaths: 0, assists: 0, mvp: 0 };
    if (player.contractEnd < state.season) {
      player.contractEnd = state.season + 1;
      player.salary = Math.round(player.salary * 1.1);
      if (player.teamId === state.userTeamId) {
        G.state.addMessage(state, "player", `Kontrak ${player.name} diperpanjang`,
          `Kontrak ${player.name} habis dan diperpanjang otomatis sampai Season ${player.contractEnd}. Gaji baru: ${U.money(player.salary)} per bulan.`);
      }
    }
  }

  return { FOCUS, INTENSITY, FACILITY_MULT, applyWeek, aiWeek, seasonDevelopment };
})();
