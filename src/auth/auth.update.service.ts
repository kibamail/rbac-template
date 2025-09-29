import { prisma } from "@/database/client";
import { removeUndefined } from "@/utils/object";
import { status } from "elysia";
import { AuthModel } from "./auth.model";

export abstract class AuthUpdateService {
  static async updateUser(
    payload: AuthModel.UpdateUserRequest,
    { user }: AuthModel.AuthenticatedUser
  ) {
    const data = removeUndefined(payload);

    await prisma.user.update({
      where: { id: user.id },
      data,
    });

    return status(204);
  }
}
