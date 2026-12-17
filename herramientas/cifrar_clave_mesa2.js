/* Cifra la clave del examen IA mesa 2 (AES-256-GCM + PBKDF2-SHA256) para que la
   página del alumno pueda mostrar la corrección con la clave docente.
   Uso:  node herramientas/cifrar_clave_mesa2.js "<clave docente>"   */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const RAIZ = path.resolve(__dirname, "..");
const clave = process.argv[2] || "ia2026ia";
const SECRETO = JSON.parse(fs.readFileSync(path.join(RAIZ, "docente/clave-mesa2.json"), "utf8"));

const iter = 210000;
const salt = crypto.randomBytes(16);
const iv = crypto.randomBytes(12);
const key = crypto.pbkdf2Sync(Buffer.from(clave, "utf8"), salt, iter, 32, "sha256");
const c = crypto.createCipheriv("aes-256-gcm", key, iv);
const ct = Buffer.concat([c.update(Buffer.from(JSON.stringify(SECRETO), "utf8")), c.final()]);
const tag = c.getAuthTag();

const blob = {
  v: 1, kdf: "PBKDF2-SHA256", iter: iter, cifrado: "AES-256-GCM",
  salt: salt.toString("base64"), iv: iv.toString("base64"), tag: tag.toString("base64"), ct: ct.toString("base64")
};
const destino = path.join(RAIZ, "docs/mesa2/clave-cifrada.json");
fs.writeFileSync(destino, JSON.stringify(blob, null, 2) + "\n", "utf8");
console.log("clave cifrada -> docs/mesa2/clave-cifrada.json (" + ct.length + " bytes)");
console.log("clave docente usada: " + clave + " (hash djb2 para el bloqueo de pegado: " +
  (function (s) { let h = 5381; for (const ch of s) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0; return ("0000000" + h.toString(16)).slice(-8); })(clave) + ")");
