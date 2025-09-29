import { app } from ".";
import { initializeDefaultRBAC } from "./database/rbac";

await initializeDefaultRBAC();

app.listen(4000);

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
