window.G = window.G || {};

G.finance = (function () {
  const U = G.util;
  const D = G.data;
  const F = D.FINANCE;
  const EXPENSE_LABELS = Object.assign({}, D.EXPENSE_LABELS, { penalty: "Penalti kontrak" });

  function makeContract(state, entry, opts) {
    const team = state.teams[state.userTeamId];
    const scale = Math.sqrt(Math.max(team.popularity, 20) / 80);
    const weekly = Math.round(entry.weekly * scale * (opts && opts.factor ? opts.factor : 1));
    const duration = (opts && opts.duration) || U.pick([14, 21, 28]);
    return {
      id: U.uid("spn"),
      catalogId: entry.id,
      brand: entry.brand,
      industry: entry.industry,
      slot: entry.slot,
      weekly,
      winBonus: Math.max(2, Math.round(weekly * 0.1)),
      playoffBonus: Math.round(weekly * 0.6),
      titleBonus: Math.round(weekly * 1.5),
      duration,
      startAbs: state.absWeek,
      endAbs: state.absWeek + duration - 1,
    };
  }

  function init(state, cashMultiplier) {
    const team = state.teams[state.userTeamId];
    const profile = D.PLACEMENT_PROFILE[team.lastSeason.place];
    const balance = Math.round(profile.cash * cashMultiplier);
    state.finance = {
      balance,
      facility: 1,
      marketing: "normal",
      sponsors: [],
      offers: [],
      ledger: [],
      pending: { income: {}, expense: {} },
      negativeWeeks: 0,
      seasonStart: { season: state.season, balance },
    };
    const place = team.lastSeason.place;
    const wanted = place <= 3 ? { utama: 1, pendukung: 2, mitra: 1 } : place <= 6 ? { utama: 1, pendukung: 1, mitra: 1 } : { utama: 1, pendukung: 0, mitra: 1 };
    Object.keys(wanted).forEach((slot) => {
      const options = D.SPONSOR_CATALOG.filter((s) => s.slot === slot && s.minPop <= team.popularity).sort((a, b) => b.weekly - a.weekly);
      options.slice(0, wanted[slot]).forEach((entry) => {
        state.finance.sponsors.push(makeContract(state, entry, { duration: 28, factor: 1 }));
      });
    });
  }

  function addIncome(state, category, amount) {
    const pending = state.finance.pending.income;
    pending[category] = (pending[category] || 0) + amount;
  }
  function addExpense(state, category, amount) {
    const pending = state.finance.pending.expense;
    pending[category] = (pending[category] || 0) + amount;
  }

  function pendingExpenseTotal(state) {
    return U.sum(Object.values(state.finance.pending.expense));
  }

  function recurringIncome(state) {
    const team = state.teams[state.userTeamId];
    return {
      sponsor: U.sum(state.finance.sponsors, (s) => s.weekly),
      league: F.leagueShareWeekly,
      merch: Math.round(team.fans * F.merchPerMillionFans * (0.7 + team.popularity / 200)),
      content: Math.round(team.fans * F.contentPerMillionFans * (0.8 + team.popularity / 250)),
    };
  }

  function recurringExpense(state) {
    const team = state.teams[state.userTeamId];
    return {
      salaries: Math.round(U.sum(team.playerIds, (id) => state.players[id].salary) / 4),
      staff: F.staffWeekly,
      house: F.houseWeekly,
      facility: F.facilityUpkeep[state.finance.facility],
      marketing: F.marketing[state.finance.marketing],
      content: F.contentCostWeekly,
    };
  }

  function writeEntry(state, label, income, expense) {
    const totalIn = U.sum(Object.values(income));
    const totalOut = U.sum(Object.values(expense));
    state.finance.balance = Math.round(state.finance.balance + totalIn - totalOut);
    const entry = { season: state.season, week: state.week, label, income, expense, totalIn, totalOut, net: totalIn - totalOut, balance: state.finance.balance };
    state.finance.ledger.push(entry);
    state.finance.pending = { income: {}, expense: {} };
    return entry;
  }

  function merge(a, b) {
    const out = Object.assign({}, a);
    Object.keys(b).forEach((key) => {
      out[key] = (out[key] || 0) + b[key];
    });
    return out;
  }

  function processWeek(state) {
    const team = state.teams[state.userTeamId];
    const income = merge(recurringIncome(state), state.finance.pending.income);
    const expense = merge(recurringExpense(state), state.finance.pending.expense);
    const entry = writeEntry(state, `Pekan ${state.week}`, income, expense);

    const marketingEffect = { rendah: [-0.001, -0.15], normal: [0.002, 0.1], tinggi: [0.006, 0.35] }[state.finance.marketing];
    team.fans = U.round(team.fans * (1 + marketingEffect[0]), 3);
    team.popularity = U.clamp(U.round(team.popularity + marketingEffect[1], 1), 10, 100);

    const expiring = state.finance.sponsors.filter((s) => s.endAbs <= state.absWeek);
    if (expiring.length) {
      state.finance.sponsors = state.finance.sponsors.filter((s) => s.endAbs > state.absWeek);
      expiring.forEach((s) => {
        G.state.addMessage(state, "sponsor", `Kontrak ${s.brand} berakhir`,
          `Kerja sama dengan ${s.brand} (${s.slot}) sudah selesai. Slot sponsor ${s.slot} kini kosong, tunggu tawaran baru di kotak masuk.`);
      });
    }
    return entry;
  }

  function closeLedgerWeek(state, label) {
    const income = state.finance.pending.income;
    const expense = state.finance.pending.expense;
    if (!Object.keys(income).length && !Object.keys(expense).length) return null;
    return writeEntry(state, label, Object.assign({}, income), Object.assign({}, expense));
  }

  function onSeriesResult(state, won) {
    if (!won) return;
    const bonus = U.sum(state.finance.sponsors, (s) => s.winBonus);
    if (bonus > 0) addIncome(state, "bonus", bonus);
  }

  function onSeasonEnd(state, place) {
    let bonus = 0;
    if (place <= 6) bonus += U.sum(state.finance.sponsors, (s) => s.playoffBonus);
    if (place === 1) bonus += U.sum(state.finance.sponsors, (s) => s.titleBonus);
    if (bonus > 0) addIncome(state, "bonus", bonus);
  }

  function slotUsage(state) {
    const usage = {};
    Object.keys(D.SPONSOR_SLOTS).forEach((slot) => {
      usage[slot] = state.finance.sponsors.filter((s) => s.slot === slot).length;
    });
    return usage;
  }

  function maybeOffer(state) {
    const team = state.teams[state.userTeamId];
    const usage = slotUsage(state);
    const hasFreeSlot = Object.keys(D.SPONSOR_SLOTS).some((slot) => usage[slot] < D.SPONSOR_SLOTS[slot]);
    if (state.finance.offers.length >= 3) return;
    if (U.rand() > (hasFreeSlot ? 0.55 : 0.25)) return;
    const busy = new Set(state.finance.sponsors.map((s) => s.catalogId).concat(state.finance.offers.map((o) => o.catalogId)));
    const candidates = D.SPONSOR_CATALOG.filter((s) => !busy.has(s.id) && s.minPop <= team.popularity + 6);
    if (!candidates.length) return;
    const entry = U.weightedPick(candidates, (s) => s.weekly + (usage[s.slot] < D.SPONSOR_SLOTS[s.slot] ? 40 : 0));
    const offer = makeContract(state, entry, { factor: U.randRange(0.85, 1.15) });
    offer.expiresAbs = state.absWeek + 2;
    state.finance.offers.push(offer);
    G.state.addMessage(state, "sponsor", `Tawaran sponsor: ${offer.brand}`,
      `${offer.brand} (${offer.industry}) menawarkan kontrak sponsor ${offer.slot}.\n\n` +
      `Nilai: ${U.money(offer.weekly)} per pekan selama ${offer.duration} pekan.\n` +
      `Bonus: ${U.money(offer.winBonus)} tiap menang seri, ${U.money(offer.playoffBonus)} jika lolos playoff, ${U.money(offer.titleBonus)} jika juara.\n\n` +
      `Tawaran berlaku sampai 2 pekan ke depan. Buka menu Sponsor untuk menerima atau menolak.`, { offerId: offer.id });
  }

  function expireOffers(state) {
    state.finance.offers = state.finance.offers.filter((o) => o.expiresAbs > state.absWeek);
  }

  function acceptOffer(state, offerId) {
    const offer = state.finance.offers.find((o) => o.id === offerId);
    if (!offer) throw new Error("Tawaran sudah tidak berlaku.");
    const usage = slotUsage(state);
    if (usage[offer.slot] >= D.SPONSOR_SLOTS[offer.slot]) {
      throw new Error(`Slot sponsor ${offer.slot} sudah penuh. Akhiri salah satu kontrak ${offer.slot} dulu.`);
    }
    state.finance.offers = state.finance.offers.filter((o) => o.id !== offerId);
    offer.startAbs = state.absWeek;
    offer.endAbs = state.absWeek + offer.duration - 1;
    delete offer.expiresAbs;
    state.finance.sponsors.push(offer);
    const team = state.teams[state.userTeamId];
    team.popularity = U.clamp(team.popularity + 0.5, 10, 100);
    return offer;
  }

  function rejectOffer(state, offerId) {
    state.finance.offers = state.finance.offers.filter((o) => o.id !== offerId);
  }

  function terminationPenalty(sponsor) {
    return Math.round(sponsor.weekly * 2);
  }

  function endSponsor(state, sponsorId) {
    const sponsor = state.finance.sponsors.find((s) => s.id === sponsorId);
    if (!sponsor) return;
    addExpense(state, "penalty", terminationPenalty(sponsor));
    state.finance.sponsors = state.finance.sponsors.filter((s) => s.id !== sponsorId);
  }

  function upgradeFacility(state) {
    const next = state.finance.facility + 1;
    const cost = F.facilityUpgradeCost[next];
    if (!cost) throw new Error("Fasilitas sudah di level maksimal.");
    if (state.finance.balance - pendingExpenseTotal(state) < cost) throw new Error(`Saldo tidak cukup. Butuh ${U.money(cost)}.`);
    addExpense(state, "upgrade", cost);
    state.finance.facility = next;
    return cost;
  }

  function startSeason(state) {
    state.finance.seasonStart = { season: state.season, balance: state.finance.balance };
  }

  function seasonEntries(state, season) {
    return state.finance.ledger.filter((e) => e.season === season);
  }

  function seasonReport(state, season) {
    const entries = seasonEntries(state, season);
    const income = {};
    const expense = {};
    entries.forEach((entry) => {
      Object.keys(entry.income).forEach((k) => { income[k] = (income[k] || 0) + entry.income[k]; });
      Object.keys(entry.expense).forEach((k) => { expense[k] = (expense[k] || 0) + entry.expense[k]; });
    });
    const totalIn = U.sum(Object.values(income));
    const totalOut = U.sum(Object.values(expense));
    const start = state.finance.seasonStart && state.finance.seasonStart.season === season
      ? state.finance.seasonStart.balance
      : (entries[0] ? entries[0].balance - entries[0].net : state.finance.balance);
    return { season, income, expense, totalIn, totalOut, net: totalIn - totalOut, start, end: entries.length ? entries[entries.length - 1].balance : start, weeks: entries.length };
  }

  function projection(state) {
    const income = recurringIncome(state);
    const expense = recurringExpense(state);
    return { income, expense, net: U.sum(Object.values(income)) - U.sum(Object.values(expense)) };
  }

  return {
    init, addIncome, addExpense, processWeek, closeLedgerWeek, onSeriesResult, onSeasonEnd, maybeOffer, expireOffers,
    acceptOffer, rejectOffer, endSponsor, terminationPenalty, upgradeFacility, startSeason, seasonReport, projection,
    slotUsage, recurringIncome, recurringExpense, EXPENSE_LABELS,
  };
})();
