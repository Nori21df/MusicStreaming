import { scanLibrary } from "../src/lib/scanner";
import { MUSIC_ROOT } from "../src/lib/config";
import { prisma } from "../src/lib/prisma";

async function main() {
  console.log(`[scan] scanning music library at: ${MUSIC_ROOT}`);
  const start = process.hrtime.bigint();
  const result = await scanLibrary();
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  console.log(
    `[scan] done in ${ms.toFixed(0)}ms — indexed ${result.indexed}, ` +
      `removed ${result.removed}, errors ${result.errors}, total ${result.total}.`
  );
}

main()
  .catch((err) => {
    console.error("[scan] fatal error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
