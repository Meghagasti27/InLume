// apps/api/index.js

/* eslint-disable no-console */

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { PrismaClient } = require("@prisma/client");

dotenv.config();

const app = express();
const prisma = new PrismaClient();

const PORT = process.env.PORT || 4000;

app.use(cors({
  origin: [
    "http://localhost:3000",        // local Next dev
    process.env.FRONTEND_ORIGIN || "" // your Vercel URL in prod
  ].filter(Boolean),
  credentials: true,
}));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

/**
 * GET /api/dashboard/kpis
 * totalSpend, totalInvoices, avgInvoiceValue, documentsUploaded
 */
app.get("/api/dashboard/kpis", async (_req, res) => {
  try {
    const [count, sum] = await Promise.all([
      prisma.invoice.count(),
      prisma.invoice.aggregate({
        _sum: { invoiceTotal: true },
      }),
    ]);

    const totalSpend = sum._sum.invoiceTotal || 0;
    const totalInvoices = count;
    const avgInvoiceValue = totalInvoices > 0 ? totalSpend / totalInvoices : 0;

    res.json({
      totalSpend,
      totalInvoices,
      avgInvoiceValue,
      documentsUploaded: count,
    });
  } catch (err) {
    console.error("Error in /kpis", err);
    res.status(500).json({ error: "Failed to load KPIs" });
  }
});

/**
 * GET /api/dashboard/invoice-trends
 * Monthly totals for line chart (Invoice Volume + Value Trend)
 */
app.get("/api/dashboard/invoice-trends", async (_req, res) => {
  try {
    const rows = await prisma.$queryRaw`
      SELECT
        date_trunc('month', "invoiceDate") AS month,
        COUNT(*)::int AS invoice_count,
        COALESCE(SUM("invoiceTotal"), 0) AS total_spend
      FROM "Invoice"
      WHERE "invoiceDate" IS NOT NULL
      GROUP BY 1
      ORDER BY 1
    `;

    const data = rows.map((r) => {
      const d = new Date(r.month);
      const monthLabel = d.toLocaleString("en", { month: "short" });
      return {
        month: monthLabel,
        invoiceCount: Number(r.invoice_count),
        totalSpend: Number(r.total_spend),
      };
    });

    res.json(data);
  } catch (err) {
    console.error("Error in /invoice-trends", err);
    res.status(500).json({ error: "Failed to load invoice trends" });
  }
});

/**
 * GET /api/dashboard/vendor-spend
 * Top 10 vendors for "Spend by Vendor (Top 10)" chart + table.
 */
app.get("/api/dashboard/vendor-spend", async (_req, res) => {
  try {
    const rows = await prisma.$queryRaw`
      SELECT
        COALESCE("vendorName", 'Unknown') AS vendor,
        COUNT(*)::int AS invoice_count,
        COALESCE(SUM("invoiceTotal"), 0) AS total_spend
      FROM "Invoice"
      GROUP BY 1
      ORDER BY total_spend DESC
      LIMIT 10
    `;

    const data = rows.map((r) => ({
      vendor: r.vendor,
      invoiceCount: Number(r.invoice_count),
      spend: Number(r.total_spend),
    }));

    res.json(data);
  } catch (err) {
    console.error("Error in /vendor-spend", err);
    res.status(500).json({ error: "Failed to load vendor spend" });
  }
});

/**
 * GET /api/dashboard/category-spend
 * Simple pie data for Spend by Category.
 */
app.get("/api/dashboard/category-spend", async (_req, res) => {
  try {
    const rows = await prisma.$queryRaw`
      SELECT
        COALESCE("category", 'Other') AS category,
        COALESCE(SUM("invoiceTotal"), 0) AS total_spend
      FROM "Invoice"
      GROUP BY 1
      ORDER BY total_spend DESC
    `;

    const data = rows.map((r) => ({
      name: r.category,
      value: Number(r.total_spend),
    }));

    res.json(data);
  } catch (err) {
    console.error("Error in /category-spend", err);
    res.status(500).json({ error: "Failed to load category spend" });
  }
});

/**
 * GET /api/dashboard/cashflow
 * Cash Outflow Forecast buckets:
 * 0–7 days, 8–30 days, 31–60 days, >60 days from *now*.
 */
app.get("/api/dashboard/cashflow", async (_req, res) => {
  try {
    const now = new Date();

    const rows = await prisma.$queryRaw`
      SELECT
        "dueDate",
        COALESCE("invoiceTotal", 0) AS total
      FROM "Invoice"
      WHERE "dueDate" IS NOT NULL
    `;

    const buckets = {
      "0-7 days": 0,
      "8-30 days": 0,
      "31-60 days": 0,
      "60+ days": 0,
    };

    rows.forEach((r) => {
      const due = new Date(r.dueDate);
      const diffDays = Math.round((due - now) / (1000 * 60 * 60 * 24));
      const amount = Number(r.total);

      if (diffDays <= 7) buckets["0-7 days"] += amount;
      else if (diffDays <= 30) buckets["8-30 days"] += amount;
      else if (diffDays <= 60) buckets["31-60 days"] += amount;
      else buckets["60+ days"] += amount;
    });

    const data = Object.entries(buckets).map(([range, value]) => ({
      range,
      value,
    }));

    res.json(data);
  } catch (err) {
    console.error("Error in /cashflow", err);
    res.status(500).json({ error: "Failed to load cashflow" });
  }
});

/**
 * GET /api/dashboard/invoices-by-vendor
 * "Invoices by Vendor" table – top vendors with counts & totals.
 */
app.get("/api/dashboard/invoices-by-vendor", async (_req, res) => {
  try {
    const rows = await prisma.$queryRaw`
      SELECT
        COALESCE("vendorName", 'Unknown') AS vendor,
        COUNT(*)::int AS invoice_count,
        COALESCE(SUM("invoiceTotal"), 0) AS net_value
      FROM "Invoice"
      GROUP BY 1
      ORDER BY net_value DESC
      LIMIT 50
    `;

    const data = rows.map((r) => ({
      vendor: r.vendor,
      invoiceCount: Number(r.invoice_count),
      netValue: Number(r.net_value),
    }));

    res.json(data);
  } catch (err) {
    console.error("Error in /invoices-by-vendor", err);
    res.status(500).json({ error: "Failed to load invoices by vendor" });
  }
});

/**
 * GET /api/dashboard/invoices
 * Raw invoice list for your big table in the UI.
 * Supports simple search (?q=) and pagination (?page=&pageSize=).
 */
app.get("/api/dashboard/invoices", async (req, res) => {
  try {
    const page = Number(req.query.page || 1);
    const pageSize = Math.min(Number(req.query.pageSize || 10), 100);
    const q = (req.query.q || "").toString().trim();

    const where = q
      ? {
          OR: [
            { invoiceNumber: { contains: q, mode: "insensitive" } },
            { vendorName: { contains: q, mode: "insensitive" } },
            { category: { contains: q, mode: "insensitive" } },
          ],
        }
      : {};

    const [total, items] = await Promise.all([
      prisma.invoice.count({ where }),
      prisma.invoice.findMany({
        where,
        orderBy: { invoiceDate: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      page,
      pageSize,
      total,
      items,
    });
  } catch (err) {
    console.error("Error in /invoices", err);
    res.status(500).json({ error: "Failed to load invoices" });
  }
});

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
