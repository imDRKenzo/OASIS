const { PrismaClient } = require("@prisma/client")

const prisma = new PrismaClient()

async function main() {
  const itemId = process.argv[2] || "item-19"
  const rows = await prisma.itemPhoto.findMany({
    where: { itemId },
    orderBy: { createdAt: "desc" },
  })
  const total = await prisma.itemPhoto.count()
  console.log(`ITEM ${itemId} COUNT ${rows.length}`)
  console.log(JSON.stringify(rows.map((row) => ({
    id: row.id,
    itemId: row.itemId,
    filePath: row.filePath,
    photoType: row.photoType,
    createdAt: row.createdAt,
  })), null, 2))
  console.log(`TOTAL ${total}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
