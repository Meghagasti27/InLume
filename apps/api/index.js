// import express from "express";
// import cors from "cors";
// import dotenv from "dotenv";
// import { PrismaClient } from "@prisma/client";

// dotenv.config();

// const app = express();
// const prisma = new PrismaClient({
//   log: ["query", "info", "warn", "error"],
// });

// await prisma.$connect().catch((err) => {
//   console.error("❌ Database connection failed:", err);
// });

// app.use(cors());
// app.use(express.json());

// // ✅ Root route
// app.get("/", (req, res) => {
//   res.json({ message: "Server is running 🚀" });
// });

// // // ✅ Stats route
// // app.get("/stats", async (req, res) => {
// //   try {
// //     const totalInvoices = await prisma.invoice.count();
// //     const totalSpend = await prisma.invoice.aggregate({
// //       _sum: { amount: true },
// //     });
// //     res.json({
// //       totalInvoices,
// //       totalSpend: totalSpend._sum.amount || 0,
// //     });
// //   } catch (error) {
// //     console.error(error);
// //     res.status(500).json({ error: "Internal server error" });
// //   }
// // });
// app.get("/stats", async (req, res) => {
//   try {
//     const totalInvoices = await prisma.invoice.count();
//     const totalSpend = await prisma.invoice.aggregate({
//       _sum: { amount: true },
//     });

//     res.json({
//       totalInvoices,
//       totalSpend: totalSpend._sum.amount || 0,
//     });
//   } catch (error) {
//     console.error("🔥 /stats failed:", error);
//     res.status(500).json({ error: error.message, details: error.stack });
//   }
// });


// const PORT = process.env.PORT || 8080;

// app.listen(PORT, "0.0.0.0", () => {
//   console.log(`✅ API running and listening on port ${PORT}`);
// });
// ✅ index.js — optimized backend

import express from "express";
import cors from "cors";
import compression from "compression";
import dotenv from "dotenv";
import fs from "fs";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const app = express();
const prisma = new PrismaClient({
  log: ["query", "info", "warn", "error"],
});

app.use(cors());
app.use(express.json());
app.use(compression()); // 🧩 adds gzip compression

const PORT = process.env.PORT || 8080;

// 🧠 simple cache system for /stats (30s)
let statsCache = null;
let statsCacheTimestamp = 0;
const CACHE_TTL = 30 * 1000;

// ✅ test route
app.get("/", (req, res) => {
  res.json({ message: "Server is running 🚀" });
});

// ✅ stats route (with caching)
app.get("/stats", async (req, res) => {
  try {
    const now = Date.now();
    if (statsCache && now - statsCacheTimestamp < CACHE_TTL) {
      return res.json({ ...statsCache, cached: true });
    }

    const totalInvoices = await prisma.invoice.count();
    const totalSpendAgg = await prisma.invoice.aggregate({
      _sum: { amount: true },
    });

    const totalSpend = totalSpendAgg._sum.amount || 0;
    const result = { totalInvoices, totalSpend };

    statsCache = result;
    statsCacheTimestamp = now;

    res.json({ ...result, cached: false });
  } catch (error) {
    console.error("🔥 Error fetching stats:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// ✅ invoices route
app.get("/invoices", async (req, res) => {
  try {
    const invoices = await prisma.invoice.findMany({
      include: { vendor: true },
    });
    res.json(invoices);
  } catch (error) {
    console.error("🔥 Error fetching invoices:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// ✅ seed route (load dataset)
app.get("/seed", async (req, res) => {
  try {
    const raw = fs.readFileSync("./data/Analytics_Test_Data.json", "utf8");
    const data = JSON.parse(raw);

    let inserted = 0;
    for (const item of data) {
      const vendorName =
        item?.extractedData?.llmData?.vendor?.value?.vendorName?.value ||
        "Unknown Vendor";
      const invoiceId =
        item?.extractedData?.llmData?.invoice?.value?.invoiceId?.value ||
        `INV-${Math.floor(Math.random() * 100000)}`;
      const invoiceDate =
        item?.extractedData?.llmData?.invoice?.value?.invoiceDate?.value ||
        new Date().toISOString().split("T")[0];
      const amount = Math.floor(Math.random() * 5000) + 100;

      // upsert vendor
      let vendor = await prisma.vendor.findFirst({ where: { name: vendorName } });
      if (!vendor) {
        vendor = await prisma.vendor.create({
          data: { name: vendorName, totalSpend: amount },
        });
      }

      // create invoice
      await prisma.invoice.create({
        data: {
          number: invoiceId,
          amount,
          date: new Date(invoiceDate),
          vendorId: vendor.id,
        },
      });

      inserted++;
    }

    res.json({ message: `✅ Imported ${inserted} records successfully!` });
  } catch (err) {
    console.error("🔥 Error in /seed:", err);
    res.status(500).json({ error: "Data import failed" });
  }
});

// ✅ start server
app.listen(PORT, () => {
  console.log(`✅ API running and listening on port ${PORT}`);
});
