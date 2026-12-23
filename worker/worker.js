// L10 Full Stack – Cloudflare Worker
// Returns nut information for three FICTIONAL demo dishes.
// All data here is fictional and for demonstration purposes only.

const DISCLAIMER = "מידע בדיוני להדגמה בלבד – אין להסתמך עליו לצורך מידע אלרגני.";

// Must match the dish cards and LOCAL_DISHES in site/index.html.
const DISHES = {
  "1": { name: "סלט קינואה ועשבי תיבול", containsNuts: true,  nuts: "אגוזי מלך" },
  "2": { name: "שקשוקה ירוקה",           containsNuts: false, nuts: "" },
  "3": { name: "פסטה לימון ובזיליקום",   containsNuts: false, nuts: "" }
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS
    }
  });
}

function answerFor(dish) {
  return dish.containsNuts
    ? `כן, המנה מכילה ${dish.nuts}.`
    : "לא, המנה אינה מכילה אגוזים.";
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== "GET") {
      return json({ ok: false, error: "Method not allowed. Use GET.", fictional: true }, 405);
    }

    const id = new URL(request.url).searchParams.get("dish");

    if (id === null || id === "") {
      return json({
        ok: false,
        error: "Missing 'dish' parameter. Use ?dish=1, ?dish=2 or ?dish=3.",
        fictional: true,
        disclaimer: DISCLAIMER
      }, 400);
    }

    const dish = Object.hasOwn(DISHES, id) ? DISHES[id] : null;
    if (!dish) {
      return json({
        ok: false,
        error: `Unknown dish '${id}'. Valid values: 1, 2, 3.`,
        fictional: true,
        disclaimer: DISCLAIMER
      }, 404);
    }

    return json({
      ok: true,
      id: Number(id),
      name: dish.name,
      containsNuts: dish.containsNuts,
      nuts: dish.nuts,
      answer: answerFor(dish),
      fictional: true,
      disclaimer: DISCLAIMER
    });
  }
};
