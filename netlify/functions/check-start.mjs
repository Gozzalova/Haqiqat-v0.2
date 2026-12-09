// Шаг 1: принимает фото от приложения, отправляет его в Reality Defender и возвращает номер проверки.
// Фото не сохраняется на нашей стороне: оно только пересылается и сразу забывается.
import { RD_API, json, getKey, checkAccess } from "./_shared.mjs";

const MAX_BYTES = 4 * 1024 * 1024; // 4 МБ после декодирования (лимит запроса Netlify — около 6 МБ)
const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "method" });
  const denied = checkAccess(req);
  if (denied) return denied;
  const key = getKey();
  if (!key) return json(500, { error: "no_key" });

  let body;
  try { body = await req.json(); } catch { return json(400, { error: "bad_json" }); }
  const type = String(body.type || "");
  const ext = TYPES[type];
  if (!ext) return json(400, { error: "bad_type" });
  if (typeof body.data !== "string") return json(400, { error: "no_data" });

  let bytes;
  try { bytes = Buffer.from(body.data, "base64"); } catch { return json(400, { error: "bad_data" }); }
  if (!bytes.length) return json(400, { error: "no_data" });
  if (bytes.length > MAX_BYTES) return json(413, { error: "too_big" });

  // Имя файла не несёт данных пользователя.
  const fileName = "haqiqat-" + Date.now() + "." + ext;

  try {
    const pre = await fetch(RD_API + "/files/aws-presigned", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify({ fileName }),
    });
    const preJson = await pre.json().catch(() => ({}));
    if (pre.status === 401 || pre.status === 403) return json(502, { error: "bad_key" });
    if (pre.status === 429) return json(429, { error: "limit" });
    if (!pre.ok) return json(502, { error: "upstream", status: pre.status });

    const signedUrl = preJson?.response?.signedUrl || preJson?.signedUrl;
    const requestId = preJson?.requestId || preJson?.response?.requestId || preJson?.mediaId || preJson?.response?.mediaId;
    if (!signedUrl || !requestId) return json(502, { error: "upstream_shape" });

    // Загрузка: только сами байты файла, без дополнительных заголовков (так требует документация).
    const put = await fetch(signedUrl, { method: "PUT", body: bytes });
    if (!put.ok) return json(502, { error: "upload_failed", status: put.status });

    return json(200, { requestId });
  } catch (e) {
    return json(502, { error: "network" });
  }
};

export const config = { path: "/api/check-start" };
