import express from "express";
import cors from "cors";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

// ✅ Test route
app.get("/", (req, res) => {
  res.json({ message: "Server is running 🚀" });
});

// ✅ Stats route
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
    res.status(500).json({ error: error.message });
  }
});

// ✅ Invoices route
app.get("/invoices", async (req, res) => {
  try {
    const invoices = await prisma.invoice.findMany({
      include: { vendor: true },
    });
    res.json(invoices);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => console.log(`✅ API running on port ${PORT}`));
