/* ==========================================================================
   app.js — связывание всего вместе. Состояние, события, сценарий работы.
   ========================================================================== */

(function (TN) {
  "use strict";

  var UI = TN.ui;
  var $ = UI.$;

  var state = {
    stage: null,     // текущий этап шкалы (0..5) или null, если разбор не запускался
    found: [],       // распознанные маркеры
    techs: [],       // распознанные приёмы
    techQuotes: {},  // цитаты, привязанные к каждому приёму
    statement: null, // абзацы сформированного заявления
    isMinor: true,   // возраст для шага 3 «Что делать сейчас»; по умолчанию — младше 18
    manualStage: false // true — этап уточнён вручную чипом, ручной выбор главнее автоопределения
  };

  /* ---------- 1. Полный перерисов результатов ----------------------------- */
  function renderAll() {
    UI.renderScale(state.stage, function (n) {
      state.stage = n;
      state.manualStage = true;
      renderAll();
      UI.toast("Этап уточнён вручную: " + TN.STAGES[n].name);
    });
    UI.renderVerdict(state.stage);
    UI.renderMarkers(state.found);
    UI.renderTechniques(state.techs, state.techQuotes);
    UI.renderArticles(TN.STAGES[state.stage].arts, "#articles");
    UI.renderActions(state.stage, state.isMinor, !state.manualStage && state.found.length === 0);
    UI.updateStatusbar(state.stage);

    // Блок заявления не нужен на нулевом этапе: сообщать не о чем.
    $("#genBlock").hidden = state.stage === 0;
  }

  function runAnalysis(text) {
    if (!text.trim()) { $("#input").focus(); UI.toast("Сначала вставьте переписку", "warn"); return; }
    var r = TN.analyze(text);
    state.stage = r.stage;
    state.found = r.found;
    state.techs = r.techs;
    state.techQuotes = r.techQuotes;
    state.manualStage = false;

    // новый разбор — согласие на передачу карточки сбрасывается
    $("#optConsent").checked = false;
    $("#queueCard").disabled = true;

    $("#results").hidden = false;
    renderAll();
    $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- 1a. Возраст для шага 3 ---------------------------------------
     Порядок «сначала родитель / сначала адвокат» зависит от возраста —
     переключатель стоит прямо над самим чек-листом. */
  UI.$$("#ageChips .chip").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.isMinor = btn.dataset.age === "minor";
      UI.$$("#ageChips .chip").forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      if (state.stage !== null) UI.renderActions(state.stage, state.isMinor, !state.manualStage && state.found.length === 0);
    });
  });

  /* ---------- 2. Ввод ------------------------------------------------------ */
  $("#analyze").addEventListener("click", function () { runAnalysis($("#input").value); });

  $("#demo").addEventListener("click", function () {
    $("#input").value = TN.DEMO;
    runAnalysis(TN.DEMO);
    UI.toast("Загружен демонстрационный пример");
  });

  $("#clear").addEventListener("click", function () {
    $("#input").value = "";
    $("#results").hidden = true;
    state = { stage: null, found: [], techs: [], statement: null };
    UI.updateStatusbar(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // Ctrl/Cmd + Enter — запуск разбора прямо из поля
  $("#input").addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") runAnalysis($("#input").value);
  });

  /* ---------- 3. Загрузка экспорта Telegram -------------------------------- */
  function handleFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var text = TN.parseTelegramExport(reader.result);
      if (!text) {
        UI.toast("Не удалось прочитать файл. Нужен JSON-экспорт чата из Telegram Desktop", "warn");
        return;
      }
      $("#input").value = text;
      UI.toast("Загружено сообщений: " + text.split("\n").length);
      runAnalysis(text);
    };
    reader.readAsText(file);
  }

  $("#file").addEventListener("change", function (e) { handleFile(e.target.files && e.target.files[0]); });

  var dz = $("#dropzone");
  dz.addEventListener("click", function () { $("#file").click(); });
  dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("over"); });
  dz.addEventListener("dragleave", function () { dz.classList.remove("over"); });
  dz.addEventListener("drop", function (e) {
    e.preventDefault();
    dz.classList.remove("over");
    handleFile(e.dataTransfer.files && e.dataTransfer.files[0]);
  });

  /* ---------- 4. Заявление -------------------------------------------------- */
  function collectFields() {
    return {
      fio:   $("#fio").value.trim(),
      dob:   $("#dob").value.trim(),
      city:  $("#city").value.trim(),
      organ: $("#organ").value.trim()
    };
  }

  $("#gen").addEventListener("click", function () {
    state.statement = TN.buildStatement(collectFields(), state.stage);
    $("#docOut").textContent = TN.statementToText(state.statement);
    $("#docOut").hidden = false;
    $("#copy").hidden = false;
    $("#dlDocx").hidden = false;
    $("#dlPdf").hidden = false;
    UI.toast("Текст сформирован. Обсудите его с адвокатом до подачи");
  });

  $("#dlDocx").addEventListener("click", function () {
    if (!state.statement) return;
    TN.saveFile("zayavlenie.docx", TN.makeDocx(state.statement),
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    UI.toast("Файл zayavlenie.docx сохранён");
  });

  $("#dlPdf").addEventListener("click", function () {
    if (!state.statement) return;
    var btn = this, label = btn.textContent;
    btn.disabled = true; btn.textContent = "Готовлю файл…";
    TN.makePdf(state.statement).then(function (bytes) {
      TN.saveFile("zayavlenie.pdf", bytes, "application/pdf");
      UI.toast("Файл zayavlenie.pdf сохранён");
    }).catch(function () {
      UI.toast("Не удалось собрать PDF. Скачайте версию в Word", "warn");
    }).then(function () {
      btn.disabled = false; btn.textContent = label;
    });
  });

  $("#copy").addEventListener("click", function () {
    var text = $("#docOut").textContent;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () { UI.toast("Текст скопирован"); });
    } else {
      UI.toast("Скопируйте текст вручную", "warn");
    }
  });

  /* ==========================================================================
     5. ОБЕЗЛИЧЕННАЯ КАРТОЧКА СХЕМЫ
     ========================================================================== */
  var R = TN.report;

  var FIELD_LABELS = {
    okrug:    "Федеральный округ",
    age:      "Возрастная группа",
    platform: "Где начался контакт",
    contact:  "Как вышли на вас",
    payment:  "Чем предлагали платить",
    amount:   "Сумма, о которой шла речь",
    target:   "Тип объекта",
    outcome:  "Чем закончилось"
  };

  function renderReportFields() {
    var host = $("#reportFields");
    host.innerHTML = "";
    Object.keys(FIELD_LABELS).forEach(function (key) {
      var wrap = UI.el("div", "field");
      var id = "rf-" + key;
      var lab = UI.el("label", null, FIELD_LABELS[key]);
      lab.setAttribute("for", id);
      var sel = UI.el("select");
      sel.id = id;
      sel.dataset.key = key;
      R.DICT[key].forEach(function (pair) {
        var o = UI.el("option", null, pair[1]);
        o.value = pair[0];
        sel.appendChild(o);
      });
      wrap.appendChild(lab);
      wrap.appendChild(sel);
      host.appendChild(wrap);
    });
  }

  function collectReportFields() {
    var out = {};
    UI.$$("#reportFields select").forEach(function (s) { out[s.dataset.key] = s.value; });
    return out;
  }

  function currentCard() {
    return R.buildCard(
      state.found.map(function (f) { return f.m.id; }),
      state.techs,
      state.stage,
      collectReportFields(),
      true
    );
  }

  function renderOutbox() {
    var host = $("#outbox");
    host.innerHTML = "";
    var items = R.outbox.list();
    if (!items.length) return;

    host.appendChild(UI.el("div", "label", "Отложенный ящик"));
    items.forEach(function (item) {
      var row = UI.el("div", "outbox-item");
      var left = UI.el("div", "oi-main");
      left.appendChild(UI.el("div", null,
        "Карточка от " + item.card.day + " · этап " + item.card.stage +
        " · признаков: " + item.card.markers.length));
      var hoursLeft = Math.max(0, Math.round((item.sendAfter - Date.now()) / 3600000));
      left.appendChild(UI.el("div", "oi-when",
        hoursLeft > 0
          ? "Будет отправлена примерно через " + hoursLeft + " ч. До этого её можно удалить."
          : "Срок наступил — уйдёт при следующем открытии сервиса."));
      row.appendChild(left);

      var del = UI.el("button", "btn ghost", "Удалить");
      del.addEventListener("click", function () {
        R.outbox.remove(item.id);
        renderOutbox();
        UI.toast("Карточка удалена, ничего не отправлено");
      });
      row.appendChild(del);
      host.appendChild(row);
    });
  }

  $("#optConsent").addEventListener("change", function () {
    $("#queueCard").disabled = !this.checked;
  });

  $("#previewCard").addEventListener("click", function () {
    var pre = UI.el("pre", "payload", JSON.stringify(currentCard(), null, 2));
    UI.modal({
      title: "Это всё, что будет отправлено",
      paragraphs: [
        "Ниже — полное содержимое карточки, байт в байт. Свободного текста в ней нет: каждое поле принимает только значения из закрытого списка.",
        "Шум включён: часть признаков в списках markers и techniques могла быть добавлена или убрана случайно. Именно поэтому карточку нельзя предъявить как описание вашего случая."
      ],
      node: pre,
      actions: [{ label: "Закрыть", primary: true }]
    });
  });

  $("#showLayers").addEventListener("click", function () {
    var box = UI.el("div", "layers");
    R.LAYERS.forEach(function (l, i) {
      var row = UI.el("div", "layer");
      row.appendChild(UI.el("div", "n", String(i + 1)));
      var txt = UI.el("div");
      txt.appendChild(UI.el("b", null, l[0]));
      txt.appendChild(document.createTextNode(l[1]));
      row.appendChild(txt);
      box.appendChild(row);
    });
    UI.modal({
      title: "Семь слоёв обезличивания",
      paragraphs: ["Каждый слой решает свою задачу. Вместе они означают, что по переданной карточке нельзя выйти на человека — не потому что оператор откажется, а потому что данных для этого нет."],
      node: box,
      actions: [{ label: "Понятно", primary: true }]
    });
  });

  $("#queueCard").addEventListener("click", function () {
    if (!$("#optConsent").checked) return;
    R.outbox.add(currentCard());
    renderOutbox();
    $("#optConsent").checked = false;
    $("#queueCard").disabled = true;
    UI.toast("Карточка в отложенном ящике. Пока она там, её можно удалить");
  });

  /* ==========================================================================
     6. ОБОДРЯЮЩИЙ СЧЁТЧИК
     Витрина аналитики вынесена в служебный раздел analytics.html и обычному
     пользователю не показывается: человек, пришедший за помощью, не должен
     первым делом видеть дашборд с отчётностью. Но одна строка из тех же
     агрегатов здесь уместна — она переводит рамку с надзора на солидарность:
     «вы не первый, и большинство останавливается вовремя».
     ========================================================================== */
  function renderSolidarity() {
    var host = $("#solidarity");
    if (!host) return;
    var d = TN.AGGREGATE_DEMO;
    if (!d || !d.meta || !d.stages || !d.stages.length) return;

    var early = d.stages[0].value + d.stages[1].value;
    var share = Math.round(early / d.meta.total * 100);
    host.textContent = "Карточку уже прислали " + fmtNum(d.meta.total) +
      " человек. " + share + " % из них остановились до того, как взяли деньги.";
    host.hidden = false;
  }

  function fmtNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }

  /* ---------- 7. Статичные блоки ------------------------------------------- */
  function renderStatic() {
    var all = $("#allTechniques");
    TN.TECHNIQUES.forEach(function (t) { all.appendChild(UI.techCard(t)); });

    var core = [], rest = [];
    Object.keys(TN.ARTICLES).forEach(function (k) {
      (TN.ARTICLES[k].core ? core : rest).push(k);
    });
    UI.renderArticles(core, "#coreLaw");
    UI.renderArticles(rest, "#allArticles");

    renderAuthorities();
  }

  function renderAuthorities() {
    var host = $("#authorities");
    if (!host) return;
    TN.AUTHORITIES.forEach(function (a) {
      var c = UI.el("div", "acard auth-card");
      c.appendChild(UI.el("div", "aname", a.name));
      c.appendChild(UI.el("div", "sanction", a.when));
      c.appendChild(UI.el("div", "sanction", a.address));

      var region = UI.el("div", "note");
      region.appendChild(UI.el("b", null, "Ваш регион. "));
      region.appendChild(document.createTextNode(a.regionNote));
      c.appendChild(region);

      var link = UI.el("a", "btn ghost auth-link", a.urlLabel);
      link.href = a.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      c.appendChild(link);

      host.appendChild(c);
    });
  }

  /* ---------- 8. Экран согласия при первом визите --------------------------- */
  function maybeShowConsent() {
    var seen = null;
    try { seen = localStorage.getItem("tn-consent"); } catch (e) {}
    if (seen) return;

    var legalLink = UI.el("p", "hint");
    var linkTerms = UI.el("a", null, "Пользовательское соглашение");
    linkTerms.href = "legal.html#terms";
    var linkPrivacy = UI.el("a", null, "Политику обработки персональных данных");
    linkPrivacy.href = "legal.html#privacy";
    legalLink.appendChild(document.createTextNode("Нажимая «Согласен, продолжить», вы принимаете "));
    legalLink.appendChild(linkTerms);
    legalLink.appendChild(document.createTextNode(" и "));
    legalLink.appendChild(linkPrivacy);
    legalLink.appendChild(document.createTextNode("."));

    UI.modal({
      title: "Как сервис обращается с вашими данными",
      paragraphs: [
        "**Переписка обрабатывается прямо в этом браузере.** Её текст **не отправляется никуда и не сохраняется** — закройте вкладку, и от неё не останется следа.",
        "В конце разбора вы можете **по желанию** передать обезличенную карточку схемы: какие приёмы применялись, на какой площадке, к какой возрастной группе. Только значения из списков, **без единой строчки вашего текста**. Ничего не уходит без отдельной галочки, и перед отправкой вам покажут содержимое карточки целиком.",
        "Сервис **не даёт юридической консультации и не заменяет адвоката**. Он показывает, какие нормы применимы к описанной ситуации и какие механизмы освобождения от ответственности ещё доступны.",
        "Внизу справа есть **кнопка экстренного выхода**. Она мгновенно стирает введённое и уводит на нейтральную страницу. То же делает **двойное нажатие Esc**."
      ],
      node: legalLink,
      actions: [{
        label: "Согласен, продолжить",
        primary: true,
        onClick: function () { try { localStorage.setItem("tn-consent", "1"); } catch (e) {} }
      }]
    });
  }

  /* ---------- 9. Старт ------------------------------------------------------ */
  UI.initTabs();
  UI.initTheme();
  UI.trackHeaderHeight();
  UI.initModal();
  UI.initTooltips();
  UI.initPanic();
  renderStatic();
  renderReportFields();
  renderOutbox();
  renderSolidarity();
  maybeShowConsent();

  // Отправка отложенных карточек происходит при открытии страницы — то есть
  // в момент, никак не связанный с моментом их создания.
  R.flush().then(function (n) {
    if (n) UI.toast("Отправлено обезличенных карточек: " + n);
  });


})(window.TN);
