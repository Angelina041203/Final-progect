/* ==========================================================================
   analytics-page.js — служебная витрина (analytics.html).

   Почему витрина вынесена из основного сайта:
   человек, который пришёл за помощью, не должен первым делом видеть дашборд
   «что мы передаём правоохранительным органам». Это отпугивает ровно ту
   аудиторию, ради которой сервис существует, и заявления перестают поступать.

   При этом ФАКТ сбора данных на основном сайте не скрывается никогда:
   экран согласия, восьмой шаг разбора и предпросмотр карточки остаются
   на месте. Прячется витрина, а не сбор — иначе согласие перестанет быть
   информированным, а вместе с ним рассыплется вся правовая конструкция.
   ========================================================================== */

(function (TN) {
  "use strict";

  var UI = TN.ui;
  var $ = UI.$;

  /* ---------- 1. Разграничение доступа ------------------------------------
     Это НЕ защита тайны: проверка выполняется в браузере и обходится
     за десять секунд. За ней нет ничего секретного — только агрегаты,
     по которым человека определить нельзя. Задача — чтобы витрина
     не попадалась на глаза тому, кто пришёл за помощью.
     В рабочем развёртывании раздел закрывается на стороне сервера.
     -------------------------------------------------------------------------- */
  var PASS = "profilaktika";
  var SESSION_KEY = "tn-analytics-open";

  function unlock() {
    $("#gate").hidden = true;
    $("#stats").hidden = false;
    try { sessionStorage.setItem(SESSION_KEY, "1"); } catch (e) {}
    loadStats();
  }

  $("#enter").addEventListener("click", function () {
    if ($("#pass").value.trim().toLowerCase() === PASS) {
      unlock();
    } else {
      UI.toast("Кодовое слово не подошло", "warn");
      $("#pass").focus();
      $("#pass").select();
    }
  });

  $("#pass").addEventListener("keydown", function (e) {
    if (e.key === "Enter") $("#enter").click();
  });

  /* ---------- 2. Отрисовка витрины ---------------------------------------- */
  var agg = null;

  function fmtNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }

  function renderStats(data) {
    agg = data;
    var m = data.meta;

    $("#statsMeta").innerHTML = "";
    $("#statsMeta").appendChild(UI.el("span", "idx", m.demo ? "ДЕМО" : "★"));
    var meta = UI.el("div");
    meta.innerHTML = "<strong>" + (m.demo ? "Демонстрационные данные. " : "") + "Период: " + m.period +
      ".</strong> Обновлено " + m.updated + ". Порог k-анонимности: " + m.k +
      " — срезов скрыто как слишком малочисленные: " + m.suppressed +
      ". Доля карточек с шумом: " + m.noiseShare + " %, поправка применена. " + m.note;
    $("#statsMeta").appendChild(meta);

    var tiles = $("#statTiles");
    tiles.innerHTML = "";
    var minors = data.ages.filter(function (a) { return a.label.indexOf("14–17") === 0; })[0];
    var early = data.stages[0].value + data.stages[1].value;
    tiles.appendChild(TN.charts.tile(fmtNum(m.total), "карточек за период", "по одной на обращение"));
    if (minors) {
      tiles.appendChild(TN.charts.tile(Math.round(minors.value / m.total * 100) + " %",
        "несовершеннолетние", "возрастная группа 14–17 лет"));
    }
    tiles.appendChild(TN.charts.tile(Math.round(early / m.total * 100) + " %",
      "остановились до задатка", "этапы 0 и 1 — цель профилактики"));
    tiles.appendChild(TN.charts.tile(data.techniques[0].label, "самый частый приём",
      fmtNum(data.techniques[0].value) + " карточек"));

    TN.charts.line($("#chartWeekly"), data.weekly, { title: "Карточки по неделям" });
    TN.charts.bars($("#chartTech"), data.techniques, { share: m.total, title: "Приёмы" });
    TN.charts.bars($("#chartPlatform"), data.platforms, { share: m.total, labelWidth: 160, title: "Площадки" });
    TN.charts.bars($("#chartAge"), data.ages, { share: m.total, labelWidth: 160, title: "Возраст" });
    TN.charts.bars($("#chartStage"), data.stages, { share: m.total, labelWidth: 160, title: "Этапы" });
    TN.charts.bars($("#chartPayment"), data.payment, { share: m.total, labelWidth: 190, title: "Оплата" });
    TN.charts.bars($("#chartTarget"), data.targets, { share: m.total, labelWidth: 190, title: "Объекты" });
    TN.charts.bars($("#chartOkrug"), data.okrug, { share: m.total, labelWidth: 190, title: "География" });

    $("#tableTech").innerHTML = "";
    $("#tableTech").appendChild(TN.charts.table(data.techniques, ["Приём", "Карточек"]));
    $("#tablePlatform").innerHTML = "";
    $("#tablePlatform").appendChild(TN.charts.table(data.platforms, ["Площадка", "Карточек"]));

    // Настоящий выбор таймфрейма считает сервер по дате карточки (см.
    // server.js: ?from=&to=). У демо-данных даты по карточке нет, только
    // готовая недельная динамика за фиксированный период — честнее
    // отключить выбор, чем молча показывать один и тот же срез.
    $("#periodSelect").disabled = m.demo;
    $("#periodHint").hidden = !m.demo;
  }

  /* ---------- 2a. Таймфрейм --------------------------------------------------
     from/to — YYYY-MM-DD, включительно. Без аргументов — за всё время.
     -------------------------------------------------------------------------- */
  function isoDaysAgo(n) {
    var d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  }

  function loadStats(from, to) {
    if (!TN.report.CONFIG.endpoint) { renderStats(TN.AGGREGATE_DEMO); return; }
    var url = TN.report.CONFIG.endpoint.replace(/\/report$/, "/aggregate");
    var qs = [];
    if (from) qs.push("from=" + encodeURIComponent(from));
    if (to) qs.push("to=" + encodeURIComponent(to));
    if (qs.length) url += "?" + qs.join("&");
    fetch(url, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(renderStats)
      .catch(function () { renderStats(TN.AGGREGATE_DEMO); });
  }

  $("#periodSelect").addEventListener("change", function () {
    var days = this.value;
    if (!days) { loadStats(); return; }
    loadStats(isoDaysAgo(Number(days)), isoDaysAgo(0));
  });

  /* ---------- 3. Выгрузки --------------------------------------------------- */
  $("#exportJson").addEventListener("click", function () {
    if (!agg) return;
    TN.saveFile("analitika-shem.json", JSON.stringify(agg, null, 2), "application/json");
    UI.toast("Витрина выгружена в JSON");
  });

  $("#exportCsv").addEventListener("click", function () {
    if (!agg) return;
    var rows = [["раздел", "значение", "карточек"]];
    [["Приёмы", "techniques"], ["Площадки", "platforms"], ["Возраст", "ages"],
     ["Этапы", "stages"], ["Оплата", "payment"], ["Объекты", "targets"], ["Округа", "okrug"]]
      .forEach(function (pair) {
        agg[pair[1]].forEach(function (d) { rows.push([pair[0], d.label, d.value]); });
      });
    // BOM и точка с запятой — иначе Excel открывает кириллицу кракозябрами
    var csv = "﻿" + rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(";");
    }).join("\r\n");
    TN.saveFile("analitika-shem.csv", csv, "text/csv;charset=utf-8");
    UI.toast("Витрина выгружена в CSV");
  });

  $("#exportXlsx").addEventListener("click", function () {
    if (!agg) return;
    var m = agg.meta;

    var summary = [
      ["Показатель", "Значение"],
      ["Период", m.period],
      ["Обновлено", m.updated],
      ["Всего карточек", m.total],
      ["Порог k-анонимности", m.k],
      ["Скрыто срезов как малочисленные", m.suppressed],
      ["Доля карточек с шумом, %", m.noiseShare],
      ["Примечание", m.note]
    ];

    var stats = [["Раздел", "Значение", "Карточек"]];
    [["Приёмы", "techniques"], ["Площадки", "platforms"], ["Возраст", "ages"],
     ["Этапы", "stages"], ["Оплата", "payment"], ["Объекты", "targets"], ["Округа", "okrug"]]
      .forEach(function (pair) {
        agg[pair[1]].forEach(function (d) { stats.push([pair[0], d.label, d.value]); });
      });

    var weekly = [["Неделя", "Карточек"]];
    agg.weekly.forEach(function (w) { weekly.push([w.x || "", w.y]); });

    var bytes = TN.makeXlsx([
      { name: "Сводка", rows: summary },
      { name: "Показатели", rows: stats },
      { name: "Динамика", rows: weekly }
    ]);
    TN.saveFile("analitika-shem.xlsx", bytes,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    UI.toast("Витрина выгружена в Excel");
  });

  /* ---------- 4. Старт ------------------------------------------------------ */
  UI.initTheme();
  UI.initModal();

  var open = null;
  try { open = sessionStorage.getItem(SESSION_KEY); } catch (e) {}
  if (open) unlock(); else $("#pass").focus();

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (agg) renderStats(agg); }, 200);
  });

})(window.TN);
