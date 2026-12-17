# Expense Tracker API

RESTful API untuk pencatatan keuangan pribadi & kolaboratif berbasis **Multi-User Workspace** (manajemen dompet, kategori, transaksi, anggaran bulanan, dan laporan) yang dibangun menggunakan **Node.js (ESM)**, **Express 5**, **Prisma 7**, dan **PostgreSQL**.

## Fitur & Arsitektur Utama

- **Express 5 + ES Modules (`type: "module"`)**: Penanganan error `async` otomatis tanpa `try/catch` berulang di controller.
- **Multi-User Workspace & RBAC (`OWNER`, `EDITOR`, `VIEWER`)**:
  - Isolasi data ketat antar workspace melalui tabel penghubung `workspace_members`.
  - User baru **tidak** otomatis dibuatkan workspace saat registrasi—workspace dibuat secara manual via `POST /api/v1/workspaces` atau melalui undangan dari `OWNER`.
  - Kewajiban menyertakan `workspace_id` (UUID valid) secara eksplisit pada seluruh endpoint keuangan: di **request body** untuk `POST`/`PATCH`/`PUT`, dan di **query parameter** (atau header `X-Workspace-Id`) untuk `GET`/`DELETE`.
  - Middleware `requireWritePermission` membatasi role `VIEWER` hanya untuk akses baca (`GET`).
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
git clone https://github.com/dimasislami/expense-tracker-api.git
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
├── generated/                    # Output Prisma Client (auto-generated, di-ignore Git)
├── prisma/
│   ├── migrations/               # Riwayat migrasi database PostgreSQL
│   └── schema.prisma             # Definisi model & relasi tabel
├── src/
│   ├── config/
│   │   ├── database.js           # Konfigurasi pg.Pool & PrismaPg adapter
│   │   └── env.js                # Central environment loader
│   ├── constants/
│   │   ├── httpStatus.js         # Konstanta HTTP status code
│   │   └── messages.js           # Konstanta pesan & label status respons
│   ├── middlewares/
│   │   ├── auth.middleware.js       # Verifikasi JWT Bearer token
│   │   ├── error.middleware.js      # Global error handler (Prisma & ApiError)
│   │   ├── validate.middleware.js   # Validasi request body (required, uuid, numeric, in, dll.)
│   │   └── workspace.middleware.js  # Validasi workspace_id, membership & RBAC
│   ├── modules/
│   │   ├── auth/                 # Registrasi (tanpa auto-workspace), Login, & Logout
│   │   ├── workspaces/           # CRUD Workspace & Manajemen Member (OWNER/EDITOR/VIEWER)
│   │   ├── wallets/              # CRUD Dompet per Workspace
│   │   ├── categories/           # CRUD Kategori (INCOME/EXPENSE) per Workspace
│   │   ├── transactions/         # CRUD Transaksi & Sinkronisasi Saldo Atomik
│   │   ├── budgets/              # CRUD Anggaran Bulanan & Realisasi
│   │   └── reports/              # Summary, Charts, & Export Excel
│   ├── routes/
│   │   └── index.js              # Router utama (/api/v1) & pemasangan middleware
│   ├── utils/
│   │   ├── apiError.js           # Custom Error class
│   │   ├── apiResponse.js        # Helper responser & serialisasi snake_case/date
│   │   ├── date.js               # Formatter tanggal WIB (Asia/Jakarta)
│   │   ├── jwt.js                # Generator token JWT
│   │   └── pagination.js         # Helper paginasi query & metadata
│   ├── app.js                    # Konfigurasi Express app & global middleware
│   └── server.js                 # Entry point server
├── .env                          # Konfigurasi lokal (tidak di-commit)
├── .env.example                  # Template environment variables
├── .gitignore
├── package.json
└── README.md