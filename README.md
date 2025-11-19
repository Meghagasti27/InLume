# InLume 
A full-stack analytics platform built as a monorepo, featuring a Next.js frontend and an Express + Prisma backend. Designed for clean architecture, modular development, and easy scalability. Includes data ingestion, API endpoints, reusable components, and readiness for Vanna AI integration.

###  Structure
- **apps/web** → Next.js frontend (Tailwind + shadcn/ui)
- **apps/api** → Express backend (Node.js + Prisma + PostgreSQL)

### Database Schema
-Built with Prisma ORM. Key models:
  -Invoice
  -Stats
  -Additional relational models for ingestion-ready structure.

### Features
- Full-stack analytics dashboard (Flowbit assignment)
- REST APIs: `/stats`, `/invoices`
- PostgreSQL data ingestion from `Analytics_Test_Data.json`
- Ready for Vanna AI integration

### Tech Stack
- Frontend: Next.js 14, TailwindCSS, shadcn/ui, Recharts
- Backend: Node.js, Express, Prisma ORM
- Database: PostgreSQL
- Deployment: Vercel (frontend + backend), Render for Vanna AI

### How to Run Locally
```bash
# Backend
cd apps/api
npm install
npx prisma migrate dev
node index.js
# → http://localhost:8000

# Frontend
cd ../web
npm install
npm run dev
# → http://localhost:3000
