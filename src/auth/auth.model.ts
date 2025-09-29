import { Session } from "@gen/prismabox/Session";
import { User } from "@gen/prismabox/User";
import { t } from "elysia";

export namespace AuthModel {
  export const AuthRequest = t.Object({
    email: t.String({ format: "email" }),
  });

  export type AuthRequest = typeof AuthRequest.static;

  export const AuthConfirm = t.Object({
    email: t.String({ format: "email" }),
    code: t.String({ minLength: 6, maxLength: 6 }),
    session: t.Object({
      platform: t.Union([
        t.Literal("WEB"),
        t.Literal("DESKTOP"),
        t.Literal("MOBILE"),
      ]),
      fingerprint: t.Optional(t.String()),
      userAgent: t.Optional(t.String()),
      ip: t.Optional(t.String()),
      timezone: t.Optional(t.String()),
    }),
  });

  export type AuthConfirm = typeof AuthConfirm.static;

  export const AuthRequestRefresh = t.Object({
    tokens: t.Object({
      refresh: t.String(),
    }),
    session: t.Object({
      id: t.String(),
    }),
  });

  export type AuthRequestRefresh = typeof AuthRequestRefresh.static;

  export const AuthSuccessfulResponse = t.Object({
    user: t.Object({
      id: t.String(),
    }),
    session: t.Object({
      id: t.String(),
    }),
    tokens: t.Object({
      access: t.String(),
      refresh: t.String(),
      expiration: t.Object({
        access: t.Number(),
        refresh: t.Number(),
      }),
    }),
  });

  export type AuthSuccessfulResponse = typeof AuthSuccessfulResponse.static;

  export const AuthConfirmFailedResponse = t.Object({
    message: t.Literal("Cannot confirm. Invalid verification code provided."),
  });

  export const AuthUnauthorizedResponse = t.Object({
    message: t.Literal("Unauthorized"),
  });

  export const AuthRefreshRequestFailedResponse = t.Object({
    message: t.Literal("Cannot refresh. Invalid refresh token provided."),
  });

  export type AuthConfirmFailedResponse =
    typeof AuthConfirmFailedResponse.static;

  export type AuthRefreshRequestFailedResponse =
    typeof AuthRefreshRequestFailedResponse.static;

  export const AuthInfo = t.Object({
    user: User,
    // session: Session,
  });

  export type AuthInfo = typeof AuthInfo.static;

  export const UpdateUserRequest = t.Object({
    // Add user update fields here as needed
  });

  export type UpdateUserRequest = typeof UpdateUserRequest.static;

  export type AuthenticatedUser = {
    user: typeof User.static;
  };

  export const UserUpdateFailedResponse = t.Object({
    message: t.String(),
  });

  export const AuthWorkspaceNotMemberResponse = t.Object({
    message: t.Literal("You are not a member of this workspace."),
  });

  export type UserUpdateFailedResponse = typeof UserUpdateFailedResponse.static;
  export type AuthWorkspaceNotMemberResponse = typeof AuthWorkspaceNotMemberResponse.static;
}
