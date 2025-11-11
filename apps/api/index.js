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
import fs from "fs";

app.get("/seed", async (req, res) => {
  try {
    const data = JSON.parse(fs.readFileSync("./data/Analytics_Test_Data.json", "utf8"));

    let insertedCount = 0;

    for (const item of data) {
      const vendorName = item?.extractedData?.llmData?.vendor?.value?.vendorName?.value || "Unknown Vendor";
      const invoiceId = item?.extractedData?.llmData?.invoice?.value?.invoiceId?.value || `INV-${Math.floor(Math.random() * 100000)}`;
      const invoiceDate = item?.extractedData?.llmData?.invoice?.value?.invoiceDate?.value || new Date().toISOString().split("T")[0];
      const amount = Math.floor(Math.random() * 5000) + 100; // random dummy amount for now

      // upsert vendor
      let vendor = await prisma.vendor.findFirst({ where: { name: vendorName } });
      if (!vendor) {
        vendor = await prisma.vendor.create({
          data: {
            name: vendorName,
            totalSpend: amount,
          },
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

      insertedCount++;
    }

    res.json({ message: `✅ Imported ${insertedCount} records successfully!` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Data import failed" });
  }
});


app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ API running and listening on port ${PORT}`);
});
