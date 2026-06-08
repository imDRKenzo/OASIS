const fs = require("node:fs")
const path = require("node:path")
const { PrismaClient, PhotoType } = require("@prisma/client")

const prisma = new PrismaClient()

async function main() {
  const itemId = process.argv[2] || "item-19"
  const uploadsDir = path.join(process.cwd(), "uploads", "photos")

  if (!fs.existsSync(uploadsDir)) {
    console.log("NO_UPLOADS_DIR")
    return
  }

  const files = fs
    .readdirSync(uploadsDir)
    .filter((name) => fs.statSync(path.join(uploadsDir, name)).isFile())

  if (files.length === 0) {
    console.log("NO_FILES")
    return
  }

  const latest = files
    .map((name) => ({
      name,
      updatedAt: fs.statSync(path.join(uploadsDir, name)).mtimeMs,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt)[0].name

  const filePath = `/uploads/photos/${latest}`

  const existing = await prisma.itemPhoto.findFirst({ where: { filePath } })
  if (existing) {
    console.log(`ALREADY_LINKED ${existing.id} ${existing.itemId} ${filePath}`)
    return
  }

  const user = await prisma.user.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  })

  if (!user) {
    console.log("NO_ACTIVE_USER")
    return
  }

  const created = await prisma.itemPhoto.create({
    data: {
      itemId,
      deploymentId: null,
      filePath,
      caption: "Recovered uploaded photo",
      photoType: PhotoType.ITEM,
      takenAt: new Date(),
      uploadedById: user.id,
    },
  })

  console.log(`RECOVERED ${created.id} ${created.itemId} ${created.filePath}`)

  const itemCount = await prisma.itemPhoto.count({ where: { itemId } })
  const totalCount = await prisma.itemPhoto.count()
  console.log(`ITEM_COUNT ${itemCount}`)
  console.log(`TOTAL_COUNT ${totalCount}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
