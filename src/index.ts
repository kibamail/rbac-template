import { Elysia, t } from "elysia";
import { openapi, fromTypes } from "@elysiajs/openapi";
import bearer from "@elysiajs/bearer";
import serverTiming from "@elysiajs/server-timing";
import { env } from "@yolk-oss/elysia-env";
import { auth, authInfo } from "./auth";
import { workspaces } from "./workspaces";
import { ip } from "elysia-ip";
import { logger } from "@bogeychan/elysia-logger";

export const app = new Elysia({ prefix: "/v1" })
  .use(
    logger({
      level: "silent",
    })
  )
  .use(
    env({
      DATABASE_URL: t.String({
        format: "uri",
        error:
          "DATABASE_URL is required to establish prisma database connection.",
      }),
      AUTH_JWT_SECRET: t.String({
        error: "AUTH_JWT_SECRET is required to sign JWT tokens.",
      }),
    })
  )
  .use(ip({ checkHeaders: ["X-Forwarded-For", "X-Real-IP"] }))
  .use(
    openapi({
      references: fromTypes(),
    })
  )
  .use(bearer())
  .use(serverTiming())
  .use(auth)
  .use(authInfo)
  .use(workspaces);
