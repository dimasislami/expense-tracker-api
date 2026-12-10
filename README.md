# Expense Tracker API

REST API for personal finance and expense tracking built with **Node.js**, **Express 5**, **Prisma ORM 7**, **PostgreSQL**, and **JWT Authentication**.

## Tech Stack
- **Express 5 + ES Modules (`type: "module"`)**: Penanganan error `async` otomatis tanpa `try/catch` berulang di controller.
- **Prisma 7 + PostgreSQL Adapter (`@prisma/adapter-pg`)**: Koneksi database menggunakan pool `pg` dengan konfigurasi zona waktu **`Asia/Jakarta` (`UTC+7`)** dan tipe kolom `TIMESTAMPTZ`.
- **Standardized API Response (`responser`)**:
  - Format respons seragam (`status`, `message`, `errors`, `data`).
  - Serialisasi otomatis seluruh key menjadi `snake_case`, tipe `Decimal` Prisma menjadi `Number`, dan objek `Date` menjadi format waktu Indonesia (`YYYY-MM-DD HH:mm:ss`).
- **Autentikasi & Keamanan**: JWT (`Bearer Token`), hashing password dengan `bcrypt`, dan isolasi kepemilikan data per user.
- **Audit Trail**: Pencatatan otomatis `created_at`, `created_by`, `updated_at`, dan `updated_by` pada setiap tabel.

---

## Prasyarat (Prerequisites)

Pastikan lingkungan pengembangan sudah memiliki:
- **Node.js** v20 atau lebih baru
- **PostgreSQL** v14 atau lebih baru
- **Git**

---

## Panduan Instalasi (Dari `git clone`)

Ikuti langkah-langkah berikut saat pertama kali mengunduh repositori ini di mesin baru:

### 1. Clone Repositori & Masuk ke Folder Proyek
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