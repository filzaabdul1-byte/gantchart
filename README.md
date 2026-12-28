# Alur — Linimasa Proyek

Aplikasi Gantt chart frontend-native yang dibangun dengan **Next.js (App Router)**, **React**, **TypeScript**, dan **Tailwind CSS v4**, lalu diekspor sebagai situs statis (`output: "export"`). Tidak ada backend: seluruh data proyek hidup di browser.

![Tampilan dashboard Alur](./src/foto-ui/dashboard.png)

## Fitur

- **Linimasa interaktif** — 12 tugas contoh dalam 4 fase (Riset, Desain, Teknologi, Peluncuran) dengan bilah tugas, milestone, penanda hari ini, dan sorotan akhir pekan.
- **Kelola tugas** — tambah lewat tombol, tombol `N`, atau klik dua kali area kosong linimasa; sunting lewat panel detail; hapus dengan dialog konfirmasi.
- **Geser & ubah durasi** — seret bilah untuk memindahkan jadwal, tarik ujung bilah untuk mengubah tanggal mulai/selesai. Semua perubahan punya aksi **Urungkan** lewat notifikasi.
- **Pencarian & filter** — cari berdasarkan nama tugas, anggota, atau catatan; filter per fase.
- **Skala tampilan** — Hari (44 px/hari), Minggu (28 px/hari), atau Bulan (12 px/hari).
- **Statistik proyek** — total tugas, progres keseluruhan, jatuh tempo 14 hari ke depan, dan tugas terlambat.
- **Penyimpanan lokal** — otomatis tersimpan di `localStorage` (`alur.project.v1`) dan bertahan setelah halaman dimuat ulang.
- **Ekspor / impor JSON** — cadangkan proyek atau pindah perangkat; impor memvalidasi isi berkas dan bisa diurungkan.
- **Kembalikan proyek contoh** — reset ke 12 tugas bawaan dengan konfirmasi.
- **Aksesibilitas & responsif** — navigasi keyboard (termasuk `Enter` untuk membuka detail tugas), fokus, `aria-*`, dan tata letak yang aman di layar kecil.

## Pintasan keyboard

| Tombol | Aksi |
| --- | --- |
| `N` | Tugas baru |
| `/` atau `Ctrl/Cmd + K` | Fokus ke pencarian |
| `Esc` | Tutup panel atau dialog |
| `Enter` / `Spasi` pada bilah | Buka detail tugas |

## Menjalankan

Prasyarat: Node.js 20+ dan npm.

```bash
npm install
npm run dev       # http://localhost:3000
```

Pemeriksaan kualitas:

```bash
npm run typecheck
npm run lint
```

## Build statis

```bash
npm run build
```

Hasil build diekspor ke folder `out/` (HTML, CSS, JS, dan aset statis) dan bisa di-host di hosting statis mana pun. Untuk mencoba hasilnya secara lokal:

```bash
npx serve out
```

## Struktur singkat

```
src/
  app/
    globals.css        gaya visual, token warna, animasi
    layout.tsx         font, metadata, viewport
    page.tsx           merender GanttApp
  components/
    gantt-app.tsx      header, statistik, toolbar, dialog, toast, persistensi
    gantt-chart.tsx    daftar tugas + linimasa, drag & resize
    task-drawer.tsx    formulir tambah/sunting tugas + validasi
  lib/
    date.ts            aritmetika kalender UTC (aman terhadap DST)
    tasks.ts           data contoh, validasi, statistik, timeline, impor
    store.ts           store eksternal + localStorage + undo helper
    types.ts           tipe dan definisi fase
```

## Penyimpanan data

- Kunci `localStorage`: `alur.project.v1` dengan format `{ version: 1, tasks: [...] }`.
- Ekspor JSON memakai format `{ app: "alur", version: 1, exportedAt, tasks }`; impor menerima format tersebut atau array tugas langsung.
- Tanggal memakai format `YYYY-MM-DD` dan tahun yang didukung 2020–2035.
