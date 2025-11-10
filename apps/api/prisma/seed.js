import { PrismaClient } from "@prisma/client";
import fs from "fs";

const prisma = new PrismaClient();

async function main() {
  const raw = fs.readFileSync("./data/Analytics_Test_Data.json", "utf-8");
  const data = JSON.parse(raw);

  for (const item of data) {
    const vendorName = item.vendor?.name || "Unknown Vendor";

    // find or create vendor
    let vendor = await prisma.vendor.findFirst({ where: { name: vendorName } });
    if (!vendor) {
      vendor = await prisma.vendor.create({
        data: { name: vendorName, totalSpend: item.amount || 0 },
      });
    }

    // create invoice
    await prisma.invoice.create({
      data: {
        number: item.invoice_number || "INV-" + Math.floor(Math.random() * 10000),
        amount: item.amount || 0,
        date: new Date(item.date || Date.now()),
        vendorId: vendor.id,
      },
    });
  }

  console.log("✅ Dataset successfully imported!");
}

main()
  .catch((e) => console.error("❌ Error seeding data:", e))
  .finally(async () => await prisma.$disconnect());
