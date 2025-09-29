import { prisma } from "@/database/client";
import bearer from "@elysiajs/bearer";
import jwt from "@elysiajs/jwt";
import { User } from "@gen/prismabox/User";
import Elysia, { status, t } from "elysia";
import { AuthModel } from "./auth.model";
import { Action, Resource } from "@gen/prisma";

export const authJwt = new Elysia({ name: "auth.jwt" })
  .use(bearer())
  .use(
    jwt({
      name: "jwt",
      secret: Bun.env.AUTH_JWT_SECRET as string,
      schema: t.Object({
        uid: t.String(),
      }),
    })
  )
  .derive({ as: "global" }, async function auth({ bearer, jwt }): Promise<{
    user: typeof User.static;
    authorize: (
      resource: Resource,
      action: Action,
      workspaceId?: string
    ) => void;
  }> {
    const token = await jwt.verify(bearer);

    if (!token) {
      throw status(401, AuthModel.AuthUnauthorizedResponse);
    }

    const user = await prisma.user.findFirstOrThrow({
      where: {
        id: token.uid,
      },
      include: {
        memberships: {
          include: {
            roles: {
              include: {
                role: {
                  include: {
                    permissions: {
                      include: {
                        permission: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        workspaces: true,
        sessions: true,
        membershipRoles: true,
      },
    });

    return {
      user,
      authorize(resource: Resource, action: Action, workspaceId?: string) {
        let relevantMemberships = user.memberships;

        let authorized = false;

        if (workspaceId) {
          relevantMemberships = user.memberships.filter(
            (membership) => membership.workspaceId === workspaceId
          );

          if (relevantMemberships.length === 0) {
            throw status(403, AuthModel.AuthWorkspaceNotMemberResponse);
          }
        }

        for (const membership of relevantMemberships) {
          for (const memberRole of membership.roles) {
            for (const rolePermission of memberRole.role.permissions) {
              if (
                rolePermission.permission.resource === resource &&
                rolePermission.permission.action === action &&
                rolePermission.effect === "ALLOW"
              ) {
                authorized = true;
              }
            }
          }
        }

        if (!authorized) {
          throw status(401, AuthModel.AuthUnauthorizedResponse);
        }
      },
    } as unknown as {
      user: typeof User.static;
      authorize: (
        resource: Resource,
        action: Action,
        workspaceId?: string
      ) => void;
    };
  });
