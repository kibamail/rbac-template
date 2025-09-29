import Elysia, { t } from "elysia";
import { AuthService } from "./auth.service";
import { AuthModel } from "./auth.model";
import jwt from "@elysiajs/jwt";
import { ip } from "elysia-ip";
import { authJwt } from "./auth.plugin";
import { AuthInfoService } from "./auth.info.service";
import { AuthUpdateService } from "./auth.update.service";

export const auth = new Elysia({
  prefix: "/auth/users",
  name: "auth",
})
  .use(
    jwt({
      name: "jwt",
      secret: Bun.env.AUTH_JWT_SECRET as string,
      schema: t.Object({
        uid: t.String(),
      }),
    })
  )
  .use(ip({ checkHeaders: ["X-Forwarded-For", "X-Real-IP"] }))
  .post("/request", ({ body }) => AuthService.request(body), {
    body: AuthModel.AuthRequest,
    response: {
      204: t.Void(),
    },
  })
  .post(
    "/confirm",
    ({ body, jwt, ip }) =>
      AuthService.confirm(
        { ...body, session: { ...body.session, ip } },
        jwt.sign
      ),
    {
      body: AuthModel.AuthConfirm,
      response: {
        200: AuthModel.AuthSuccessfulResponse,
        400: AuthModel.AuthConfirmFailedResponse,
      },
    }
  )
  .post("/refresh", ({ body, jwt }) => AuthService.refresh(body, jwt), {
    body: AuthModel.AuthRequestRefresh,
    response: {
      200: AuthModel.AuthSuccessfulResponse,
    },
  });

export const authInfo = new Elysia({
  prefix: "/auth/users",
  name: "auth.info",
})
  .use(authJwt)
  .get("/info", ({ user }) => AuthInfoService.info({ user }), {
    response: {
      200: AuthModel.AuthInfo,
    },
  })
  .patch("/", ({ body, user }) => AuthUpdateService.updateUser(body, { user }), {
    body: AuthModel.UpdateUserRequest,
    response: {
      204: t.Void(),
      422: AuthModel.UserUpdateFailedResponse,
    },
  });
