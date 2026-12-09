// Шаг 2: приложение спрашивает этот адрес каждые несколько секунд, пока проверка не закончится.
import { RD_API, json, getKey, checkAccess } from "./_shared.mjs";

const DONE = new Set(["AUTHENTIC", "FAKE", "SUSPICIOUS", "NOT_APPLICABLE", "UNABLE_TO_EVALUATE", "DOWNLOAD_FAILED"]);

export default async (req) => {
  if (req.method !== "GET") return json(405, { error: "method" });
  const denied = checkAccess(req);
  if (denied) return denied;
  const key = getKey();
  if (!key) return json(500, { error: "no_key" });

  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[A-Za-z0-9._-]{4,128}$/.test(id)) return json(400, { error: "bad_id" });

  try {
    const r = await fetch(RD_API + "/media/users/" + encodeURIComponent(id), {
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    });
    if (r.status === 404) return json(200, { status: "ANALYZING" }); // файл ещё обрабатывается
    if (!r.ok) return json(502, { error: "upstream", status: r.status });
    const d = await r.json();
    const status = d?.resultsSummary?.status || d?.overallStatus || "ANALYZING";
    let score = d?.resultsSummary?.metadata?.finalScore;
    if (typeof score !== "number") score = null;
    // Отдаём приложению только итог: статус и оценку (0–100). Остальное не передаём.
    return json(200, { status, score, done: DONE.has(status) });
  } catch (e) {
    return json(502, { error: "network" });
  }
};

export const config = { path: "/api/check-result" };
