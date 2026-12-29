import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";

// Separate local demo key. A deployment needs a managed key outside the database.
export function localKey(path) {
  if (!existsSync(path))
    writeFileSync(path, randomBytes(32), { mode: 0o600, flag: "wx" });
  if (process.platform !== "win32" && statSync(path).mode & 0o077)
    throw Error("Закройте доступ к ключу командой chmod 600 .data/profile.key");
  const key = readFileSync(path);
  if (key.length !== 32) throw Error("Повреждён ключ профиля");
  return key;
}
export function profileSecrets(key) {
  return {
    seal(profile, credentials) {
      const nonce = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, nonce);
      cipher.setAAD(Buffer.from(profile));
      const payload = Buffer.concat([
        cipher.update(JSON.stringify(credentials), "utf8"),
        cipher.final(),
      ]);
      return {
        sealed: Buffer.concat([nonce, cipher.getAuthTag(), payload]).toString(
          "base64",
        ),
      };
    },
    open(profile, record) {
      if (!record) return null;
      const bytes = Buffer.from(record.sealed, "base64");
      const decipher = createDecipheriv(
        "aes-256-gcm",
        key,
        bytes.subarray(0, 12),
      );
      decipher.setAAD(Buffer.from(profile));
      decipher.setAuthTag(bytes.subarray(12, 28));
      return JSON.parse(
        Buffer.concat([
          decipher.update(bytes.subarray(28)),
          decipher.final(),
        ]).toString("utf8"),
      );
    },
  };
}
