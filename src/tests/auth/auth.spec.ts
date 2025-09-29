import { describe, expect, it, spyOn } from "bun:test";
import {
  AUTH_GET,
  AUTH_PATCH,
  GET,
  POST,
  PATCH,
  session,
  tokens,
} from "@/tests/helpers/request";
import { CryptoService } from "@/crypto/crypto.service";
import { prisma } from "@/database/client";
import { AuthModel } from "@/auth/auth.model";
import jsonwebtoken, { JwtPayload } from "jsonwebtoken";

describe("@auth", () => {
  it("should return 204 on /v1/auth/users/request and 200 on /v1/auth/users/confirm", async () => {
    const code = "ABC123";
    const currentSession = session();

    const spy = spyOn(CryptoService, "code").mockReturnValue(
      Promise.resolve(code)
    );
    const email = Bun.randomUUIDv7() + "@gmail.com";

    const { status } = await POST("/auth/users/request", {
      email,
    });
    expect(status).toBe(204);

    const response = await POST("/auth/users/confirm", {
      email,
      code,
      session: currentSession,
    });

    expect(response.status).toBe(200);

    const user = await prisma.user.findFirst({
      where: { email },
      include: {
        sessions: { where: { deviceFingerprint: currentSession.fingerprint } },
      },
    });

    expect(user).not.toBe(null);
    expect(user?.confirmationCode).toBe(null);
    expect(user?.id).toEqual(response.json?.user?.id);

    expect(user?.sessions?.[0].id).toBe(response.json?.session?.id);
    expect(user?.sessions?.[0].platform).toBe(currentSession.platform);
    expect(user?.sessions?.[0].userAgent).toBe(currentSession.userAgent);
    expect(user?.sessions?.[0].deviceFingerprint).toBe(
      currentSession.fingerprint
    );

    const refresh = jsonwebtoken.decode(
      response.json.tokens.refresh
    ) as JwtPayload;

    expect(refresh?.jti).toBe(user?.sessions?.[0].currentJti);

    spy.mockRestore();
  });

  it("should return 422 on /v1/auth/users/confirm with invalid code", async () => {
    const email = Bun.randomUUIDv7() + "@gmail.com";
    const { status } = await POST("/auth/users/request", {
      email,
    });
    expect(status).toBe(204);

    const response = await POST("/auth/users/confirm", {
      email,
      code: "BC83DI",
      session: session(),
    });

    expect(response.status).toBe(422);
    expect(response.json?.properties?.message?.const).toBe(
      AuthModel.AuthConfirmFailedResponse.properties.message.const
    );
  });

  it("should return 200 on /v1/auth/users/refresh for refreshing token and 422 if attempting to reuse refresh token, and new refresh tokens work", async () => {
    const auth = await tokens();

    const response = await POST<AuthModel.AuthSuccessfulResponse>(
      "/auth/users/refresh",
      {
        session: {
          id: auth.session.id,
        },
        tokens: {
          refresh: auth.tokens.refresh,
        },
      }
    );

    expect(response.status).toBe(200);
    expect(response.json?.session?.id).toBeDefined();
    expect(response.json?.tokens?.access).toBeDefined();
    expect(response.json?.tokens?.refresh).toBeDefined();

    const secondRefreshResponse = await POST("/auth/users/refresh", {
      session: {
        id: auth.session.id,
      },
      tokens: {
        refresh: auth.tokens.refresh,
      },
    });

    expect(secondRefreshResponse.status).toBe(422);
    expect(secondRefreshResponse.json?.properties?.message?.const).toBe(
      AuthModel.AuthRefreshRequestFailedResponse?.properties?.message?.const
    );

    const thirdRefreshResponse = await POST<AuthModel.AuthSuccessfulResponse>(
      "/auth/users/refresh",
      {
        session: {
          id: response.json?.session?.id,
        },
        tokens: {
          refresh: response.json?.tokens?.refresh,
        },
      }
    );

    expect(thirdRefreshResponse.status).toBe(200);
    expect(thirdRefreshResponse.json?.tokens?.access).toBeDefined();
    expect(thirdRefreshResponse.json?.tokens?.refresh).toBeDefined();
  });

  it("should return 200 on /v1/auth/users/info to fetch user information with valid a access token", async () => {
    const response = await AUTH_GET<AuthModel.AuthInfo>("/auth/users/info");

    expect(response.status).toBe(200);
    expect(response.json?.user?.id).toBeDefined();
    expect(response?.json?.user?.sessions?.[0]).toBeDefined();
  });

  describe("user profile updates", () => {
    it("should update user settings successfully", async () => {
      const updateData = {
        settings: {
          language: "es",
          timezone: "America/New_York",
          highContrast: true,
          showProfilePictures: false,
        },
      };

      const response = await AUTH_PATCH("/auth/users", updateData);

      expect(response.status).toBe(204);
    });

    it("should handle empty settings update gracefully", async () => {
      const response = await AUTH_PATCH("/auth/users", {});

      expect(response.status).toBe(204);
    });

    it("should update partial settings", async () => {
      const updateData = {
        settings: {
          dateFormat: "DD/MM/YYYY",
          timeFormat: "24",
        },
      };

      const response = await AUTH_PATCH("/auth/users", updateData);

      expect(response.status).toBe(204);
    });

    it("should require authentication", async () => {
      const updateData = {
        settings: {
          language: "fr",
        },
      };

      const response = await PATCH("/auth/users", updateData);

      expect(response.status).toBe(401);
    });

    it("should accept any valid settings data", async () => {
      const updateData = {
        settings: {
          language: "fr-FR",
          timezone: "Europe/Paris",
        },
      };

      const response = await AUTH_PATCH("/auth/users", updateData);

      expect(response.status).toBe(204);
    });
  });
});
