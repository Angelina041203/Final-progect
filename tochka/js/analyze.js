/* ==========================================================================
   analyze.js — распознавание маркеров и определение этапа.
   Никакого ИИ и никакой сети: детерминированные правила, всё в браузере.
   Это принципиально — сервис не должен отправлять переписку никуда.
   ========================================================================== */

(function (TN) {
  "use strict";

  /**
   * Разбирает переписку.
   * @param {string} text — сырой текст переписки
   * @returns {{found: Array, stage: number, techs: string[]}}
   */
  TN.analyze = function (text) {
    var lines = text.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    var found = [];

    TN.MARKERS.forEach(function (m) {
      var quotes = [];
      m.pat.forEach(function (re) {
        lines.forEach(function (line) {
          // не больше двух цитат на маркер, чтобы отчёт не разрастался
          if (re.test(line) && quotes.indexOf(line) === -1 && quotes.length < 2) {
            quotes.push(line);
          }
        });
      });
      if (!quotes.length) return;

      // «Предложено» или «сделано»? Для маркеров с done это решающее различие:
      // вербовщик может предлагать поджог, но пока человек его не совершил,
      // этап шкалы не поднимается.
      var performed = true;
      if (m.done) {
        performed = m.done.some(function (re) { return re.test(text); });
      }
      found.push({ m: m, quotes: quotes, performed: performed });
    });

    var stage = 0;
    found.forEach(function (f) {
      if (f.performed && f.m.stage > stage) stage = f.m.stage;
    });

    // Приёмы — вместе с теми же цитатами, что уже нашлись у маркеров: в шаге
    // «Как вас вели» должно быть видно не абстрактное описание приёма,
    // а то, что реально написано в этой переписке.
    var techs = [];
    var techQuotes = {};
    function addTechQuote(techId, quote) {
      if (!techId) return;
      if (techs.indexOf(techId) === -1) techs.push(techId);
      var qs = techQuotes[techId] || (techQuotes[techId] = []);
      if (qs.indexOf(quote) === -1 && qs.length < 2) qs.push(quote);
    }

    found.forEach(function (f) {
      f.quotes.forEach(function (q) { addTechQuote(f.m.tech, q); });
    });

    // «Обесценивание выхода» ловим отдельно — это ядро схемы, и оно
    // встречается в формулировках, не привязанных к одному маркеру словаря.
    var noexitRe = /назад дороги нет|поздно отказ|уже соучастник/i;
    lines.forEach(function (line) {
      if (noexitRe.test(line)) addTechQuote("noexit", line);
    });

    return { found: found, stage: stage, techs: techs, techQuotes: techQuotes };
  };

  /**
   * Достаёт текст переписки из JSON-экспорта Telegram Desktop.
   * Поддерживает и экспорт одного чата, и полный экспорт аккаунта.
   * @returns {string} — пустая строка, если распознать не удалось
   */
  TN.parseTelegramExport = function (raw) {
    var json;
    try { json = JSON.parse(raw); } catch (e) { return ""; }

    var messages = json.messages;
    if (!messages && json.chats && json.chats.list && json.chats.list.length) {
      // полный экспорт: берём самый длинный диалог
      var best = null;
      json.chats.list.forEach(function (c) {
        if (c.messages && (!best || c.messages.length > best.length)) best = c.messages;
      });
      messages = best;
    }
    if (!messages || !messages.length) return "";

    var out = [];
    messages.forEach(function (m) {
      var t = m.text;
      if (Array.isArray(t)) {
        t = t.map(function (p) { return typeof p === "string" ? p : (p.text || ""); }).join("");
      }
      if (t) out.push((m.from || "—") + ": " + t);
    });
    return out.join("\n");
  };

})(window.TN);
