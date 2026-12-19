window.G = window.G || {};

G.data = (function () {
  const ROLES = {
    exp: { label: "EXP Lane", short: "EXP", heroRole: "fighter" },
    jungle: { label: "Jungler", short: "JGL", heroRole: "assassin" },
    mid: { label: "Mid Lane", short: "MID", heroRole: "mage" },
    gold: { label: "Gold Lane", short: "GOLD", heroRole: "marksman" },
    roam: { label: "Roamer", short: "ROAM", heroRole: "support" },
  };
  const ROLE_ORDER = ["exp", "jungle", "mid", "gold", "roam"];

  const HERO_ROLES = {
    assassin: { label: "Assassin", lane: "jungle" },
    marksman: { label: "Marksman", lane: "gold" },
    support: { label: "Tank/Support", lane: "roam" },
    fighter: { label: "Fighter", lane: "exp" },
    mage: { label: "Mage", lane: "mid" },
  };

  const HEROES = [
    { id: "ling", name: "Ling", role: "assassin", curve: "late", style: "Mobilitas tinggi, kuat di late game", base: 0.995 },
    { id: "nolan", name: "Nolan", role: "assassin", curve: "early", style: "Burst cepat, kuat invade awal", base: 1.08 },
    { id: "suyou", name: "Suyou", role: "assassin", curve: "mid", style: "Fleksibel, eksekutor team fight", base: 0.965 },
    { id: "obsidia", name: "Obsidia", role: "marksman", curve: "mid", style: "Damage stabil, aman di lane", base: 1.07 },
    { id: "lesley", name: "Lesley", role: "marksman", curve: "late", style: "Poke jarak jauh, butuh perlindungan", base: 0.975 },
    { id: "claude", name: "Claude", role: "marksman", curve: "late", style: "Raja team fight late game", base: 1.045 },
    { id: "kalea", name: "Kalea", role: "support", curve: "mid", style: "Frontline dengan sustain", base: 1.01 },
    { id: "floryn", name: "Floryn", role: "support", curve: "late", style: "Heal global, menahan tempo lawan", base: 0.99 },
    { id: "atlas", name: "Atlas", role: "support", curve: "early", style: "Inisiator team fight terbaik", base: 1.08 },
    { id: "cici", name: "Cici", role: "fighter", curve: "early", style: "Lincah dan tahan lama di lane", base: 0.99 },
    { id: "ruby", name: "Ruby", role: "fighter", curve: "mid", style: "Sustain dan crowd control", base: 0.985 },
    { id: "arlott", name: "Arlott", role: "fighter", curve: "early", style: "Dash agresif, pick-off", base: 1.0 },
    { id: "lylia", name: "Lylia", role: "mage", curve: "mid", style: "Zoning dan damage area", base: 1.0 },
    { id: "xavier", name: "Xavier", role: "mage", curve: "late", style: "Jangkauan sangat jauh", base: 0.98 },
    { id: "selena", name: "Selena", role: "mage", curve: "early", style: "Pick-off dengan stun jarak jauh", base: 1.03 },
  ];

  const COUNTERS = {
    ling: ["lesley", "obsidia"],
    nolan: ["claude", "lylia"],
    suyou: ["xavier", "lesley"],
    obsidia: ["kalea", "ruby"],
    lesley: ["floryn", "lylia"],
    claude: ["kalea", "ruby"],
    kalea: ["ling", "nolan"],
    floryn: ["selena", "nolan"],
    atlas: ["ling", "suyou"],
    cici: ["xavier", "suyou"],
    ruby: ["cici", "nolan"],
    arlott: ["lylia", "lesley"],
    lylia: ["ruby", "arlott"],
    xavier: ["atlas", "floryn"],
    selena: ["claude", "floryn"],
  };

  const SYNERGIES = [
    ["atlas", "xavier"],
    ["atlas", "claude"],
    ["floryn", "cici"],
    ["selena", "lesley"],
    ["kalea", "obsidia"],
    ["ruby", "lylia"],
    ["nolan", "selena"],
  ];

  const S18_REFERENCE = {
    note: "Referensi dari pemberitaan dan situs statistik publik MPL ID Season 18 (data sebagian, angka berbeda antar sumber). Hero di luar 20 besar tidak tercatat.",
    totalGames: 174,
    heroes: {
      atlas: { picks: 38, bans: 106, winRate: null, source: "mlbbhub" },
      nolan: { picks: 54, bans: 46, winRate: 59.3, source: "metammo, 30 Okt 2026" },
      obsidia: { picks: 38, bans: 23, winRate: 61, source: "mlbbhub, 15 Okt 2026" },
      claude: { picks: 59, bans: 10, winRate: 53, source: "mlbbhub" },
      selena: { picks: 43, bans: 44, winRate: 42, source: "mlbbhub" },
      lylia: { picks: 25, bans: 24, winRate: 44, source: "mlbbhub, 15 Okt 2026" },
      suyou: { picks: 15, bans: 1, winRate: null, source: "mlbbdex (kolom tidak jelas)" },
    },
    topMeta: "Hero paling dominan S18: Freya (paling sering di-ban), Hirara (paling sering dipick), Atlas, Paquito, Fanny.",
  };

  // place = final placement MPL ID S18, record = regular season W-L
  const TEAMS = [
    { id: "smallgetron", name: "SMALLGETRON", tag: "SGT", logo: "smallgetron", color: "#d7263d", place: 1, record: "10-6", regRank: 4, coach: "K Dott",
      note: "Juara MPL ID S18 (menang 4-3 atas NAVY di grand final), juara back-to-back." },
    { id: "navy", name: "NAVY", tag: "NVY", logo: "navy", color: "#f2cf1d", place: 2, record: "12-4", regRank: 2, coach: "YnoTT",
      note: "Runner-up S18, peringkat 2 regular season." },
    { id: "tim-likuid", name: "TIM LIKUID", tag: "TLK", logo: "tim-likuid", color: "#3d6fd1", place: 3, record: "12-4", regRank: 1, coach: "Honjaww",
      note: "Juara regular season S18, finis ke-3 di playoff." },
    { id: "other-ego", name: "OTHER EGO", tag: "OEG", logo: "other-ego", color: "#e0303e", place: 4, record: "10-6", regRank: 3, coach: "Xepherr",
      note: "Finis ke-4, tersingkir di semifinal lower bracket." },
    { id: "ewos", name: "EWOS ESPORT", tag: "EWS", logo: "ewos-esport", color: "#2a8fe0", place: 5, record: "8-8", regRank: 5, coach: "Aldoo",
      note: "Tersingkir di babak pertama playoff." },
    { id: "onic", name: "ONIC", tag: "ONIC", logo: "onic", color: "#ffd21f", place: 6, record: "7-9", regRank: 6, coach: "CeWe",
      note: "Tersingkir di babak pertama playoff." },
    { id: "god-united", name: "GOD UNITED", tag: "GOD", logo: "god-united", color: "#d6a83a", place: 7, record: "5-11", regRank: 7, coach: "Coach Dimas",
      note: "Gagal lolos playoff." },
    { id: "r2q", name: "R2Q", tag: "R2Q", logo: "r2q", color: "#f28c1b", place: 8, record: "4-12", regRank: 8, coach: "Adii",
      note: "Gagal lolos playoff." },
    { id: "gaak-fam", name: "GAAK FAM", tag: "GAAK", logo: "gaak-fam", color: "#e8423c", place: 9, record: "4-12", regRank: 9, coach: "Coach Bimo",
      note: "Gagal lolos playoff." },
  ];

  // Strength, popularity, fans, starting cash and salary scale follow last season's final placement.
  const PLACEMENT_PROFILE = {
    1: { rating: 82.6, popularity: 92, fans: 3.4, cash: 9000 },
    2: { rating: 82.2, popularity: 88, fans: 3.0, cash: 8200 },
    3: { rating: 81.9, popularity: 85, fans: 2.8, cash: 7600 },
    4: { rating: 81.0, popularity: 80, fans: 2.3, cash: 6800 },
    5: { rating: 79.9, popularity: 74, fans: 2.0, cash: 6000 },
    6: { rating: 79.5, popularity: 72, fans: 1.9, cash: 5600 },
    7: { rating: 78.2, popularity: 62, fans: 1.2, cash: 4600 },
    8: { rating: 77.7, popularity: 60, fans: 1.1, cash: 4200 },
    9: { rating: 77.1, popularity: 55, fans: 0.9, cash: 3600 },
  };

  // Player names are light parodies of the MPL ID S18 rosters. tier: star / starter / sub
  const ROSTERS = {
    smallgetron: [
      ["Shogon", "exp", "star", 21], ["Nnaell", "jungle", "starter", 20], ["Morenno", "mid", "starter", 22],
      ["EMMAN", "gold", "starter", 21], ["Fynn", "roam", "starter", 23], ["Migel", "exp", "sub", 19],
    ],
    navy: [
      ["Karzz", "exp", "starter", 22], ["Joshuwa", "jungle", "star", 18], ["Jiizy", "mid", "starter", 21],
      ["Zeon", "gold", "starter", 22], ["APHROO", "roam", "starter", 23], ["Andoryuu", "jungle", "sub", 22], ["Febbz", "exp", "sub", 19],
    ],
    "tim-likuid": [
      ["Arran", "exp", "starter", 21], ["Kevinn", "jungle", "star", 20], ["Drichell", "mid", "starter", 22],
      ["Kevenn", "gold", "starter", 20], ["Lyony", "roam", "starter", 21], ["Anavver", "mid", "sub", 19],
    ],
    "other-ego": [
      ["Ninno", "exp", "starter", 21], ["Afan", "jungle", "starter", 20], ["Dalvinn", "mid", "star", 21],
      ["Dingaray", "gold", "starter", 22], ["Aleksander", "roam", "starter", 23], ["Reyyy", "jungle", "sub", 20],
      ["Haliem", "roam", "sub", 19], ["Ivaan", "gold", "sub", 19],
    ],
    ewos: [
      ["Rendyyy", "exp", "starter", 21], ["Albertto", "jungle", "star", 23], ["DrianV", "mid", "starter", 21],
      ["Erllan", "gold", "starter", 21], ["Mueza", "roam", "starter", 22], ["Vel", "exp", "sub", 20], ["Ryzza", "mid", "sub", 19],
    ],
    onic: [
      ["Lutpii", "exp", "starter", 21], ["Kairy", "jungle", "star", 23], ["SANS", "mid", "star", 24],
      ["Kelraa", "gold", "starter", 22], ["Keyboy", "roam", "star", 25], ["Samuell", "roam", "sub", 20],
    ],
    "god-united": [
      ["QIINN", "exp", "starter", 21], ["Kaynn", "jungle", "starter", 21], ["Okta", "mid", "starter", 22],
      ["Maybee", "gold", "starter", 21], ["Itoshi Kezu", "roam", "starter", 20], ["Hazel", "jungle", "sub", 20], ["RuL Goodd", "exp", "sub", 22],
    ],
    r2q: [
      ["Lynchh", "exp", "starter", 21], ["Demonkyte", "jungle", "star", 20], ["Rinzz", "mid", "starter", 21],
      ["Arthurr", "gold", "starter", 21], ["Idokk", "roam", "starter", 22], ["Claay", "mid", "sub", 23], ["Kurokyy", "gold", "sub", 20],
    ],
    "gaak-fam": [
      ["MarseL", "exp", "starter", 21], ["Nazzara", "jungle", "starter", 20], ["A B O I", "mid", "starter", 22],
      ["KennzySky", "gold", "starter", 21], ["AudyTzzy", "roam", "starter", 21], ["Febrii", "exp", "sub", 20],
    ],
  };

  const SPONSOR_CATALOG = [
    { id: "telenusa", brand: "TeleNusa", industry: "Telekomunikasi", slot: "utama", weekly: 120, minPop: 82 },
    { id: "bankkita", brand: "BankKita Digital", industry: "Perbankan", slot: "utama", weekly: 100, minPop: 74 },
    { id: "petir", brand: "Petir Energy", industry: "Minuman energi", slot: "utama", weekly: 85, minPop: 64 },
    { id: "miejagoan", brand: "Mie Jagoan", industry: "Makanan", slot: "utama", weekly: 70, minPop: 52 },
    { id: "rakitpc", brand: "RakitPC.id", industry: "Komputer", slot: "utama", weekly: 55, minPop: 40 },
    { id: "hpturbo", brand: "HP Turbo X", industry: "Smartphone", slot: "pendukung", weekly: 45, minPop: 70 },
    { id: "ojol", brand: "Ojol Ngebut", industry: "Transportasi", slot: "pendukung", weekly: 40, minPop: 62 },
    { id: "kuotahemat", brand: "Kuota Hemat", industry: "Provider data", slot: "pendukung", weekly: 34, minPop: 55 },
    { id: "kopikenceng", brand: "Kopi Kenceng", industry: "Minuman", slot: "pendukung", weekly: 30, minPop: 48 },
    { id: "snackkriuk", brand: "Snack Kriuk", industry: "Makanan ringan", slot: "pendukung", weekly: 26, minPop: 40 },
    { id: "gamepadpro", brand: "Gamepad Pro", industry: "Aksesori", slot: "pendukung", weekly: 22, minPop: 35 },
    { id: "kursijuragan", brand: "Kursi Juragan", industry: "Furnitur gaming", slot: "mitra", weekly: 17, minPop: 50 },
    { id: "headset", brand: "Headset Senyap", industry: "Audio", slot: "mitra", weekly: 15, minPop: 45 },
    { id: "tokojersey", brand: "Toko Jersey Kita", industry: "Apparel", slot: "mitra", weekly: 13, minPop: 38 },
    { id: "airsegar", brand: "Air Segar", industry: "Air mineral", slot: "mitra", weekly: 11, minPop: 30 },
    { id: "laundry", brand: "Laundry Kilat", industry: "Jasa", slot: "mitra", weekly: 8, minPop: 20 },
  ];
  const SPONSOR_SLOTS = { utama: 1, pendukung: 2, mitra: 2 };

  const FINANCE = {
    leagueShareWeekly: 60,
    staffWeekly: 60,
    houseWeekly: 45,
    contentCostWeekly: 20,
    facilityUpkeep: { 1: 10, 2: 25, 3: 45 },
    facilityUpgradeCost: { 2: 900, 3: 1800 },
    marketing: { rendah: 10, normal: 30, tinggi: 70 },
    merchPerMillionFans: 15,
    contentPerMillionFans: 12,
    prizeByPlace: { 1: 1600, 2: 900, 3: 600, 4: 450, 5: 300, 6: 300, 7: 200, 8: 200, 9: 200 },
    regularSeasonWinnerBonus: 100,
  };

  const INCOME_LABELS = {
    sponsor: "Sponsor",
    league: "Bagi hasil liga",
    merch: "Merchandise",
    content: "Konten & streaming",
    bonus: "Bonus sponsor",
    prize: "Hadiah turnamen",
  };
  const EXPENSE_LABELS = {
    salaries: "Gaji pemain",
    staff: "Gaji staf",
    house: "Gaming house & operasional",
    facility: "Fasilitas latihan",
    marketing: "Marketing",
    content: "Produksi konten",
    upgrade: "Investasi fasilitas",
  };

  return {
    ROLES, ROLE_ORDER, HERO_ROLES, HEROES, COUNTERS, SYNERGIES, S18_REFERENCE,
    TEAMS, PLACEMENT_PROFILE, ROSTERS, SPONSOR_CATALOG, SPONSOR_SLOTS, FINANCE,
    INCOME_LABELS, EXPENSE_LABELS,
  };
})();
