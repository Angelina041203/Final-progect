/* ==========================================================================
   teach.js — раздел для преподавателей: рендеринг, игра, раздаточные материалы.
   ========================================================================== */

(function (TN) {
  "use strict";

  var UI = TN.ui;
  var $ = UI.$;

  /* ---------- 1. Пиктограммы треков ---------------------------------------
     Простые геометрические, без лиц и без тревожных образов. Каждая
     отсылает к ключевой активности своего возраста: светофор, детектор,
     шкала с границей.
     -------------------------------------------------------------------------- */
  var ICONS = {
    light:
      '<svg viewBox="0 0 48 48" class="tr-icon" aria-hidden="true">' +
      '<rect x="15" y="4" width="18" height="40" rx="7" class="i-stroke"/>' +
      '<circle cx="24" cy="14" r="4.2" class="i-red"/>' +
      '<circle cx="24" cy="24" r="4.2" class="i-amber"/>' +
      '<circle cx="24" cy="34" r="4.2" class="i-accent"/></svg>',
    detector:
      '<svg viewBox="0 0 48 48" class="tr-icon" aria-hidden="true">' +
      '<path d="M6 10h30a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H18l-8 7v-7H6a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" class="i-stroke"/>' +
      '<circle cx="24" cy="20" r="7" class="i-stroke"/>' +
      '<path d="M29 25l7 7" class="i-accent-stroke"/></svg>',
    scale:
      '<svg viewBox="0 0 48 48" class="tr-icon" aria-hidden="true">' +
      '<path d="M3 30h42" class="i-stroke"/>' +
      '<path d="M9 30v-7M19 30v-7M29 30v-7M39 30v-7" class="i-stroke"/>' +
      '<path d="M34 8v34" class="i-red-stroke" stroke-dasharray="4 4"/>' +
      '<circle cx="19" cy="30" r="5" class="i-accent"/></svg>'
  };

  /* ---------- 2. Принципы --------------------------------------------------- */
  function renderPrinciples() {
    var host = $("#principles");
    TN.TEACH_PRINCIPLES.forEach(function (p, i) {
      var card = UI.el("div", "principle");
      card.appendChild(UI.el("div", "p-num", String(i + 1)));
      var body = UI.el("div");
      body.appendChild(UI.el("h4", null, p[0]));
      body.appendChild(UI.el("p", null, p[1]));
      card.appendChild(body);
      host.appendChild(card);
    });
  }

  /* ---------- 3. Возрастные треки ------------------------------------------- */
  function renderTracks() {
    var host = $("#tracks");
    TN.TEACH_TRACKS.forEach(function (t) {
      var card = UI.el("section", "track card");

      var head = UI.el("div", "tr-head");
      var ic = UI.el("div", "tr-iconwrap");
      ic.innerHTML = ICONS[t.icon];
      head.appendChild(ic);
      var titles = UI.el("div");
      titles.appendChild(UI.el("h3", null, t.grade));
      titles.appendChild(UI.el("div", "tr-meta", t.age + " · " + t.duration));
      head.appendChild(titles);
      card.appendChild(head);

      card.appendChild(UI.el("div", "tr-idea", t.idea));

      [["Что с ними реально происходит", t.reality],
       ["Каким языком говорить", t.tone]].forEach(function (pair) {
        var b = UI.el("div", "tr-block");
        b.appendChild(UI.el("div", "label", pair[0]));
        b.appendChild(UI.el("p", null, pair[1]));
        card.appendChild(b);
      });

      var planWrap = UI.el("div", "tr-block");
      planWrap.appendChild(UI.el("div", "label", "Ход занятия"));
      var ol = UI.el("div", "plan");
      t.plan.forEach(function (row) {
        var r = UI.el("div", "plan-row");
        r.appendChild(UI.el("span", "plan-time", row[0]));
        r.appendChild(UI.el("span", "plan-what", row[1]));
        ol.appendChild(r);
      });
      planWrap.appendChild(ol);
      card.appendChild(planWrap);

      var foot = UI.el("div", "tr-foot");
      foot.appendChild(pill("Активность", t.activity));
      foot.appendChild(pill("Домашнее задание", t.homework));
      foot.appendChild(pill("Чего избегать", t.avoid, true));
      card.appendChild(foot);

      var btn = UI.el("button", "btn", "Скачать план урока в Word");
      btn.addEventListener("click", function () { downloadPlan(t); });
      var ctr = UI.el("div", "controls");
      ctr.appendChild(btn);
      card.appendChild(ctr);

      host.appendChild(card);
    });
  }

  function pill(label, text, warn) {
    var d = UI.el("div", "tr-pill" + (warn ? " warn-pill" : ""));
    d.appendChild(UI.el("div", "label", label));
    d.appendChild(UI.el("div", null, text));
    return d;
  }

  /* ---------- 4. Активности -------------------------------------------------- */
  function renderActivities() {
    var host = $("#activities");
    TN.TEACH_ACTIVITIES.forEach(function (a) {
      var c = UI.el("div", "tcard");
      c.appendChild(UI.el("div", "mgroup", a.ages + " · " + a.time));
      c.appendChild(UI.el("h4", null, a.title));
      c.appendChild(UI.el("div", "how", a.what));
      var why = UI.el("div", "counter");
      why.appendChild(UI.el("b", null, "Зачем это работает"));
      why.appendChild(document.createTextNode(a.why));
      c.appendChild(why);
      var how = UI.el("div", "counter");
      how.appendChild(UI.el("b", null, "На что обратить внимание"));
      how.appendChild(document.createTextNode(a.how));
      c.appendChild(how);
      host.appendChild(c);
    });
  }

  /* ---------- 5. Протокол ---------------------------------------------------- */
  function renderProtocol() {
    var host = $("#protocol");
    var ol = UI.el("ol", "steps");
    TN.TEACH_PROTOCOL.forEach(function (p) {
      var li = UI.el("li");
      li.appendChild(UI.el("b", null, p[0]));
      li.appendChild(UI.el("span", null, p[1]));
      ol.appendChild(li);
    });
    host.appendChild(ol);
  }

  /* ---------- 6. Мемы -------------------------------------------------------- */
  function renderMemes() {
    $("#memeIntro").textContent = TN.TEACH_MEMES.intro;

    var rules = $("#memeRules");
    TN.TEACH_MEMES.rules.forEach(function (r) {
      rules.appendChild(UI.el("li", null, r));
    });

    var host = $("#memeFrames");
    TN.TEACH_MEMES.frames.forEach(function (f) {
      var c = UI.el("div", "meme-frame");
      c.appendChild(UI.el("div", "label", f[0]));
      c.appendChild(UI.el("div", "meme-text", f[1]));
      host.appendChild(c);
    });
  }

  /* ---------- 7. Игра «Детектор схемы» ---------------------------------------
     Рассчитана на проектор: крупная фраза, четыре кнопки, счёт.
     Порядок вопросов перемешивается, чтобы урок можно было провести дважды.
     -------------------------------------------------------------------------- */
  var quiz = { order: [], idx: 0, score: 0, answered: false };

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function techById(id) {
    return TN.TECHNIQUES.filter(function (t) { return t.id === id; })[0];
  }

  function startQuiz() {
    quiz.order = shuffle(TN.TEACH_QUIZ).slice(0, 10);
    quiz.idx = 0;
    quiz.score = 0;
    $("#quizIntro").hidden = true;
    $("#quizPlay").hidden = false;
    $("#quizDone").hidden = true;
    renderQuestion();
  }

  function renderQuestion() {
    var q = quiz.order[quiz.idx];
    quiz.answered = false;

    $("#quizProgress").textContent = "Вопрос " + (quiz.idx + 1) + " из " + quiz.order.length;
    $("#quizScore").textContent = "Счёт: " + quiz.score;
    $("#quizBar").style.width = (quiz.idx / quiz.order.length * 100) + "%";
    $("#quizPhrase").textContent = "« " + q.say + " »";
    $("#quizFeedback").hidden = true;
    $("#quizNext").hidden = true;

    // три случайных неверных плюс верный
    var wrong = shuffle(TN.TECHNIQUES.filter(function (t) { return t.id !== q.tech; })).slice(0, 3);
    var options = shuffle(wrong.concat([techById(q.tech)]));

    var host = $("#quizOptions");
    host.innerHTML = "";
    options.forEach(function (opt) {
      var b = UI.el("button", "quiz-opt", opt.title);
      b.addEventListener("click", function () { answer(opt, q, b); });
      host.appendChild(b);
    });
  }

  function answer(opt, q, btn) {
    if (quiz.answered) return;
    quiz.answered = true;

    var right = opt.id === q.tech;
    if (right) quiz.score++;

    UI.$$("#quizOptions .quiz-opt").forEach(function (b) {
      b.disabled = true;
      if (b.textContent === techById(q.tech).title) b.classList.add("ok");
    });
    if (!right) btn.classList.add("no");

    var correct = techById(q.tech);
    var fb = $("#quizFeedback");
    fb.innerHTML = "";
    fb.appendChild(UI.el("b", null, right ? "Верно — " + correct.title : "Это " + correct.title));
    fb.appendChild(UI.el("p", null, correct.how));
    var c = UI.el("p", "quiz-counter");
    c.appendChild(UI.el("b", null, "Что этому противопоставить. "));
    c.appendChild(document.createTextNode(correct.counter));
    fb.appendChild(c);
    fb.hidden = false;

    $("#quizScore").textContent = "Счёт: " + quiz.score;
    $("#quizNext").hidden = false;
    $("#quizNext").textContent = quiz.idx + 1 < quiz.order.length ? "Дальше" : "Показать результат";
    $("#quizNext").focus();
  }

  $("#quizStart").addEventListener("click", startQuiz);
  $("#quizRestart").addEventListener("click", startQuiz);

  $("#quizNext").addEventListener("click", function () {
    quiz.idx++;
    if (quiz.idx < quiz.order.length) {
      renderQuestion();
    } else {
      $("#quizPlay").hidden = true;
      $("#quizDone").hidden = false;
      $("#quizBar").style.width = "100%";
      var n = quiz.score, total = quiz.order.length;
      $("#quizResult").textContent = n + " из " + total;
      $("#quizComment").textContent =
        n >= total - 1 ? "Класс различает приёмы уверенно. Переходите к разбору шкалы невозврата."
        : n >= total / 2 ? "Основное считывается. Разберите ещё раз те приёмы, на которых ошиблись: обычно это ложная легитимность и обесценивание объекта."
        : "Пока приёмы не различаются. Это нормальный результат первого занятия — повторите игру в конце урока, разница обычно заметная.";
    }
  });

  /* ---------- 8. Печатная колода --------------------------------------------- */
  function renderDeck() {
    var host = $("#deck");
    TN.TECHNIQUES.forEach(function (t, i) {
      var c = UI.el("div", "deck-card");
      c.appendChild(UI.el("div", "dc-num", String(i + 1) + " / " + TN.TECHNIQUES.length));
      c.appendChild(UI.el("div", "dc-say", t.say));   // фраза уже в кавычках в data.js
      c.appendChild(UI.el("div", "dc-title", t.title));
      c.appendChild(UI.el("div", "dc-how", t.how));
      var ct = UI.el("div", "dc-counter");
      ct.appendChild(UI.el("b", null, "Что противопоставить"));
      ct.appendChild(document.createTextNode(t.counter));
      c.appendChild(ct);
      host.appendChild(c);
    });
  }

  $("#printDeck").addEventListener("click", function () {
    document.body.classList.add("print-deck");
    window.print();
  });
  window.addEventListener("afterprint", function () {
    document.body.classList.remove("print-deck");
  });

  /* ---------- 9. План урока в Word -------------------------------------------
     Переиспользуем сборщик DOCX из export.js: та же структура абзацев.
     -------------------------------------------------------------------------- */
  function downloadPlan(t) {
    var paras = [
      { t: "Профилактическое занятие «Точка невозврата»", a: "center", b: true },
      { t: t.grade + " · " + t.age + " · " + t.duration, a: "center" },
      { spacer: true },
      { t: "Ключевая мысль занятия", b: true },
      { t: t.idea },
      { spacer: true },
      { t: "Что с этим возрастом реально происходит", b: true },
      { t: t.reality },
      { spacer: true },
      { t: "Каким языком говорить", b: true },
      { t: t.tone },
      { spacer: true },
      { t: "Ход занятия", b: true }
    ];
    t.plan.forEach(function (row) { paras.push({ t: row[0] + " — " + row[1] }); });

    paras.push({ spacer: true });
    paras.push({ t: "Активность: " + t.activity, b: true });
    var act = TN.TEACH_ACTIVITIES.filter(function (a) { return a.title === t.activity; })[0];
    if (act) {
      paras.push({ t: act.what });
      paras.push({ t: "Зачем это работает. " + act.why });
      paras.push({ t: "На что обратить внимание. " + act.how });
    }

    paras.push({ spacer: true });
    paras.push({ t: "Домашнее задание", b: true });
    paras.push({ t: t.homework });
    paras.push({ spacer: true });
    paras.push({ t: "Чего избегать", b: true });
    paras.push({ t: t.avoid });

    paras.push({ spacer: true });
    paras.push({ t: "Принципы, без которых занятие принесёт вред", b: true });
    TN.TEACH_PRINCIPLES.forEach(function (p) { paras.push({ t: p[0] + ". " + p[1] }); });

    paras.push({ spacer: true });
    paras.push({ t: "Если ребёнок раскрылся на занятии", b: true });
    TN.TEACH_PROTOCOL.forEach(function (p) { paras.push({ t: p[0] + ". " + p[1] }); });

    paras.push({ spacer: true });
    paras.push({ t: "Материал носит информационный характер и не является юридической консультацией. Прототип Летней школы права БФУ им. И. Канта." });

    TN.saveFile("plan-uroka-" + t.id + ".docx", TN.makeDocx(paras),
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    UI.toast("План урока для " + t.grade + " сохранён");
  }

  /* ---------- 10. Карточки «Светофор сообщений» ------------------------------- */
  function renderTraffic() {
    var host = $("#traffic");
    TN.TEACH_TRAFFIC.forEach(function (c) {
      var d = UI.el("div", "traffic-card tc-" + c.color);
      d.appendChild(UI.el("div", "tc-text", "« " + c.text + " »"));
      var ans = UI.el("div", "tc-why");
      ans.appendChild(UI.el("b", null,
        c.color === "green" ? "Зелёная. " : c.color === "yellow" ? "Жёлтая. " : "Красная. "));
      ans.appendChild(document.createTextNode(c.why));
      d.appendChild(ans);
      host.appendChild(d);
    });
  }

  /* ---------- 11. Старт ------------------------------------------------------- */
  renderPrinciples();
  renderTracks();
  renderActivities();
  renderProtocol();
  renderMemes();
  renderTraffic();
  renderDeck();

})(window.TN);
