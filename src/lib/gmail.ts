import "server-only";
import { readJson } from "./channels/types";

export async function gmailAddress(accessToken: string) {
  const data = await readJson(
    await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${accessToken}` } }),
  );
  return String(data.email);
}

function encodeHeader(v: string) {
  return /^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v, "utf8").toString("base64")}?=`;
}

export async function gmailSend(
  accessToken: string,
  msg: { from: string; fromName: string; to: string; subject: string; html: string; unsubscribeUrl: string },
) {
  const body = Buffer.from(msg.html, "utf8").toString("base64").replace(/.{76}/g, "$&\r\n");
  const mime = [
    `From: ${encodeHeader(msg.fromName)} <${msg.from}>`,
    `To: ${msg.to}`,
    `Subject: ${encodeHeader(msg.subject)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    `List-Unsubscribe: <${msg.unsubscribeUrl}>`,
    "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
    "",
    body,
  ].join("\r\n");
  const raw = Buffer.from(mime, "utf8").toString("base64url");
  return readJson(
    await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ raw }),
    }),
  );
}
