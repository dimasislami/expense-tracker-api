# Expense Tracker API

REST API for personal finance and expense tracking built with **Node.js**, **Express**, **Prisma ORM**, **PostgreSQL**, and **JWT Authentication**.

## Tech Stack
- **Runtime:** Node.js (ES Modules)
- **Framework:** Express.js
- **ORM & Migrations:** Prisma ORM
- **Database:** PostgreSQL
- **Authentication:** JSON Web Token (JWT) & bcrypt

## Project Structure
```text
├── prisma/
│   ├── migrations/      # Database migration history
│   └── schema.prisma    # Database schema & relations
├── src/
│   ├── config/          # Database & environment configuration
│   ├── middlewares/     # JWT auth & global error handlers
│   ├── modules/         # Feature-based modules (routes, controllers, services)
│   ├── app.js           # Express app setup
│   └── server.js        # Server entry point
└── .env.example         # Environment variables template