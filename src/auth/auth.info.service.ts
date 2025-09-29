import { AuthModel } from "./auth.model";

export abstract class AuthInfoService {
  static async info({ user }: AuthModel.AuthInfo) {
    return { user };
  }
}
