/* ==========================================================================
   ui.js — примитивы интерфейса и рендеринг блоков.
   Виджеты: тултип терминов, модальное окно, тосты, липкий статус,
   переключатель темы, кнопка экстренного выхода.
   ========================================================================== */

(function (TN) {
  "use strict";

  var UI = TN.ui = {};

  /* ---------- 1. Мелкие помощники ----------------------------------------- */
  UI.el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  };
  UI.$ = function (sel, root) { return (root || document).querySelector(sel); };
  UI.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m];
    });
  }

  /**
   * Превращает {термин} в текстах данных в интерактивный термин с подсказкой.
   * Возвращает готовый HTML — входные данные наши собственные, но всё
   * равно экранируем, чтобы правка data.js не могла сломать разметку.
   */
  UI.linkTerms = function (raw) {
    var html = escapeHtml(raw).replace(/\{([^}]+)\}/g, function (_, word) {
      var key = word.toLowerCase();
      if (!TN.GLOSSARY[key]) return word;
      return '<span class="term" tabindex="0" data-term="' + escapeHtml(key) + '">' + word + "</span>";
    });
    // **жирный** — та же логика, что и {термин}: текст экранирован ещё до
    // подстановки, поэтому разметка не может прийти извне и что-то сломать.
    return html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  };

  /* ---------- 2. Тултип терминов ------------------------------------------ */
  var tip;
  function ensureTip() {
    if (tip) return tip;
    tip = UI.el("div", null);
    tip.id = "tip";
    tip.setAttribute("role", "tooltip");
    document.body.appendChild(tip);
    return tip;
  }

  UI.showTip = function (target, text) {
    var t = ensureTip();
    t.textContent = text;
    t.dataset.open = "false";
    t.classList.remove("below");
    // Сначала показываем невидимым, чтобы измерить реальные размеры —
    // у длинных подсказок (например, про закон) высота заранее не известна.
    t.style.left = "0px"; t.style.top = "0px";
    var r = target.getBoundingClientRect();
    var tr = t.getBoundingClientRect();
    var left = r.left + window.scrollX + r.width / 2 - tr.width / 2;
    var maxLeft = window.scrollX + document.documentElement.clientWidth - tr.width - 12;
    left = Math.max(window.scrollX + 12, Math.min(left, maxLeft));

    // Сверху не хватает места (термин у самого верха страницы, а подсказка
    // длинная) — показываем под термином вместо того, чтобы обрезать верх
    // подсказки за пределами экрана.
    var below = r.top - tr.height - 10 < 8;
    var top = below ? r.bottom + window.scrollY + 10 : r.top + window.scrollY - tr.height - 10;

    t.style.left = left + "px";
    t.style.top = top + "px";
    t.classList.toggle("below", below);
    t.style.setProperty("--arrow", (r.left + window.scrollX + r.width / 2 - left - 5) + "px");
    t.dataset.open = "true";
  };

  UI.hideTip = function () { if (tip) tip.dataset.open = "false"; };

  UI.initTooltips = function () {
    function handler(e) {
      var el = e.target.closest ? e.target.closest(".term") : null;
      if (!el) { UI.hideTip(); return; }
      var text = TN.GLOSSARY[el.dataset.term];
      if (text) UI.showTip(el, text);
    }
    document.addEventListener("mouseover", handler);
    document.addEventListener("focusin", handler);
    document.addEventListener("mouseout", function (e) {
      if (e.target.closest && e.target.closest(".term")) UI.hideTip();
    });
    document.addEventListener("focusout", UI.hideTip);
    window.addEventListener("scroll", UI.hideTip, { passive: true });
  };

  /* ---------- 3. Модальное окно -------------------------------------------- */
  var lastFocused = null;

  UI.modal = function (opts) {
    var back = UI.$("#modal-back");
    var box = UI.$("#modal-box");
    lastFocused = document.activeElement;

    box.innerHTML = "";
    var close = UI.el("button", "modal-close", "×");
    close.setAttribute("aria-label", "Закрыть");
    close.addEventListener("click", UI.closeModal);
    box.appendChild(close);

    box.appendChild(UI.el("h3", null, opts.title));
    var body = UI.el("div", "modal-body");
    (opts.paragraphs || []).forEach(function (p) {
      var node = UI.el("p");
      node.innerHTML = UI.linkTerms(p);
      body.appendChild(node);
    });
    if (opts.node) body.appendChild(opts.node);
    box.appendChild(body);

    var foot = UI.el("div", "modal-foot");
    (opts.actions || [{ label: "Понятно", primary: true }]).forEach(function (a) {
      var b = UI.el("button", "btn" + (a.primary ? " primary" : ""), a.label);
      b.addEventListener("click", function () {
        if (a.onClick) a.onClick();
        if (a.keepOpen !== true) UI.closeModal();
      });
      foot.appendChild(b);
    });
    box.appendChild(foot);

    back.hidden = false;
    requestAnimationFrame(function () { back.dataset.open = "true"; });
    close.focus();
  };

  UI.closeModal = function () {
    var back = UI.$("#modal-back");
    if (back.hidden) return;
    back.dataset.open = "false";
    setTimeout(function () {
      back.hidden = true;
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }, 180);
  };

  UI.initModal = function () {
    var back = UI.$("#modal-back");
    back.addEventListener("click", function (e) { if (e.target === back) UI.closeModal(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") UI.closeModal(); });
  };

  /* ---------- 4. Тосты ------------------------------------------------------ */
  var TOAST_LIMIT = 2; // больше двух одновременно — это уже стена, а не подсказка

  UI.toast = function (message, kind) {
    var host = UI.$("#toasts");
    while (host.children.length >= TOAST_LIMIT) host.firstElementChild.remove();

    var t = UI.el("div", "toast" + (kind === "warn" ? " warn-toast" : ""), message);
    host.appendChild(t);
    requestAnimationFrame(function () { t.dataset.open = "true"; });
    setTimeout(function () {
      t.dataset.open = "false";
      setTimeout(function () { t.remove(); }, 260);
    }, kind === "warn" ? 5200 : 3400);
  };

  /* ---------- 5. Вкладки ---------------------------------------------------- */
  UI.initTabs = function () {
    var buttons = UI.$$("nav.tabs button");
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        buttons.forEach(function (o) { o.setAttribute("aria-selected", o === b ? "true" : "false"); });
        UI.$$(".panel").forEach(function (p) { p.hidden = p.id !== "tab-" + b.dataset.tab; });
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  };

  /* ---------- 6. Тема ------------------------------------------------------- */
  UI.initTheme = function () {
    var btn = UI.$("#themeToggle");
    var saved = null;
    try { saved = localStorage.getItem("tn-theme"); } catch (e) { /* приватный режим */ }
    if (saved) document.documentElement.setAttribute("data-theme", saved);

    btn.addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme");
      var next;
      if (cur === "dark") next = "light";
      else if (cur === "light") next = "dark";
      else {
        var sysDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
        next = sysDark ? "light" : "dark";
      }
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("tn-theme", next); } catch (e) {}
      btn.setAttribute("aria-label", next === "dark" ? "Светлая тема" : "Тёмная тема");
    });
  };

  /* ---------- 7. Экстренный выход -------------------------------------------
     Мгновенно стирает всё введённое и уводит на нейтральную страницу.
     Нужен, если экран может увидеть посторонний. Двойной Esc — то же самое.
     -------------------------------------------------------------------------- */
  UI.initPanic = function () {
    function flee() {
      UI.$$("textarea, input").forEach(function (f) { f.value = ""; });
      try { localStorage.removeItem("tn-draft"); sessionStorage.clear(); } catch (e) {}
      document.body.innerHTML = "";
      location.replace("https://ya.ru");
    }
    UI.$("#panic").addEventListener("click", flee);

    var lastEsc = 0;
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;

      // Esc при открытом окне закрывает окно и НЕ засчитывается в комбинацию.
      // Иначе человек, закрывший подряд две карточки норм, терял бы всё введённое.
      if (!UI.$("#modal-back").hidden) { lastEsc = 0; return; }

      var now = performance.now();
      if (now - lastEsc < 500) flee();
      lastEsc = now;
    });
  };

  /* ---------- 7a. Высота шапки как CSS-переменная -----------------------------
     Липкий статус должен вставать ровно под шапкой. Высота шапки зависит
     от того, перенеслась ли строка бренда, поэтому меряем её, а не гадаем.
     -------------------------------------------------------------------------- */
  UI.trackHeaderHeight = function () {
    var header = UI.$("header.top");
    function measure() {
      document.documentElement.style.setProperty("--header-h", header.offsetHeight + "px");
    }
    measure();
    window.addEventListener("resize", measure);
    if (window.ResizeObserver) new ResizeObserver(measure).observe(header);
  };

  /* ---------- 8. Липкий мини-статус ------------------------------------------ */
  UI.updateStatusbar = function (stageIndex) {
    var sb = UI.$("#statusbar");
    if (stageIndex === null || stageIndex === undefined) { sb.dataset.show = "false"; return; }
    var s = TN.STAGES[stageIndex];
    sb.className = s.exit === "narrow" ? "narrow" : s.exit === "closed" ? "closed" : "";
    UI.$(".sb-stage", sb).textContent = "Этап " + s.n + " · " + s.name;
    UI.$(".sb-verdict", sb).textContent = TN.EXIT_LABELS[s.exit];
    sb.dataset.show = "true";
  };

  /* ---------- 9. Рендер: шкала ----------------------------------------------- */
  UI.renderScale = function (stageIndex, onPick) {
    var track = UI.$("#scaleTrack");
    track.innerHTML = "";

    TN.STAGES.forEach(function (s) {
      var d = UI.el("div", "stage ex-" + s.exit);
      if (s.n <= stageIndex) d.classList.add("reached");
      if (s.n === stageIndex) d.classList.add("current");
      if (s.n > stageIndex) d.classList.add("dim");

      var tick = UI.el("div", "tick");
      tick.appendChild(UI.el("div", "stagenum", "Этап " + s.n));
      tick.appendChild(UI.el("div", "tickmark"));
      tick.appendChild(UI.el("div", "bead"));
      d.appendChild(tick);
      d.appendChild(UI.el("div", "stagename", s.name));
      d.appendChild(UI.el("div", "stagedesc", s.desc));
      track.appendChild(d);
    });

    var chips = UI.$("#stageChips");
    chips.innerHTML = "";
    TN.STAGES.forEach(function (s) {
      var b = UI.el("button", "chip", s.n + " · " + s.name);
      b.setAttribute("aria-pressed", s.n === stageIndex ? "true" : "false");
      b.addEventListener("click", function () { onPick(s.n); });
      chips.appendChild(b);
    });
  };

  /* ---------- 10. Рендер: вердикт --------------------------------------------- */
  UI.renderVerdict = function (stageIndex) {
    var s = TN.STAGES[stageIndex];
    var host = UI.$("#verdict");
    host.innerHTML = "";

    var box = UI.el("div", "verdict " + s.exit + " reveal");
    box.appendChild(UI.el("div", "label", TN.EXIT_LABELS[s.exit]));
    box.appendChild(UI.el("h3", null, s.head));

    // Первый абзац виден всегда, остальные — по клику: сразу после разбора
    // человеку нужен вывод, а не стена текста; но полный разбор остаётся
    // на расстоянии одного клика, ничего не потеряно.
    var first = UI.el("p");
    first.innerHTML = UI.linkTerms(s.text[0]);
    box.appendChild(first);

    if (s.text.length > 1) box.appendChild(UI.readMore(s.text.slice(1), "Читать разбор целиком"));

    host.appendChild(box);
  };

  /* ---------- 10a. Разворачиваемый текст --------------------------------------
     Общий виджет: первый экран показывает только summary, остальное — под
     клик. Используется везде, где абзацев больше одного-двух (вердикт,
     треки для преподавателей), чтобы страница не превращалась в простыню.
     -------------------------------------------------------------------------- */
  UI.readMore = function (paragraphs, label) {
    var det = UI.el("details", "readmore");
    det.appendChild(UI.el("summary", null, label || "Читать целиком"));
    paragraphs.forEach(function (t) {
      var p = UI.el("p");
      p.innerHTML = UI.linkTerms(t);
      det.appendChild(p);
    });
    return det;
  };

  /* ---------- 11. Рендер: маркеры ---------------------------------------------- */
  UI.renderMarkers = function (found) {
    var host = UI.$("#markers");
    host.innerHTML = "";

    if (!found.length) {
      host.appendChild(UI.el("p", "hint",
        "Характерных маркеров не обнаружено. Это не гарантия безопасности: словарь ограничен, а формулировки меняются. Ориентируйтесь на суть предложения, а не на совпадение слов."));
      return;
    }

    found.forEach(function (f) {
      var row = UI.el("div", "marker");

      var left = UI.el("div");
      left.appendChild(UI.el("div", "mgroup", f.m.group));
      left.appendChild(UI.el("div", "mtitle", f.m.title));
      if (f.m.done) {
        var wrapFlag = UI.el("div");
        wrapFlag.appendChild(UI.el("span", "flag " + (f.performed ? "check" : "ok"),
          f.performed ? "действие выполнено" : "только предложено"));
        left.appendChild(wrapFlag);
      }

      var right = UI.el("div");
      right.appendChild(UI.el("div", "mwhy", f.m.why));
      f.quotes.forEach(function (q) { right.appendChild(UI.el("div", "quote", "« " + q + " »")); });

      row.appendChild(left);
      row.appendChild(right);
      host.appendChild(row);
    });
  };

  /* ---------- 12. Рендер: карточка приёма ---------------------------------------- */
  UI.techCard = function (t) {
    var c = UI.el("div", "tcard" + (t.key ? " key" : ""));
    c.appendChild(UI.el("h4", null, t.title));
    c.appendChild(UI.el("div", "how", t.how));
    c.appendChild(UI.el("div", "say", t.say));
    var k = UI.el("div", "counter");
    k.appendChild(UI.el("b", null, "Что этому противопоставить"));
    k.appendChild(document.createTextNode(t.counter));
    c.appendChild(k);
    return c;
  };

  /**
   * Карточка приёма для «Как вас вели»: не общий пример фразы (t.say),
   * а то, что реально нашлось в этой переписке, плюс что нужно было
   * ответить — в отличие от UI.techCard, который для карты нарративов
   * общий и без привязки к конкретному тексту.
   */
  UI.techFoundCard = function (t, quotes) {
    var c = UI.el("div", "tcard" + (t.key ? " key" : ""));
    c.appendChild(UI.el("h4", null, t.title));
    (quotes || []).forEach(function (q) {
      c.appendChild(UI.el("div", "quote", "« " + q + " »"));
    });

    var det = UI.el("details", "readmore");
    det.appendChild(UI.el("summary", null, "Разбор приёма и как ответить"));
    det.appendChild(UI.el("div", "how", t.how));
    var k = UI.el("div", "counter");
    k.appendChild(UI.el("b", null, "Как нужно было ответить"));
    k.appendChild(document.createTextNode(t.counter));
    det.appendChild(k);
    c.appendChild(det);
    return c;
  };

  UI.renderTechniques = function (ids, techQuotes) {
    var host = UI.$("#techniques");
    host.innerHTML = "";
    var list = TN.TECHNIQUES.filter(function (t) { return ids.indexOf(t.id) > -1; });
    if (!list.length) {
      host.appendChild(UI.el("p", "hint", "Приёмы не распознаны. Полный набор — во вкладке «Карта нарративов»."));
      return;
    }
    list.forEach(function (t) { host.appendChild(UI.techFoundCard(t, techQuotes && techQuotes[t.id])); });
  };

  /* ---------- 13. Рендер: карточка нормы ------------------------------------------ */
  UI.articleCard = function (key) {
    var a = TN.ARTICLES[key];
    if (!a) return null;

    var c = UI.el("div", "acard");
    c.setAttribute("role", "button");
    c.setAttribute("tabindex", "0");
    c.appendChild(UI.el("div", "anum", a.num));
    c.appendChild(UI.el("div", "aname", a.name));
    c.appendChild(UI.el("div", "sanction", a.sanction));

    if (a.note) {
      var n = UI.el("div", "note");
      n.appendChild(UI.el("b", null, key === "31" ? "Ключевая норма. " : "Примечание об освобождении. "));
      n.appendChild(document.createTextNode(a.note));
      c.appendChild(n);
    }

    var meta = UI.el("div");
    meta.appendChild(UI.el("span", "flag " + (a.flag === "ok" ? "ok" : "check"),
      a.flag === "ok" ? "сверено 25.08.2026" : "требует сверки"));
    c.appendChild(meta);
    c.appendChild(UI.el("div", "more", "Подробнее →"));

    function open() {
      UI.modal({
        title: a.num + " — " + a.name,
        paragraphs: [a.sanction, a.full].concat(a.note ? ["Примечание. " + a.note] : []),
        actions: [{ label: "Закрыть", primary: true }]
      });
    }
    c.addEventListener("click", open);
    c.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
    return c;
  };

  UI.renderArticles = function (keys, hostSel) {
    var host = UI.$(hostSel);
    host.innerHTML = "";
    keys.forEach(function (k) {
      var c = UI.articleCard(k);
      if (c) host.appendChild(c);
    });
  };

  /* ---------- 14. Рендер: чек-лист --------------------------------------------- */
  UI.renderActions = function (stageIndex, isMinor, noSignal) {
    var host = UI.$("#actions");
    host.innerHTML = "";

    // Ничего не найдено — чек-лист с шагами вроде «прекратите общение»
    // вводит в заблуждение, когда обрывать нечего. Показываем короткое
    // «всё в порядке» вместо инструкции по несуществующей угрозе.
    if (noSignal) {
      var box = UI.el("div", "verdict open");
      box.appendChild(UI.el("div", "label", "Признаков не обнаружено"));
      box.appendChild(UI.el("h3", null, "Всё в порядке, это безопасно"));
      box.appendChild(UI.el("p", null, "Специальных действий предпринимать не нужно."));
      host.appendChild(box);
      return;
    }

    var s = TN.STAGES[stageIndex];
    var acts = isMinor === false ? s.actsAdult : s.actsMinor;
    var ol = UI.el("ol", "steps");
    acts.forEach(function (a) {
      var li = UI.el("li");
      li.appendChild(UI.el("b", null, a[0]));
      li.appendChild(UI.el("span", null, a[1]));
      ol.appendChild(li);
    });
    host.appendChild(ol);
  };

})(window.TN);
