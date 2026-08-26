/* ==========================================================================
   server.js — минимальный приёмник обезличенных карточек.
   Запуск:  node server/server.js      (нужен Node 18+, зависимостей нет)

   Отвечает за три вещи:
     1. принять карточку, проверив её по схеме и отбросив всё лишнее;
     2. отдать агрегаты с порогом k-анонимности;
     3. сформировать выгрузку по запросу.

   Чего он НЕ делает и делать не должен:
     — не пишет IP-адреса, User-Agent, Referer и любые заголовки;
     — не ставит cookie и не выдаёт идентификаторов;
     — не хранит время с точностью выше даты;
     — не принимает ни одного поля со свободным текстом.
   ========================================================================== */

"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8787;
const DB = path.join(__dirname, "cards.jsonl");
const K = 15;                 // порог k-анонимности
const NOISE_P = 0.15;         // вероятность инверсии, заданная на клиенте

/* ---------- 1. Схема. Всё, чего нет в списке, отбрасывается --------------- */
const ENUMS = {
  okrug:    ["", "CFO", "SZFO", "YUFO", "SKFO", "PFO", "UFO", "SFO", "DFO"],
  age:      ["", "14-17", "18-25", "26-45", "46+"],
  platform: ["", "telegram", "whatsapp", "vk", "game", "dating", "sms", "other"],
  contact:  ["", "ad", "stranger", "friend", "bot", "comment", "other"],
  payment:  ["", "crypto", "card", "cash", "promise", "other"],
  amount:   ["", "<1k", "1-5k", "5-20k", "20-50k", ">50k"],
  target:   ["", "rail", "power", "comms", "gov", "military", "transport", "other"],
  outcome:  ["", "refused", "reported", "lawyer", "ongoing"]
};

const MARKER_IDS = ["job", "money", "agree", "secret", "recon", "object",
                    "means", "done", "press", "impun", "legit", "weus", "urgent"];
const TECH_IDS = ["euphem", "salami", "legit", "normal", "debt", "isolate",
                  "urgency", "impunity", "weus", "devalue", "threat", "noexit"];

/**
 * Пересобирает карточку с нуля по схеме. Именно пересобирает, а не «валидирует»:
 * в базу попадает только то, что мы сами построили из разрешённых значений.
 * Любое лишнее поле, которое кто-то допишет в запрос, просто не переживёт эту функцию.
 */
function sanitize(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.v !== 1) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.day || "")) return null;

  const card = {
    v: 1,
    day: raw.day,
    stage: Number.isInteger(raw.stage) && raw.stage >= 0 && raw.stage <= 5 ? raw.stage : 0,
    noise: raw.noise === true,
    markers: Array.isArray(raw.markers) ? raw.markers.filter(m => MARKER_IDS.includes(m)) : [],
    techniques: Array.isArray(raw.techniques) ? raw.techniques.filter(t => TECH_IDS.includes(t)) : []
  };
  for (const key of Object.keys(ENUMS)) {
    card[key] = ENUMS[key].includes(raw[key]) ? raw[key] : "";
  }
  return card;
}

/* ---------- 2. Хранилище: строка JSON на карточку ------------------------- */
function append(card) {
  fs.appendFileSync(DB, JSON.stringify(card) + "\n", "utf8");
}

function readAll() {
  if (!fs.existsSync(DB)) return [];
  return fs.readFileSync(DB, "utf8").split("\n").filter(Boolean).map(l => {
    try { return JSON.parse(l); } catch (e) { return null; }
  }).filter(Boolean);
}

/* ---------- 3. Агрегация -------------------------------------------------- */

/* Поправка на рандомизированный ответ.
   Клиент инвертирует каждый признак с вероятностью p. Наблюдаемая доля q
   связана с истинной долей d так:  q = d(1−p) + (1−d)p.
   Отсюда  d = (q − p) / (1 − 2p).
   Поправка применяется только к признакам (markers, techniques) и только
   к той части выборки, которая пришла с шумом. */
function correct(observedCount, noisyTotal, cleanCount, cleanTotal) {
  if (noisyTotal === 0) return cleanCount;
  const q = observedCount / noisyTotal;
  const d = (q - NOISE_P) / (1 - 2 * NOISE_P);
  const corrected = Math.max(0, Math.round(d * noisyTotal));
  return corrected + cleanCount;
}

function countBy(cards, key, dict) {
  const map = new Map();
  cards.forEach(c => map.set(c[key], (map.get(c[key]) || 0) + 1));
  return [...map.entries()]
    .map(([k, v]) => ({ label: dict[k] || k || "не указано", value: v, raw: k }))
    .sort((a, b) => b.value - a.value);
}

/* k-анонимность: срез, в котором меньше K наблюдений, не показывается.
   Он не выбрасывается из общего итога — он сворачивается в «прочее»,
   чтобы сумма сходилась и отсутствие среза само не было сигналом. */
function applyK(rows) {
  const kept = rows.filter(r => r.value >= K);
  const dropped = rows.filter(r => r.value < K);
  const suppressed = dropped.length;
  if (dropped.length) {
    kept.push({ label: "Прочее (срезы ниже порога)", value: dropped.reduce((a, r) => a + r.value, 0) });
  }
  return { rows: kept, suppressed };
}

