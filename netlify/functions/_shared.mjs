// Общие помощники для функций проверки.
export const RD_API = "https://api.prd.realitydefender.xyz/api";

export function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function getKey() {
  return process.env.REALITY_DEFENDER_API_KEY || "";
}

// Необязательный код доступа: если в Netlify задана переменная APP_ACCESS_CODE,
// проверка работает только у тех, кто ввёл этот код (например, у ваших тестировщиков).
export function checkAccess(req) {
  const need = process.env.APP_ACCESS_CODE || "";
  if (!need) return null;
  const got = req.headers.get("x-access-code") || "";
  if (got !== need) return json(401, { error: "need_code" });
  return null;
}
