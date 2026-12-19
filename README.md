# MOBA Career Manager (prototype)

Game manajer karier esports MOBA berbasis browser. Anda memimpin satu dari 9 tim liga, mengatur lineup, latihan, dan taktik, memimpin draft pick/ban, menonton pertandingan, lalu mengelola sponsor dan keuangan tim.

Game fan-made untuk percobaan, tidak berafiliasi dengan Moonton atau MPL. Nama tim dan pemain adalah plesetan.

## Cara main

1. Buka folder ini, lalu klik dua kali `index.html`. Game langsung jalan di browser (Chrome, Edge, Firefox) tanpa instalasi dan tanpa internet.
2. Di menu utama pilih **Career Mode**, isi nama manajer, pilih tingkat kesulitan, lalu pilih tim.
3. Di markas, tekan tombol kanan atas (**Main vs ...** atau **Simulasikan pekan ...**) untuk melanjutkan musim.

Simpanan karier tersimpan di browser (`localStorage`). Untuk pindah perangkat, pakai **Simpan karier → Ekspor ke file**, lalu **Load Career → Pilih file** di perangkat lain.

## Main di HP

Tampilan sudah menyesuaikan layar HP (diuji dengan emulasi Android lebar 412 px). Tapi membuka `index.html` langsung dari file ZIP di HP biasanya tidak jalan: iPhone tidak bisa, dan di Android hasilnya tergantung aplikasi file manager. Cara yang andal adalah memasang game ini online, misalnya lewat GitHub dan Cloudflare Pages, lalu membuka link-nya di browser HP.

Simpanan karier tersimpan per browser. Progres di laptop tidak otomatis pindah ke HP: pakai Ekspor ke file lalu Impor di perangkat lain.

## Fitur

- **Menu utama:** Career Mode, Load Career (3 slot + autosave + impor file), dan Settings (kecepatan simulasi, peluang menang, autosave, hapus data).
- **Pemilihan tim:** 9 tim. Kekuatan, popularitas, fans, dan saldo awal mengikuti klasemen akhir MPL ID Season 18 (juara paling kuat). Target manajemen juga mengikuti posisi musim lalu.
- **Pemain:** roster S18 dengan nama diplesetkan. Atribut Mekanik, Makro, Teamwork, Mental, potensi, mastery per hero, morale, stamina, form, gaji, dan kontrak.
- **Liga:** regular season double round robin (9 pekan, Bo3), lalu playoff 6 tim dengan format S18: Babak 1, upper dan lower bracket, Final Lower dan Grand Final Bo7.
- **Draft:** 2 ban + 5 pick per tim, urutan ala MLBB. AI lawan memilih berdasarkan meta patch, mastery pemain, counter, dan sinergi. Ada saran analis dan tombol auto draft.
- **Pertandingan:** simulasi menit per menit (first blood, Turtle, Lord, team fight, tower), grafik selisih gold, K/D/A per pemain, dan MVP.
- **Patch & meta:** patch baru di pekan 4, 7, 10, dan tiap awal musim. Hero yang terlalu kuat (win rate atau ban rate tinggi) cenderung di-nerf, yang jarang dipakai cenderung di-buff. Ada tier list S sampai D, statistik pick/ban/win rate musim berjalan, dan kolom referensi S18. Patch awal (19.1) mengikuti meta S18: Atlas, Nolan, dan Obsidia paling kuat, disusul Claude dan Selena.
- **Latihan:** fokus (seimbang, mekanik, makro, teamwork, latih hero tertentu, istirahat), intensitas, dan upgrade fasilitas.
- **Keuangan:** pendapatan (sponsor, bagi hasil liga, merchandise, konten, bonus, hadiah) dan pengeluaran (gaji, staf, gaming house, fasilitas, marketing, konten). Grafik pendapatan vs pengeluaran per pekan, saldo, komposisi, laporan laba rugi per musim, proyeksi, dan buku kas.
- **Sponsor:** slot utama, pendukung, dan mitra. Tawaran baru datang sesuai popularitas, dengan bonus menang seri, lolos playoff, dan juara. Kontrak bisa diakhiri dengan penalti.
- **Kotak masuk:** pesan manajemen, patch notes, tawaran sponsor, berita, dan hasil pertandingan.

