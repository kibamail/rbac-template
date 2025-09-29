import { status } from "elysia";
import { AuthModel } from "./auth.model";
import { prisma } from "@/database/client";
import { CryptoService } from "@/crypto/crypto.service";
import { JWTPayloadInput } from "@elysiajs/jwt";
import type { JWTVerifyOptions } from "jose";
import jsonwebtokens, { JwtPayload } from "jsonwebtoken";

type JwtSign = (payload: JWTPayloadInput & { uid: string }) => Promise<string>;
type JwtVerify = (
  token: string,
  options?: JWTVerifyOptions
) => Promise<{ uid: string } | false>;

export abstract class AuthService {
  protected static jwtConfig = {
    ACCESS_TTL: 60 * 15, // 15 minutes
    REFRESH_TTL: 60 * 60 * 24 * 30, // 30 days
  };

  static async request({ email }: AuthModel.AuthRequest) {
    const code = await CryptoService.code();
    const confirmationCode = await Bun.password.hash(code);

    await prisma.user.upsert({
      where: {
        email,
      },
      create: {
        email,
        confirmationCode,
      },
      update: {
        confirmationCode,
      },
    });

    return status(204);
  }

  static async confirm(
    { email, code, session }: AuthModel.AuthConfirm,
    sign: JwtSign
  ) {
    const user = await prisma.user.findFirstOrThrow({ where: { email } });

    if (!user.confirmationCode) {
      throw status(422, AuthModel.AuthConfirmFailedResponse);
    }

    const isCodeValid = await Bun.password.verify(code, user.confirmationCode);

    if (!isCodeValid) {
      throw status(422, AuthModel.AuthConfirmFailedResponse);
    }

    const jti = Bun.randomUUIDv7();
    const now = Math.floor(Date.now() / 1000);
    const refreshExpiresAt = now + this.jwtConfig.REFRESH_TTL;

    const updatedUser = await prisma.user.update({
      data: {
        confirmationCode: null,
        sessions: {
          create: {
            currentJti: jti,
            ipAddress: session.ip,
            platform: session.platform,
            userAgent: session.userAgent,
            deviceFingerprint: session.fingerprint,
            expiresAt: new Date(refreshExpiresAt * 1000),
          },
        },
      },
      where: {
        id: user.id,
      },
      include: {
        sessions: {
          where: {
            currentJti: jti,
          },
        },
      },
    });

    return this.tokens(sign, {
      uid: user.id,
      session: updatedUser.sessions[0].id,
      jti,
      now,
    });
  }

  protected static async tokens(
    sign: JwtSign,
    {
      uid,
      session,
      jti,
      now,
    }: { uid: string; session: string; jti: string; now: number }
  ) {
    const refreshExpiresAt = now + this.jwtConfig.REFRESH_TTL;
    const accessExpiresAt = now + this.jwtConfig.ACCESS_TTL;

    const access = await sign({
      sub: uid,
      uid: uid,
      iat: true,
      exp: accessExpiresAt,
    });

    const refresh = await sign({
      sub: uid,
      uid,
      jti,
      iat: true,
      exp: refreshExpiresAt,
    });

    return {
      user: {
        id: uid,
      },
      session: {
        id: session,
      },
      tokens: {
        access,
        refresh,
        expiration: {
          access: accessExpiresAt,
          refresh: refreshExpiresAt,
        },
      },
    };
  }

  static async refresh(
    { session, tokens }: AuthModel.AuthRequestRefresh,
    jwt: {
      sign: JwtSign;
      verify: JwtVerify;
    }
  ) {
    const currentSession = await prisma.session.findFirstOrThrow({
      where: {
        id: session.id,
      },
      select: {
        id: true,
        currentJti: true,
        user: {
          select: {
            id: true,
          },
        },
      },
    });

    const refresh = await jwt.verify(tokens.refresh);

    if (!refresh) {
      throw status(422, AuthModel.AuthRefreshRequestFailedResponse);
    }

    const payload = jsonwebtokens.decode(tokens.refresh) as JwtPayload;

    if (payload.sub !== currentSession.user.id) {
      throw status(422, AuthModel.AuthRefreshRequestFailedResponse);
    }

    if (payload.jti !== currentSession.currentJti) {
      throw status(422, AuthModel.AuthRefreshRequestFailedResponse);
    }

    const jti = Bun.randomUUIDv7();

    const now = Math.floor(Date.now() / 1000);

    const refreshExpiresAt = now + this.jwtConfig.REFRESH_TTL;

    await prisma.session.update({
      data: {
        currentJti: jti,
        expiresAt: new Date(refreshExpiresAt * 1000),
      },
      where: {
        id: currentSession.id,
      },
    });

    return this.tokens(jwt.sign, {
      uid: currentSession.user.id,
      session: currentSession.id,
      jti,
      now,
    });
  }
}
