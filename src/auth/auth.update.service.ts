import { prisma } from "@/database/client";
import { removeUndefined } from "@/utils/object";
import { status } from "elysia";
import { AuthModel } from "./auth.model";
import { User } from "@gen/prismabox/User";

export abstract class AuthUpdateService {
  static async updateUser(
    payload: AuthModel.UpdateUserRequest,
    { user }: { user: typeof User.static }
  ) {
    const data = removeUndefined(payload);

    await prisma.user.update({
      where: { id: user.id },
      data,
    });

    return status(204);
  }
}
