import path from "node:path";
import type { PrismaConfig } from "prisma";

export default {
  // Use the Prisma Schema Folder (multi-file schemas). This points to the directory
  // that contains the .prisma file with your datasource block (prisma/schema.prisma).
  schema: path.join("prisma"),
} satisfies PrismaConfig;
