# ארכיטקטורה – L10 Full Stack

<div dir="rtl">

המערכת בנויה משלושה חלקים נפרדים, וכולם רצים בחינם:

1. **אתר סטטי** – `site/index.html`, מתארח ב-Cloudflare Pages.
2. **API ללא שרת** – `worker/worker.js`, רץ כ-Cloudflare Worker.
3. **דף מקומי דרך מנהרה** – `local/hello.html`, מוגש מהמחשב שלי ונחשף זמנית דרך Cloudflare Quick Tunnel.

</div>

## תרשים כללי

```mermaid
flowchart LR
    U["Browser (visitor)"]

    subgraph CF["Cloudflare (Free plan)"]
        P["Cloudflare Pages<br/>roni-sagi-l10.pages.dev<br/>site/index.html"]
        W["Cloudflare Worker<br/>roni-sagi-l10-api.sagironi100.workers.dev<br/>worker/worker.js"]
        T["Quick Tunnel edge<br/>*.trycloudflare.com"]
    end

    subgraph PC["My computer"]
        C["cloudflared<br/>(outbound connection, port 7844)"]
        S["Python http.server<br/>127.0.0.1:8080<br/>serves local/ only"]
        H["local/hello.html"]
    end

    GH["GitHub repository<br/>(source code only)"]

    U -- "1. GET /" --> P
    P -- "HTML + CSS + JS" --> U
    U -- "2. fetch GET ?dish=1|2|3" --> W
    W -- "JSON + CORS headers" --> U

    U -. "3. GET /hello.html" .-> T
    T -. "via tunnel" .-> C
    C --> S --> H

    GH -. "code is stored here,<br/>not served from here" .- P
```

## זרימת בקשה – כפתור "האם המנה מכילה אגוזים?"

```mermaid
sequenceDiagram
    participant B as Browser
    participant P as Cloudflare Pages
    participant W as Cloudflare Worker

    B->>P: GET https://roni-sagi-l10.pages.dev/
    P-->>B: index.html (HTML, CSS and JS in one file)
    Note over B: The user clicks a dish button
    B->>W: GET /?dish=1  (Accept: application/json)
    alt dish = 1, 2 or 3
        W-->>B: 200 {ok:true, name, containsNuts, nuts, answer, fictional:true}
    else unknown dish
        W-->>B: 404 {ok:false, error, fictional:true}
    else missing dish parameter
        W-->>B: 400 {ok:false, error, fictional:true}
    end
    Note over B: Shows the answer, or a Hebrew error message<br/>(network error, 10s timeout, invalid JSON, HTTP error)
```

## תרשים טקסט (למקרה שהתרשים לא מוצג)

```text
                         ┌──────────────── Cloudflare (Free) ────────────────┐
                         │                                                   │
 ┌──────────┐  GET /     │  ┌───────────────────────┐                        │
 │ Browser  │───────────────▶│ Pages                 │  site/index.html       │
 │          │◀───────────────│ roni-sagi-l10.pages.dev                        │
 │          │            │  └───────────────────────┘                        │
 │          │ ?dish=1..3 │  ┌───────────────────────┐                        │
 │          │───────────────▶│ Worker                │  worker/worker.js      │
 │          │◀───────────────│ JSON + CORS           │                        │
 │          │            │  └───────────────────────┘                        │
 │          │ /hello.html│  ┌───────────────────────┐                        │
 │          │ ─ ─ ─ ─ ─ ─ ─ ▶│ Quick Tunnel edge     │                        │
 └──────────┘            │  └──────────┬────────────┘                        │
                         └─────────────│─────────────────────────────────────┘
                                       │ tunnel (outbound from the PC, port 7844)
                         ┌─────────────▼──────────── My computer ────────────┐
                         │  cloudflared ──▶ http.server 127.0.0.1:8080        │
                         │                  serves local/ only ──▶ hello.html │
                         └───────────────────────────────────────────────────┘
```

<div dir="rtl">

## החלטות תכנון

| החלטה | הסיבה |
|---|---|
| כל ה-CSS וה-JS בתוך `index.html` | דרישת התרגיל; קובץ אחד, בלי ספריות חיצוניות |
| ה-Worker מחזיר JSON עם `Access-Control-Allow-Origin: *` | האתר וה-Worker נמצאים בכתובות שונות, ולכן הדפדפן דורש CORS |
| מזהי מנות `1`, `2`, `3` | תואמים בדיוק בין `data-dish` באתר לבין `?dish=` ב-Worker |
| `fictional: true` ואזהרה בכל תשובה | הנתונים בדיוניים, ובמיוחד מידע על אלרגנים לא צריך להיראות אמיתי |
| השרת המקומי מאזין ל-`127.0.0.1` בלבד ומגיש רק את `local/` | המנהרה חושפת רק את התיקייה הזאת, ולא את שאר המחשב או את הפרויקט |
| `cloudflared` יוצר חיבור יוצא בלבד | לא צריך לפתוח פורטים בראוטר או בחומת האש |

</div>
