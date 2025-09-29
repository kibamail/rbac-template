import { initializeDefaultRBAC } from "@/database/rbac";
import { beforeAll } from "bun:test";

beforeAll(() => initializeDefaultRBAC());
