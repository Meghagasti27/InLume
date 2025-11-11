import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const app = express();
const prisma = new PrismaClient({
  log: ["query", "info", "warn", "error"],
});

await prisma.$connect().catch((err) => {
  console.error("❌ Database connection failed:", err);
});

app.use(cors());
app.use(express.json());

// ✅ Root route
app.get("/", (req, res) => {
  res.json({ message: "Server is running 🚀" });
});

// // ✅ Stats route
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
//     console.error(error);
//     res.status(500).json({ error: "Internal server error" });
//   }
// });
app.get("/stats", async (req, res) => {
  try {
    const totalInvoices = await prisma.invoice.count();
    const totalSpend = await prisma.invoice.aggregate({
      _sum: { amount: true },
    });
    res.json({
      totalInvoices,
      totalSpend: totalSpend._sum.amount || 0,
    });
  } catch (error) {
    console.error("🔥 /stats failed:", error);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 8080;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ API running and listening on port ${PORT}`);
});
