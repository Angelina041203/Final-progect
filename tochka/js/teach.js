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

  /* ---------- 1a. Значки «не так / так» -------------------------------------
     Собственные, не эмодзи — тот же приём, что и у ICONS выше: две-три
     линии через currentColor, чтобы значок красился классом строки.
     -------------------------------------------------------------------------- */
  var EX_ICON = {
    bad:  '<svg viewBox="0 0 16 16" class="ex-icon" aria-hidden="true">' +
          '<path d="M3,3 L13,13 M13,3 L3,13" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
    good: '<svg viewBox="0 0 16 16" class="ex-icon" aria-hidden="true">' +
          '<path d="M3,8 L7,12 L13,4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'
  };

  function exLine(kind, quote) {
    var row = UI.el("div", "ex-line ex-" + kind);
    var icon = UI.el("span", "ex-icon-wrap");
    icon.innerHTML = EX_ICON[kind];
    row.appendChild(icon);
    row.appendChild(UI.el("span", null, quote));
    return row;
  }

  /* ---------- 2. Принципы --------------------------------------------------- */
  function renderPrinciples() {
    var host = $("#principles");
    TN.TEACH_PRINCIPLES.forEach(function (p, i) {
      var card = UI.el("div", "principle");
      card.appendChild(UI.el("div", "p-num", String(i + 1)));
      var body = UI.el("div");
      body.appendChild(UI.el("h4", null, p.title));

      var text = UI.el("p");
      text.innerHTML = UI.linkTerms(p.text);
      body.appendChild(text);

      // Пример на контрасте: принцип виден не только в теории, но и в
      // конкретной фразе, которую учитель может произнести или не произнести.
      // Без рамок и подписей — просто значок и курсивная цитата, тише некуда.
      var ex = UI.el("div", "principle-example");
      ex.appendChild(exLine("bad", p.bad));
      ex.appendChild(exLine("good", p.good));
      body.appendChild(ex);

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

      var idea = UI.el("div", "tr-idea");
      idea.innerHTML = UI.linkTerms(t.idea);
      card.appendChild(idea);

      if (t.signs && t.signs.length) {
        var signsWrap = UI.el("div", "tr-block track-signs");
        signsWrap.appendChild(UI.el("div", "label", "На что обратить внимание в этом возрасте"));
        var sul = UI.el("ul", "plain");
        t.signs.forEach(function (s) { sul.appendChild(UI.el("li", null, s)); });
        signsWrap.appendChild(sul);
        card.appendChild(signsWrap);
      }

      // Оба блока длинные и нужны не всегда сразу — прячем под один клик,
      // чтобы карточка трека умещалась на экран без прокрутки простыни текста.
      var det = UI.el("details", "readmore");
      det.appendChild(UI.el("summary", null, "Что с этим возрастом происходит и как говорить"));
      [["Что с ними реально происходит", t.reality],
       ["Каким языком говорить", t.tone]].forEach(function (pair) {
        var b = UI.el("div", "tr-block");
        b.appendChild(UI.el("div", "label", pair[0]));
        var p = UI.el("p");
        p.innerHTML = UI.linkTerms(pair[1]);
        b.appendChild(p);
        det.appendChild(b);
      });
      card.appendChild(det);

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
      foot.appendChild(pill("Материалы", t.materials));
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


  /* ---------- 4. Активности ---------------------------------------------------
     Карточка компактна по умолчанию: заголовок и ради чего игра — видно
     сразу. Ход проведения, материалы и на что смотреть — под клик, чтобы
     шесть карточек не превращались в простыню на весь экран.
     Наведение подсвечивает карточку — это тоже интерактивный элемент,
     а не просто текст. -------------------------------------------------------- */
  function renderActivities() {
    var host = $("#activities");
    TN.TEACH_ACTIVITIES.forEach(function (a) {
      var c = UI.el("div", "tcard activity-card");
      c.appendChild(UI.el("div", "mgroup", a.ages + " · " + a.time));
      c.appendChild(UI.el("h4", null, a.title));

      var why = UI.el("div", "counter");
      why.appendChild(UI.el("b", null, "Зачем это работает"));
      why.appendChild(document.createTextNode(a.why));
      c.appendChild(why);

      var det = UI.el("details", "readmore");
      det.appendChild(UI.el("summary", null, "Как провести"));

      var mat = UI.el("div", "activity-materials");
      mat.appendChild(UI.el("b", null, "Материалы. "));
      mat.appendChild(document.createTextNode(a.materials));
      det.appendChild(mat);

      var ol = UI.el("ol", "activity-steps");
      a.steps.forEach(function (s) { ol.appendChild(UI.el("li", null, s)); });
      det.appendChild(ol);

      var how = UI.el("div", "counter");
      how.appendChild(UI.el("b", null, "На что обратить внимание"));
      how.appendChild(document.createTextNode(a.how));
      det.appendChild(how);

      c.appendChild(det);

      if (a.resource) {
        var btn = UI.el("button", "btn ghost activity-dl",
          a.resource === "deck" ? "Скачать колоду приёмов" : "Скачать карточки светофора");
        btn.addEventListener("click", function () {
          if (a.resource === "deck") downloadDeckDocx(); else downloadTrafficDocx();
        });
        c.appendChild(btn);
      }

      host.appendChild(c);
    });
  }

  /* ---------- 5. Протокол ----------------------------------------------------
     Своя, более заметная карточная раскладка (не переиспользуем .steps
     с основного сайта): это самая важная часть методички, ей нужен
     визуальный вес отдельно от обычного чек-листа «что делать сейчас».
     -------------------------------------------------------------------------- */
  function renderProtocol() {
    var host = $("#protocol");
    var ol = UI.el("ol", "protocol-steps");
    TN.TEACH_PROTOCOL.forEach(function (p, i) {
      var li = UI.el("li");
      li.appendChild(UI.el("div", "p-num", String(i + 1)));
      var body = UI.el("div");
      body.appendChild(UI.el("b", null, p[0]));
      var span = UI.el("span");
      span.innerHTML = UI.linkTerms(p[1]);
      body.appendChild(span);
      li.appendChild(body);
      ol.appendChild(li);
    });
    host.appendChild(ol);
  }

  /* ---------- 6. Мемы --------------------------------------------------------
     Пример каждого формата — целиком картинкой (SVG), с крупной подписью
     сверху и снизу, как в настоящем меме, а не абзац текста рядом со
     схемой. Ни одна фигура не заимствована из реальных шаблонов или
     фотографий — только простые собственные значки, тем же приёмом,
     что и пиктограммы треков выше (см. ICONS).
     -------------------------------------------------------------------------- */
  function renderMemes() {
    $("#memeIntro").textContent = TN.TEACH_MEMES.intro;

    var rules = $("#memeRules");
    TN.TEACH_MEMES.rules.forEach(function (r) {
      rules.appendChild(UI.el("li", null, r));
    });

    var host = $("#memeFrames");
    TN.TEACH_MEMES.frames.forEach(function (f) {
      var c = UI.el("div", "meme-frame");
      c.appendChild(UI.el("div", "label", f.title));
      var img = UI.el("div", "meme-img");
      img.innerHTML = memeSvg(f);
      c.appendChild(img);
      host.appendChild(c);
    });
  }

  function escapeXml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function wrapMemeText(str, maxChars) {
    var words = str.split(" "), lines = [], line = "";
    words.forEach(function (w) {
      var test = line ? line + " " + w : w;
      if (test.length > maxChars && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  function memeTspans(x, yStart, lh, str, maxChars) {
    return wrapMemeText(str, maxChars).map(function (ln, i) {
      return '<tspan x="' + x + '" y="' + (yStart + i * lh) + '">' + escapeXml(ln) + "</tspan>";
    }).join("");
  }

  // Правильный многоугольник-«звезда»: считаем точки, а не вписываем
  // координаты руками — меньше риска сломать разметку опечаткой.
  function starPoints(cx, cy, spikes, outerR, innerR) {
    var pts = [], rot = -Math.PI / 2, step = Math.PI / spikes;
    for (var i = 0; i < spikes; i++) {
      pts.push((cx + Math.cos(rot) * outerR).toFixed(1) + "," + (cy + Math.sin(rot) * outerR).toFixed(1));
      rot += step;
      pts.push((cx + Math.cos(rot) * innerR).toFixed(1) + "," + (cy + Math.sin(rot) * innerR).toFixed(1));
      rot += step;
    }
    return pts.join(" ");
  }

  var MEME_ICONS = {
    spark: function (cx, cy) {
      return '<polygon class="meme-fill-amber" points="' + starPoints(cx, cy, 4, 20, 8) + '"/>';
    },
    doc: function (cx, cy) {
      return '<rect class="meme-fill-critical" x="' + (cx - 15) + '" y="' + (cy - 19) + '" width="30" height="38" rx="3"/>' +
        ['-10', '0', '9'].map(function (dy) {
          return '<rect class="meme-fill-ink" x="' + (cx - 9) + '" y="' + (cy + Number(dy)) + '" width="18" height="3" rx="1"/>';
        }).join("");
    },
    chairReject: function (cx, cy) {
      return '<g class="meme-stroke-critical" fill="none" stroke-width="4" stroke-linecap="round">' +
        '<path d="M' + (cx - 13) + ',' + (cy - 18) + ' h26 M' + (cx - 13) + ',' + (cy - 18) + ' v26 M' + (cx + 13) + ',' + (cy - 18) + ' v26 ' +
        'M' + (cx - 13) + ',' + (cy + 8) + ' h26 M' + (cx - 8) + ',' + (cy + 8) + ' v14 M' + (cx + 8) + ',' + (cy + 8) + ' v14"/></g>' +
        '<g class="meme-stroke-critical" stroke-width="4" stroke-linecap="round">' +
        '<line x1="' + (cx - 20) + '" y1="' + (cy - 24) + '" x2="' + (cx + 20) + '" y2="' + (cy + 24) + '"/>' +
        '<line x1="' + (cx + 20) + '" y1="' + (cy - 24) + '" x2="' + (cx - 20) + '" y2="' + (cy + 24) + '"/></g>';
    },
    chairAccept: function (cx, cy) {
      return '<g class="meme-stroke-accent" fill="none" stroke-width="4" stroke-linecap="round">' +
        '<path d="M' + (cx - 13) + ',' + (cy - 18) + ' h26 M' + (cx - 13) + ',' + (cy - 18) + ' v26 M' + (cx + 13) + ',' + (cy - 18) + ' v26 ' +
        'M' + (cx - 13) + ',' + (cy + 8) + ' h26 M' + (cx - 8) + ',' + (cy + 8) + ' v14 M' + (cx + 8) + ',' + (cy + 8) + ' v14"/>' +
        '<path d="M' + (cx - 20) + ',' + cy + ' l8,10 l14,-20"/></g>';
    },
    calmFace: function (cx, cy) {
      return '<circle class="meme-outline" cx="' + cx + '" cy="' + cy + '" r="24" fill="none" stroke-width="2.5"/>' +
        '<circle class="meme-fill-muted" cx="' + (cx - 9) + '" cy="' + (cy - 6) + '" r="2.6"/>' +
        '<circle class="meme-fill-muted" cx="' + (cx + 9) + '" cy="' + (cy - 6) + '" r="2.6"/>' +
        '<line class="meme-stroke-muted" x1="' + (cx - 9) + '" y1="' + (cy + 11) + '" x2="' + (cx + 9) + '" y2="' + (cy + 11) + '" stroke-width="3" stroke-linecap="round"/>';
    },
    panicFace: function (cx, cy) {
      return '<circle class="meme-outline" cx="' + cx + '" cy="' + cy + '" r="24" fill="none" stroke-width="2.5"/>' +
        '<circle class="meme-fill-critical" cx="' + (cx - 9) + '" cy="' + (cy - 6) + '" r="3.4"/>' +
        '<circle class="meme-fill-critical" cx="' + (cx + 9) + '" cy="' + (cy - 6) + '" r="3.4"/>' +
        '<polyline class="meme-stroke-critical" points="' +
          (cx - 11) + ',' + (cy + 8) + ' ' + (cx - 6) + ',' + (cy + 14) + ' ' + cx + ',' + (cy + 8) + ' ' + (cx + 6) + ',' + (cy + 14) + ' ' + (cx + 11) + ',' + (cy + 8) +
        '" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    },
    triDown: function (cx, cy) {
      return '<path class="meme-fill-critical" d="M' + (cx - 18) + ',' + (cy - 12) + ' L' + (cx + 18) + ',' + (cy - 12) + ' L' + cx + ',' + (cy + 20) + ' Z"/>';
    },
    triUp: function (cx, cy) {
      return '<path class="meme-fill-accent" d="M' + (cx - 18) + ',' + (cy + 12) + ' L' + (cx + 18) + ',' + (cy + 12) + ' L' + cx + ',' + (cy - 20) + ' Z"/>';
    },
    bubble: function (cx, cy) {
      return '<path class="meme-outline meme-bg-surface2" d="M' + (cx - 22) + ',' + (cy - 16) + ' h44 a6,6 0 0 1 6,6 v14 a6,6 0 0 1 -6,6 h-24 l-10,10 v-10 h-10 a6,6 0 0 1 -6,-6 v-14 a6,6 0 0 1 6,-6 Z" stroke-width="2.5"/>';
    },
    burst: function (cx, cy) {
      return '<polygon class="meme-fill-critical" points="' + starPoints(cx, cy, 8, 22, 10) + '"/>';
    }
  };

  function memeHalf(y0, y1, half) {
    var cy = (y0 + y1) / 2 - 6;
    var icon = MEME_ICONS[half.icon] ? MEME_ICONS[half.icon](150, cy) : "";
    var kicker = '<text x="150" y="' + (y0 + 16) + '" text-anchor="middle" class="meme-kicker">' + escapeXml(half.kicker) + "</text>";
    var caption = '<text x="150" y="' + (y1 - 30) + '" text-anchor="middle" class="meme-caption">' +
      memeTspans(150, y1 - 30, 20, half.text, 22) + "</text>";
    return kicker + icon + caption;
  }

  function memeSvg(f) {
    var W = 300, H = 300;
    var chrome = '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="10" class="meme-card-bg"/>';
    var body;
    if (f.layout === "escalate") {
      var rows = f.steps.length, rowH = H / rows;
      body = f.steps.map(function (s, i) {
        var cy = rowH * i + rowH / 2;
        var r = 9 + i * 6;
        var tone = ["meme-fill-muted", "meme-fill-ink", "meme-fill-amber", "meme-fill-critical"][Math.min(i, 3)];
        return '<circle cx="52" cy="' + cy + '" r="' + r + '" class="' + tone + '"/>' +
          '<text x="86" y="' + (cy + 6) + '" class="meme-caption meme-caption-left">' +
            memeTspans(86, cy - (s.length > 16 ? 6 : 0), 18, s, 16) +
          "</text>" +
          (i < rows - 1 ? '<line x1="16" y1="' + (rowH * (i + 1)) + '" x2="' + (W - 16) + '" y2="' + (rowH * (i + 1)) + '" class="meme-divider"/>' : "");
      }).join("");
    } else {
      var midY = H / 2;
      body = memeHalf(0, midY, f.top) +
        '<line x1="18" y1="' + midY + '" x2="' + (W - 18) + '" y2="' + midY + '" class="meme-divider"/>' +
        memeHalf(midY, H, f.bottom);
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Пример мема: ' +
      escapeXml(f.title) + '">' + chrome + body + "</svg>";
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
  /* Карточка режется в двух местах: по внешнему контуру (отделяет её
     от соседних) и по внутренней пунктирной линии (отделяет фразу для
     ребёнка от разбора для учителя). Ребёнку — только цитата, крупно
     и по центру; ничего, что выдаёт название приёма или ответ. */
  function renderDeck() {
    var host = $("#deck");
    TN.TECHNIQUES.forEach(function (t, i) {
      var c = UI.el("div", "deck-card");

      var child = UI.el("div", "dc-child");
      child.appendChild(UI.el("div", "dc-say", t.say)); // фраза уже в кавычках в data.js
      c.appendChild(child);

      c.appendChild(UI.el("div", "dc-cut", "✂ отрежьте здесь"));

      var teacher = UI.el("div", "dc-teacher");
      teacher.appendChild(UI.el("div", "dc-num", (i + 1) + " / " + TN.TECHNIQUES.length + " · " + t.title));
      teacher.appendChild(UI.el("div", "dc-how", t.how));
      var ct = UI.el("div", "dc-counter");
      ct.appendChild(UI.el("b", null, "Что противопоставить"));
      ct.appendChild(document.createTextNode(t.counter));
      teacher.appendChild(ct);
      c.appendChild(teacher);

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

  /* ---------- 8a. Колода и светофор в Word -----------------------------------
     Печать (выше) — та же самая раскладка, что уходит прямо на бумагу
     из браузера. Word-версия — не список абзацев, а настоящие карточки:
     TN.makeDocxCards строит таблицу, где каждая карточка — ячейка со своим
     контуром для ножниц, чтобы распечатать, вырезать и раздать без
     дополнительной вёрстки. Второй генератор DOCX не пишем — общая часть
     (сборка пакета, абзац) в export.js одна на все три документа.
     -------------------------------------------------------------------------- */
  function materialsFootnote() {
    var c = TN.TEAM_CONTACTS || {};
    return "Материал подготовлен командой «Точка невозврата»" +
      (c.company ? " — " + c.company : "") + (c.group ? ", " + c.group : "") +
      ". Носит информационный характер и не заменяет консультацию специалиста.";
  }

  function downloadDeckDocx() {
    var cards = TN.TECHNIQUES.map(function (t, i) {
      return {
        // Ребёнку — только фраза вербовщика, крупно и по центру: ни название
        // приёма, ни разбор не должны быть видны на этой половине.
        child: [
          { t: "«" + t.say + "»", i: true, size: 30 }
        ],
        // Учителю — всё остальное, мельче, под линией разреза.
        teacher: [
          { t: (i + 1) + " / " + TN.TECHNIQUES.length + "  ·  " + t.title, b: true, size: 19, color: "0D6B5B", after: 70 },
          { t: t.how, size: 17, color: "3A4A45", after: 90 },
          { t: "**Что противопоставить.** " + t.counter, size: 17 }
        ]
      };
    });
    TN.saveFile("koloda-priyomov.docx",
      TN.makeDocxCards(cards, {
        title: "Колода приёмов вербовки",
        subtitle: "«Точка невозврата» · верх карточки — вырезать и отдать ребёнку, низ — оставить себе",
        footer: materialsFootnote()
      }),
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    UI.toast("Колода сохранена: карточки ребёнку и памятка вам — раздельно");
  }

  function downloadTrafficDocx() {
    var ACCENT = { green: "0D6B5B", yellow: "9C6A14", red: "9E2B22" };
    var LABEL  = { green: "Зелёная", yellow: "Жёлтая", red: "Красная" };
    var cards = TN.TEACH_TRAFFIC.map(function (c) {
      return {
        accent: ACCENT[c.color],
        // Ребёнку — только сообщение, без цвета и без подсказки: цвет и
        // объяснение выдают ответ, поэтому они только в зоне учителя.
        child: [
          { t: "«" + c.text + "»", i: true, size: 28 }
        ],
        teacher: [
          { t: LABEL[c.color] + " карточка", b: true, size: 17, color: ACCENT[c.color], after: 60 },
          { t: c.why, size: 17 }
        ]
      };
    });
    TN.saveFile("svetofor-soobscheniy.docx",
      TN.makeDocxCards(cards, {
        title: "Карточки «Светофор сообщений»",
        subtitle: "«Точка невозврата» · 5–6 класс · верх — для ребёнка, низ — ответ для вас",
        cardHeightMm: 74,
        childShare: 0.55,
        footer: materialsFootnote()
      }),
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    UI.toast("Карточки сохранены: сообщения ребёнку и ответы вам — раздельно");
  }

  $("#dlDeck").addEventListener("click", downloadDeckDocx);
  $("#dlTraffic").addEventListener("click", downloadTrafficDocx);

  /* ---------- 9. План урока в Word -------------------------------------------
     Переиспользуем сборщик DOCX из export.js — но не как плоский список
     абзацев, а с настоящим форматированием: основной текст по ширине
     с красной строкой, **жирный** внутри абзаца рендерится по-настоящему
     (та же разметка, что и на экране — см. UI.linkTerms), важные мысли
     вынесены в прямоугольник с цветной полосой.
     -------------------------------------------------------------------------- */
  var PROSE_INDENT = 709; // ≈ 1,25 см — стандартная красная строка

  function downloadPlan(t) {
    var paras = [
      { t: "Профилактическое занятие «Точка невозврата»", a: "center", b: true, size: 28 },
      { t: t.grade + " · " + t.age + " · " + t.duration, a: "center", color: "5E6C68", after: 260 },

      { callout: [{ t: "**Ключевая мысль занятия.** " + t.idea }], accent: "0D6B5B", fill: "DCEBE6" },
      { spacer: true },

      { t: "Что с этим возрастом реально происходит", b: true, a: "left" },
      { t: t.reality, indent: PROSE_INDENT, after: 180 },

      { t: "Каким языком говорить", b: true, a: "left" },
      { t: t.tone, indent: PROSE_INDENT, after: 180 }
    ];

    if (t.signs && t.signs.length) {
      var signLines = [{ t: "На что обратить внимание в этом возрасте", b: true, a: "left", after: 60 }];
      t.signs.forEach(function (s) { signLines.push({ t: "— " + s, a: "left", after: 40 }); });
      paras.push({ callout: signLines, accent: "9C6A14", fill: "F5E9D3" });
      paras.push({ spacer: true });
    }

    paras.push({ t: "Материалы для занятия", b: true, a: "left" });
    paras.push({ t: t.materials, a: "left", after: 200 });

    paras.push({ t: "Ход занятия", b: true, a: "left" });
    t.plan.forEach(function (row) { paras.push({ t: "**" + row[0] + "**  —  " + row[1], a: "left", after: 60 }); });
    paras.push({ spacer: true });

    paras.push({ t: "Активность: " + t.activity, b: true, a: "left" });
    var act = TN.TEACH_ACTIVITIES.filter(function (a) { return a.title === t.activity; })[0];
    if (act) {
      paras.push({ t: "**Материалы.** " + act.materials, a: "left", after: 100 });
      act.steps.forEach(function (s, i) { paras.push({ t: (i + 1) + ". " + s, a: "left", after: 40 }); });
      paras.push({ t: "**Зачем это работает.** " + act.why, indent: PROSE_INDENT, after: 100 });
      paras.push({ t: "**На что обратить внимание.** " + act.how, indent: PROSE_INDENT, after: 180 });
    }

    paras.push({ t: "Домашнее задание", b: true, a: "left" });
    paras.push({ t: t.homework, a: "left" });
    paras.push({ spacer: true });

    paras.push({ callout: [{ t: "**Чего избегать.** " + t.avoid }], accent: "9E2B22", fill: "F6E1DE" });
    paras.push({ spacer: true });

    paras.push({ t: "Принципы, без которых занятие принесёт вред", b: true, a: "left", after: 120 });
    TN.TEACH_PRINCIPLES.forEach(function (p) {
      paras.push({ t: "**" + p.title + ".** " + p.text, indent: PROSE_INDENT, after: 100 });
    });
    paras.push({ spacer: true });

    paras.push({ t: "Если ребёнок раскрылся на занятии", b: true, a: "left", after: 120 });
    TN.TEACH_PROTOCOL.forEach(function (p) {
      paras.push({ t: "**" + p[0] + ".** " + p[1], indent: PROSE_INDENT, after: 100 });
    });

    TN.saveFile("plan-uroka-" + t.id + ".docx", TN.makeDocx(paras, { footer: materialsFootnote() }),
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    UI.toast("План урока для " + t.grade + " сохранён");
  }

  /* ---------- 10. Карточки «Светофор сообщений» -------------------------------
     Тот же принцип, что у колоды: верх — сообщение без подсказок, под линией
     разреза уходит ребёнку; низ — цвет и объяснение остаются у учителя,
     потому что сами по себе являются ответом. -------------------------------- */
  function renderTraffic() {
    var host = $("#traffic");
    TN.TEACH_TRAFFIC.forEach(function (c) {
      var d = UI.el("div", "traffic-card");

      var child = UI.el("div", "tc-child");
      child.appendChild(UI.el("div", "tc-text", "« " + c.text + " »"));
      d.appendChild(child);

      d.appendChild(UI.el("div", "tc-cut", "✂ отрежьте здесь — ниже ответ"));

      var teacher = UI.el("div", "tc-teacher tc-" + c.color);
      var ans = UI.el("div", "tc-why");
      ans.appendChild(UI.el("b", null,
        c.color === "green" ? "Зелёная. " : c.color === "yellow" ? "Жёлтая. " : "Красная. "));
      ans.appendChild(document.createTextNode(c.why));
      teacher.appendChild(ans);
      d.appendChild(teacher);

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