## Hero sementara (15)

| Role | Hero |
|---|---|
| Assassin (Jungler) | Ling, Nolan, Suyou |
| Marksman (Gold Lane) | Obsidia, Lesley, Claude |
| Tank/Support (Roamer) | Kalea, Floryn, Atlas |
| Fighter (EXP Lane) | Cici, Ruby, Arlott |
| Mage (Mid Lane) | Lylia, Xavier, Selena |

Pasangan gambar dan nama hero ditebak dari tampilan gambar (`docs/hero-mapping-preview.jpg`). Yang paling tidak pasti: Nolan, Obsidia, dan Suyou. Kalau ada yang tertukar, cukup ganti nama file di `assets/heroes/`.

Dengan hanya 15 hero, setiap game memakai 14 hero (10 pick + 4 ban), jadi angka pick dan ban per hero akan tinggi. Statistik meta makin bermakna setelah hero ditambah.

## Data MPL ID Season 18 yang dipakai

- Juara playoff: Bigetron by Vitality (menang 4-3 atas NAVI di Grand Final). Peringkat akhir: BTR, NAVI, TLID, AE, EVOS, ONIC, Dewa United, RRQ, Geek Fam.
- Regular season: TLID 12-4, NAVI 12-4, AE 10-6, BTR 10-6, EVOS 8-8, ONIC 7-9, Dewa 5-11, RRQ 4-12, Geek Fam 4-12.
- Roster dari pemberitaan media. Beberapa sumber berbeda soal pemain cadangan dan posisi.
- Statistik hero sebagian (Atlas, Nolan, Obsidia, Claude, Selena, Lylia, Suyou). Angka berbeda antar sumber, dan hero lain tidak masuk 20 besar.

Sumber: [ANTARA](https://www.antaranews.com/berita/5840395/bigetron-juara-mpl-indonesia-season-18), [Kompas Tekno](https://tekno.kompas.com/read/2026/10/19/09330057/klasemen-akhir-mpl-id-s18-regular-season-team-liquid-id-teratas-tiga-tim-gagal), [Dot Esports](https://dotesports.com/mobile-legends/news/mpl-id-season-18-rosters-teams-players), [Duniagames](https://duniagames.co.id/amp/discover/article/roster-mpl-id-s18-lengkap-susunan-9-tim-terbaru), [NAVI](https://navi.gg/en/publications/mbll-navi-mpl-season-18-runners-up), [mlbbhub](https://mlbbhub.com/mpl/id/stats), [metammo](https://metammo.com/mobile-legends-guide/esports-meta), [MLBBDex](https://mlbbdex.com/en/esports/mpl-id-season-18), [Liquipedia](https://liquipedia.net/mobilelegends/MPL/Indonesia/Season_18).

Semua angka keuangan (gaji, sponsor, hadiah) adalah nilai game, bukan data asli.

## Struktur file

```
index.html          halaman game
css/style.css       tampilan
js/data.js          tim, roster, hero, referensi S18, katalog sponsor, konstanta keuangan
js/util.js          RNG, format rupiah, helper
js/state.js         karier baru, simpan/muat, settings
js/patch.js         patch, meta, tier
js/draft.js         urutan draft dan AI pick/ban
js/match.js         kekuatan tim dan simulasi game/seri
js/training.js      latihan dan perkembangan pemain
js/finance.js       sponsor, arus kas, laporan
js/league.js        jadwal, klasemen, playoff, pergantian pekan dan musim
js/charts.js        grafik SVG
js/ui.js            menu utama, pilih tim, load, settings
js/hub.js           markas dan semua tab
js/matchui.js       persiapan, draft, live match
assets/             logo tim dan potret hero (WebP)
```

## Ide lanjutan

Bursa transfer dan perpanjangan kontrak manual, lebih banyak hero, staf pelatih yang bisa direkrut, dan turnamen internasional (MSC/M-series).