const LBL = {
  okrug: { CFO: "Центральный", SZFO: "Северо-Западный", YUFO: "Южный", SKFO: "Северо-Кавказский",
           PFO: "Приволжский", UFO: "Уральский", SFO: "Сибирский", DFO: "Дальневосточный" },
  age: { "14-17": "14–17 лет", "18-25": "18–25 лет", "26-45": "26–45 лет", "46+": "46 лет и старше" },
  platform: { telegram: "Telegram", whatsapp: "WhatsApp", vk: "ВКонтакте", game: "Игровой чат",
              dating: "Сервис знакомств", sms: "СМС или звонок", other: "Иное" },
  payment: { crypto: "Криптовалюта", card: "Перевод на карту", cash: "Наличные", promise: "Обещали, не перевели", other: "Иное" },
  target: { rail: "Железная дорога", power: "Энергетика", comms: "Связь и вышки",
            gov: "Здание госоргана", military: "Военкомат", transport: "Транспорт", other: "Иной объект" },
  tech: { euphem: "Эвфемизация", salami: "Дробление", legit: "Ложная легитимность", normal: "Нормализация",
          debt: "Крючок обязательства", isolate: "Изоляция", urgency: "Срочность",
          impunity: "Ложная безнаказанность", weus: "Ложная общность", devalue: "Обесценивание объекта",
          threat: "Эскалация угроз", noexit: "Обесценивание выхода" }
};

/* Витрина принимает необязательные from/to (YYYY-MM-DD, включительно) —
   таймфрейм для выборки. Без них — за всё время, это же поведение,
   что было до появления фильтра. */
function aggregate(from, to) {
  const validDate = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const lo = validDate(from) ? from : null;
  const hi = validDate(to) ? to : null;

  let cards = readAll();
  if (lo) cards = cards.filter(c => c.day >= lo);
  if (hi) cards = cards.filter(c => c.day <= hi);

  const noisy = cards.filter(c => c.noise);
  const clean = cards.filter(c => !c.noise);
  let suppressed = 0;

  function dim(key, dict) {
    const r = applyK(countBy(cards, key, dict));
    suppressed += r.suppressed;
    return r.rows;
  }

  const techRows = TECH_IDS.map(id => ({
    label: LBL.tech[id] || id,
    value: correct(
      noisy.filter(c => c.techniques.includes(id)).length, noisy.length,
      clean.filter(c => c.techniques.includes(id)).length, clean.length
    )
  })).sort((a, b) => b.value - a.value);
  const techResult = applyK(techRows);
  suppressed += techResult.suppressed;
  const techniques = techResult.rows;

  const byDay = new Map();
  cards.forEach(c => byDay.set(c.day, (byDay.get(c.day) || 0) + 1));
  const weekly = [...byDay.entries()].sort().map(([d, v]) => ({ x: d.slice(5), y: v }));

  return {
    meta: {
      demo: false,
      period: (lo || hi)
        ? (lo || "начало") + " — " + (hi || "сегодня")
        : (weekly.length ? weekly[0].x + " — " + weekly[weekly.length - 1].x : "нет данных"),
      updated: new Date().toISOString().slice(0, 10),
      total: cards.length,
      k: K,
      suppressed,
      noiseShare: cards.length ? Math.round(noisy.length / cards.length * 100) : 0,
      note: "Данные самозаявленные. Это сигнал для профилактики, а не доказательство и не основание для процессуальных действий."
    },
    weekly,
    techniques,
    platforms: dim("platform", LBL.platform),
    ages:      dim("age", LBL.age),
    stages:    applyK(countBy(cards, "stage", {
                 0: "0 · Контакт", 1: "1 · Согласие", 2: "2 · Задаток",
                 3: "3 · Разведка", 4: "4 · Подготовка", 5: "5 · Действие"
               })).rows.sort((a, b) => String(a.label).localeCompare(String(b.label))),
    payment:   dim("payment", LBL.payment),
    targets:   dim("target", LBL.target),
    okrug:     dim("okrug", LBL.okrug)
  };
}

/* ---------- 4. HTTP ------------------------------------------------------- */
const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  if (req.method === "POST" && req.url === "/api/report") {
    let body = "";
    req.on("data", ch => {
      body += ch;
      if (body.length > 4096) { req.destroy(); }   // карточка не может быть большой
    });
    req.on("end", () => {
      let card = null;
      try { card = sanitize(JSON.parse(body)); } catch (e) { card = null; }
      if (!card) { res.writeHead(400); return res.end('{"ok":false}'); }
      append(card);
      res.writeHead(204);                          // ничего не возвращаем: нечего отслеживать
      res.end();
    });
    return;
  }

  if (req.method === "GET" && req.url.split("?")[0] === "/api/aggregate") {
    const q = new URL(req.url, "http://localhost").searchParams;
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify(aggregate(q.get("from"), q.get("to"))));
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, () => {
  console.log("Приёмник карточек: http://localhost:" + PORT);
  console.log("  POST /api/report     — принять карточку");
  console.log("  GET  /api/aggregate  — витрина с порогом k =", K);
  console.log("Хранилище:", DB);
});
