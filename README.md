# Expense Tracker API

RESTful API untuk pencatatan keuangan pribadi (pemasukan, pengeluaran, manajemen dompet, kategori, dan anggaran bulanan) yang dibangun menggunakan **Node.js (ESM)**, **Express 5**, **Prisma 7**, dan **PostgreSQL**.

## Fitur & Arsitektur Utama

- **Express 5 + ES Modules (`type: "module"`)**: Penanganan error `async` otomatis tanpa `try/catch` berulang di controller.
- **Prisma 7 + PostgreSQL Adapter (`@prisma/adapter-pg`)**: Koneksi database menggunakan pool `pg` dengan konfigurasi zona waktu **`Asia/Jakarta` (`UTC+7`)** dan tipe kolom `TIMESTAMPTZ`.
- **Standardized API Response (`responser`)**:
  - Format respons seragam (`status`, `message`, `errors`, `data`).
  - Serialisasi otomatis seluruh key menjadi `snake_case`, tipe `Decimal` Prisma menjadi `Number`, dan objek `Date` menjadi format waktu Indonesia (`YYYY-MM-DD HH:mm:ss`).
- **Sinkronisasi Saldo Atomik (`prisma.$transaction`)**: Setiap pembuatan, pembaruan, maupun penghapusan transaksi otomatis menyesuaikan saldo dompet (`wallet.balance`) secara aman.
- **Realisasi Anggaran Otomatis**: Modul `Budgets` otomatis menghitung `spent_amount`, `remaining_amount`, `usage_percentage`, dan indikator `is_over_budget` berdasarkan transaksi `EXPENSE` pada bulan & tahun terkait.
- **Audit Trail**: Pencatatan otomatis `created_at`, `created_by`, `updated_at`, dan `updated_by` pada setiap tabel.

---

## Prasyarat (Prerequisites)

Pastikan lingkungan pengembangan sudah memiliki:
- **Node.js** v20 atau lebih baru
- **PostgreSQL** v14 atau lebih baru
- **Git**

---

## Panduan Instalasi (Dari `git clone`)

```bash
# 1. Clone repositori & masuk ke direktori proyek
git clone <url-repositori-kamu>
cd expense-tracker-api

# 2. Instal seluruh dependencies
npm install

# 3. Salin template environment & sesuaikan kredensial DB + JWT di file .env
cp .env.example .env

# 4. Pastikan database PostgreSQL sudah dibuat dan diset ke zona waktu Asia/Jakarta:
#    CREATE DATABASE expense_db;
#    ALTER DATABASE expense_db SET timezone TO 'Asia/Jakarta';

# 5. Jalankan migrasi database & generate Prisma Client (wajib setelah git clone)
npx prisma migrate deploy
npx prisma generate

# 6. Jalankan server (development mode dengan auto-reload)
npm run dev
```

## Project Structure

```text
expense-tracker-api/
├── generated/               # Output Prisma Client (auto-generated, di-ignore Git)
├── prisma/
│   ├── migrations/          # Riwayat migrasi database PostgreSQL
│   └── schema.prisma        # Definisi model & relasi tabel
├── src/
│   ├── config/
│   │   ├── database.js      # Konfigurasi pg.Pool & PrismaPg adapter
│   │   └── env.js           # Central environment loader
│   ├── constants/
│   │   ├── httpStatus.js    # Konstanta HTTP status code
│   │   └── messages.js      # Konstanta pesan & label status respons
│   ├── middlewares/
│   │   ├── auth.middleware.js      # Verifikasi JWT Bearer token
│   │   ├── error.middleware.js     # Global error handler (Prisma & ApiError)
│   │   └── validate.middleware.js  # Validasi request body
│   ├── modules/
│   │   ├── auth/            # Registrasi, Login, & Profil User
│   │   └── wallets/         # CRUD Dompet User
│   ├── routes/
│   │   └── index.js         # Router utama (/api/v1)
│   ├── utils/
│   │   ├── apiError.js      # Custom Error class
│   │   ├── apiResponse.js   # Helper responser & serialisasi snake_case/date
│   │   ├── date.js          # Formatter tanggal WIB (Asia/Jakarta)
│   │   └── jwt.js           # Generator token JWT
│   ├── app.js               # Konfigurasi Express app & global middleware
│   └── server.js            # Entry point server
├── .env                     # Konfigurasi lokal (tidak di-commit)
├── .gitignore
├── package.json
└── README.md