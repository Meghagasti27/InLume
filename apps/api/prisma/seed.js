import { PrismaClient } from "@prisma/client";
import fs from "fs";

const prisma = new PrismaClient();

async function main() {
  const raw = fs.readFileSync("./data/Analytics_Test_Data.json", "utf-8");
  const data = JSON.parse(raw);

  for (const item of data) {
    const vendorName =
      item.extractedData?.llmData?.vendor?.value?.vendorName?.value || "Unknown Vendor";
    const invoiceId =
      item.extractedData?.llmData?.invoice?.value?.invoiceId?.value ||
      `INV-${Math.floor(Math.random() * 10000)}`;
    const invoiceDate =
      item.extractedData?.llmData?.invoice?.value?.invoiceDate?.value ||
      new Date().toISOString();
    const amount = Math.floor(Math.random() * 5000) + 100;

    let vendor = await prisma.vendor.findFirst({ where: { name: vendorName } });
    if (!vendor) {
      vendor = await prisma.vendor.create({
        data: { name: vendorName, totalSpend: amount },
      });
    }

    await prisma.invoice.create({
      data: {
        number: invoiceId,
        amount,
        date: new Date(invoiceDate),
        vendorId: vendor.id,
      },
    });
  }

  console.log("✅ Dataset successfully imported!");
}

main()
  .catch((e) => console.error("❌ Error seeding data:", e))
  .finally(async () => await prisma.$disconnect());
