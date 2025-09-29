export abstract class CryptoService {
  protected static alphabet = "ABCDEFGHIJKLMNPQRSTUVWXYZ123456789";

  static async code() {
    const array = new Uint8Array(6);

    crypto.getRandomValues(array);

    let code = "";

    for (let i = 0; i < 6; i++) {
      code += this.alphabet[array[i] % this.alphabet.length];
    }

    return code;
  }
}
