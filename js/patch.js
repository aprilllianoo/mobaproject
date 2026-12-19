window.G = window.G || {};

G.patch = (function () {
  const U = G.util;
  const D = G.data;
  const PATCH_WEEKS = [4, 7, 10];

  const CURVE_LABEL = { early: "Early game", mid: "Mid game", late: "Late game" };
  const META_FLAVOR = {
    early: "Gold dari Turtle dinaikkan dan tower pertama lebih rapuh. Tim yang agresif sejak menit awal diuntungkan.",
    mid: "Respawn Lord dipercepat sedikit. Perebutan objektif di menit 6 sampai 12 jadi kunci.",
    late: "Item pertahanan diperkuat dan durasi game cenderung lebih panjang. Hero scaling diuntungkan.",
  };
  const BUFF_LINES = [
    "Damage Skill 1 naik",
    "Cooldown Ultimate dikurangi",
    "HP dasar ditambah",
    "Efek pasif diperkuat",
    "Durasi crowd control Skill 2 diperpanjang",
    "Kecepatan gerak dasar naik",
  ];
  const NERF_LINES = [
    "Damage Ultimate dikurangi",
    "Cooldown Skill 2 dinaikkan",
    "Armor dasar dikurangi",
    "Efek pasif dilemahkan",
    "Jangkauan Skill 1 diperpendek",
    "Regenerasi mana dikurangi",
  ];

  function tierOf(strength) {
    if (strength >= 1.06) return "S";
    if (strength >= 1.025) return "A";
    if (strength >= 0.99) return "B";
    if (strength >= 0.965) return "C";
    return "D";
  }

  function init(state) {
    state.heroes = {};
    D.HEROES.forEach((hero) => {
      state.heroes[hero.id] = { strength: hero.base };
    });
    state.patch = {
      version: `${state.season}.1`,
      number: 1,
      season: state.season,
      startWeek: 1,
      meta: "early",
      changes: [],
      intro: "Patch pembuka musim. Kekuatan hero mengikuti meta MPL ID S18: Atlas, Nolan, dan Obsidia jadi prioritas pick/ban, disusul Claude dan Selena.",
    };
    state.patchHistory = [snapshot(state)];
  }

  function snapshot(state) {
    const tiers = {};
    D.HEROES.forEach((hero) => {
      tiers[hero.id] = U.round(state.heroes[hero.id].strength, 3);
    });
    return { version: state.patch.version, season: state.season, week: state.patch.startWeek, meta: state.patch.meta, strengths: tiers };
  }

  function seasonPerformance(state, heroId) {
    const stats = state.heroStats[heroId] || { picks: 0, bans: 0, wins: 0 };
    const games = Math.max(1, state.heroStats.__games || 0);
    return {
      pickRate: stats.picks / games,
      banRate: stats.bans / games,
      winRate: stats.picks > 0 ? stats.wins / stats.picks : 0.5,
      picks: stats.picks,
    };
  }

  function newPatch(state, opts) {
    const majorReset = opts && opts.newSeason;
    const number = majorReset ? 1 : state.patch.number + 1;
    const changes = [];
    const candidates = D.HEROES.map((hero) => ({ hero, perf: seasonPerformance(state, hero.id), strength: state.heroes[hero.id].strength }));

    const overperformers = candidates
      .filter((c) => (c.perf.picks >= 6 && c.perf.winRate >= 0.56) || c.perf.banRate >= 0.55 || c.strength >= 1.075)
      .sort((a, b) => b.strength - a.strength);
    const underperformers = candidates
      .filter((c) => (c.perf.pickRate < 0.25 && c.perf.banRate < 0.1) || (c.perf.picks >= 6 && c.perf.winRate <= 0.44) || c.strength <= 0.97)
      .filter((c) => !overperformers.includes(c))
      .sort((a, b) => a.strength - b.strength);

    U.shuffle(overperformers).slice(0, U.randInt(1, 3)).forEach((c) => {
      changes.push({ heroId: c.hero.id, type: "nerf", delta: -U.round(U.randRange(0.015, 0.045), 3), line: U.pick(NERF_LINES) });
    });
    U.shuffle(underperformers).filter((c) => !changes.some((ch) => ch.heroId === c.hero.id)).slice(0, U.randInt(2, 3)).forEach((c) => {
      changes.push({ heroId: c.hero.id, type: "buff", delta: U.round(U.randRange(0.015, 0.045), 3), line: U.pick(BUFF_LINES) });
    });
    const untouched = D.HEROES.filter((hero) => !changes.some((ch) => ch.heroId === hero.id));
    if (untouched.length && U.rand() < 0.6) {
      const hero = U.pick(untouched);
      const isBuff = U.rand() < 0.5;
      changes.push({ heroId: hero.id, type: "penyesuaian", delta: U.round((isBuff ? 1 : -1) * U.randRange(0.005, 0.015), 3), line: isBuff ? "Penyesuaian kecil: efek visual dan hitbox Skill 1 diperbaiki" : "Penyesuaian kecil: animasi serangan dasar sedikit diperlambat" });
    }

    changes.forEach((change) => {
      const hero = state.heroes[change.heroId];
      const before = hero.strength;
      hero.strength = U.clamp(U.round(hero.strength + change.delta, 3), 0.9, 1.12);
      change.before = before;
      change.after = hero.strength;
      change.tierBefore = tierOf(before);
      change.tierAfter = tierOf(hero.strength);
    });

    const meta = U.rand() < 0.45 ? state.patch.meta : U.pick(["early", "mid", "late"].filter((m) => m !== state.patch.meta));
    state.patch = {
      version: `${state.season}.${number}`,
      number,
      season: state.season,
      startWeek: state.week,
      meta,
      changes,
      intro: majorReset ? "Patch besar awal musim baru." : `Patch tengah musim. Fokus meta: ${CURVE_LABEL[meta]}.`,
    };
    state.patchHistory.push(snapshot(state));
    return state.patch;
  }

  function notesText(patch) {
    const lines = [patch.intro, "", `Meta: ${CURVE_LABEL[patch.meta]}. ${META_FLAVOR[patch.meta]}`];
    if (patch.changes.length) {
      lines.push("", "Perubahan hero:");
      patch.changes.forEach((change) => {
        const hero = D.HEROES.find((h) => h.id === change.heroId);
        const label = change.type === "buff" ? "BUFF" : change.type === "nerf" ? "NERF" : "PENYESUAIAN";
        lines.push(`- ${hero.name} [${label}]: ${change.line}. Tier ${change.tierBefore} → ${change.tierAfter}.`);
      });
    }
    return lines.join("\n");
  }

  function shouldPatch(week) {
    return PATCH_WEEKS.includes(week);
  }

  return { init, newPatch, notesText, tierOf, shouldPatch, CURVE_LABEL, META_FLAVOR, PATCH_WEEKS };
})();
