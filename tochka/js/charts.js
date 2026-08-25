/* ==========================================================================
   charts.js — минимальные SVG-диаграммы без библиотек.

   Правило палитры: все диаграммы ОДНОЦВЕТНЫЕ. Величину несёт длина столбика
   или высота линии, а не оттенок. Категориальная палитра не нужна,
   значит нечему конфликтовать и нечего проверять на цветовую слепоту
   сверх одного цвета — он проверен валидатором в обоих темах.
   ========================================================================== */

(function (TN) {
  "use strict";

  var C = TN.charts = {};
  var NS = "http://www.w3.org/2000/svg";

  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    return e;
  }

  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  /* Одна плавающая подсказка на все диаграммы. */
  var tip;
  function showTip(host, x, y, html) {
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "chart-tip";
      document.body.appendChild(tip);
    }
    tip.innerHTML = html;
    tip.dataset.open = "true";
    var r = host.getBoundingClientRect();
    var w = tip.offsetWidth;
    var left = r.left + window.scrollX + x - w / 2;
    left = Math.max(window.scrollX + 8,
           Math.min(left, window.scrollX + document.documentElement.clientWidth - w - 8));
    tip.style.left = left + "px";
    tip.style.top = (r.top + window.scrollY + y - tip.offsetHeight - 12) + "px";
  }
  function hideTip() { if (tip) tip.dataset.open = "false"; }
  C.hideTip = hideTip;

  /* ---------- Горизонтальные столбики -----------------------------------------
     data: [{label, value}], уже отсортированные по убыванию.
     Прямые подписи значений справа от столбика — поэтому легенда не нужна,
     а низкая контрастность заливки компенсирована текстом.
     -------------------------------------------------------------------------- */
  C.bars = function (host, data, opts) {
    opts = opts || {};
    host.innerHTML = "";
    if (!data.length) { host.appendChild(document.createTextNode("Нет данных")); return; }

    var rowH = 30, gap = 8, labelW = opts.labelWidth || 190, valueW = 62;
    var width = host.clientWidth || 640;
    var plotW = Math.max(60, width - labelW - valueW);
    var height = data.length * (rowH + gap) - gap;
    var max = Math.max.apply(null, data.map(function (d) { return d.value; })) || 1;

    var svg = svgEl("svg", {
      viewBox: "0 0 " + width + " " + height,
      width: "100%", height: height, role: "img",
      "aria-label": opts.title || "Диаграмма"
    });

    data.forEach(function (d, i) {
      var y = i * (rowH + gap);
      var w = Math.max(3, Math.round(d.value / max * plotW));

      var label = svgEl("text", {
        x: labelW - 12, y: y + rowH / 2 + 5, "text-anchor": "end", class: "c-label"
      });
      label.textContent = d.label;
      svg.appendChild(label);

      // дорожка — рецессивная, только чтобы читалась пропорция
      svg.appendChild(svgEl("rect", {
        x: labelW, y: y + 5, width: plotW, height: rowH - 10, rx: 3, class: "c-track"
      }));

      var bar = svgEl("rect", {
        x: labelW, y: y + 5, width: w, height: rowH - 10, rx: 4, class: "c-bar"
      });
      svg.appendChild(bar);

      var val = svgEl("text", {
        x: labelW + w + 10, y: y + rowH / 2 + 5, class: "c-value"
      });
      val.textContent = fmt(d.value) + (opts.unit || "");
      svg.appendChild(val);

      // зона наведения шире самого столбика
      var hit = svgEl("rect", { x: 0, y: y, width: width, height: rowH, fill: "transparent" });
      hit.addEventListener("mousemove", function (e) {
        var r = host.getBoundingClientRect();
        showTip(host, e.clientX - r.left, y + 6,
          "<b>" + d.label + "</b><br>" + fmt(d.value) + (opts.unitLong || " карточек") +
          (opts.share ? "<br>" + Math.round(d.value / opts.share * 100) + " % от всех" : ""));
      });
      hit.addEventListener("mouseleave", hideTip);
      svg.appendChild(hit);
    });

    host.appendChild(svg);
  };

  /* ---------- Линия с заливкой ------------------------------------------------
     points: [{x: подпись, y: число}]. Одна серия — легенда не нужна,
     название серии несёт заголовок карточки.
     -------------------------------------------------------------------------- */
  C.line = function (host, points, opts) {
    opts = opts || {};
    host.innerHTML = "";
    if (points.length < 2) { host.appendChild(document.createTextNode("Недостаточно данных")); return; }

    var width = host.clientWidth || 640, height = opts.height || 210;
    var padL = 44, padR = 14, padT = 14, padB = 26;
    var plotW = width - padL - padR, plotH = height - padT - padB;
    var max = Math.max.apply(null, points.map(function (p) { return p.y; }));
    var niceMax = Math.ceil(max / 10) * 10 || 10;

    var svg = svgEl("svg", {
      viewBox: "0 0 " + width + " " + height, width: "100%", height: height,
      role: "img", "aria-label": opts.title || "Динамика"
    });

    function X(i) { return padL + i / (points.length - 1) * plotW; }
    function Y(v) { return padT + plotH - v / niceMax * plotH; }

    // сетка: три волосяные линии, ничего больше
    [0, 0.5, 1].forEach(function (t) {
      var v = niceMax * t;
      svg.appendChild(svgEl("line", {
        x1: padL, x2: width - padR, y1: Y(v), y2: Y(v), class: "c-grid"
      }));
      var t2 = svgEl("text", { x: padL - 10, y: Y(v) + 4, "text-anchor": "end", class: "c-axis" });
      t2.textContent = v;
      svg.appendChild(t2);
    });

    var dLine = points.map(function (p, i) { return (i ? "L" : "M") + X(i) + " " + Y(p.y); }).join(" ");
    var dArea = dLine + " L" + X(points.length - 1) + " " + Y(0) + " L" + X(0) + " " + Y(0) + " Z";

    svg.appendChild(svgEl("path", { d: dArea, class: "c-area" }));
    svg.appendChild(svgEl("path", { d: dLine, class: "c-line" }));

    // подписи только по краям и в середине — иначе ось превращается в кашу
    [0, Math.floor(points.length / 2), points.length - 1].forEach(function (i) {
      var t = svgEl("text", {
        x: X(i), y: height - 6, class: "c-axis",
        "text-anchor": i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"
      });
      t.textContent = points[i].x;
      svg.appendChild(t);
    });

    // крестовина и подсказка
    var cross = svgEl("line", { class: "c-cross", y1: padT, y2: padT + plotH, x1: 0, x2: 0, opacity: 0 });
    var dot = svgEl("circle", { class: "c-dot", r: 5, cx: 0, cy: 0, opacity: 0 });
    svg.appendChild(cross); svg.appendChild(dot);

    var overlay = svgEl("rect", { x: padL, y: padT, width: plotW, height: plotH, fill: "transparent" });
    overlay.addEventListener("mousemove", function (e) {
      var r = svg.getBoundingClientRect();
      var rel = (e.clientX - r.left) / r.width * width;
      var i = Math.round((rel - padL) / plotW * (points.length - 1));
      i = Math.max(0, Math.min(points.length - 1, i));
      cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.setAttribute("opacity", 1);
      dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(points[i].y)); dot.setAttribute("opacity", 1);
      var hr = host.getBoundingClientRect();
      showTip(host, X(i) / width * hr.width, Y(points[i].y),
        "<b>" + points[i].x + "</b><br>" + fmt(points[i].y) + (opts.unitLong || " карточек"));
    });
    overlay.addEventListener("mouseleave", function () {
      cross.setAttribute("opacity", 0); dot.setAttribute("opacity", 0); hideTip();
    });
    svg.appendChild(overlay);

    host.appendChild(svg);
  };

  /* ---------- Плитка с числом --------------------------------------------- */
  C.tile = function (value, caption, hint) {
    var d = document.createElement("div");
    d.className = "tile";
    var v = document.createElement("div"); v.className = "tile-value"; v.textContent = value;
    var c = document.createElement("div"); c.className = "tile-caption"; c.textContent = caption;
    d.appendChild(v); d.appendChild(c);
    if (hint) { var h = document.createElement("div"); h.className = "tile-hint"; h.textContent = hint; d.appendChild(h); }
    return d;
  };

  /* Таблица-дублёр: доступность требует, чтобы данные читались не только глазами. */
  C.table = function (data, headers, unit) {
    var t = document.createElement("table");
    t.className = "c-table";
    var thead = document.createElement("thead");
    var tr = document.createElement("tr");
    headers.forEach(function (h) { var th = document.createElement("th"); th.textContent = h; tr.appendChild(th); });
    thead.appendChild(tr); t.appendChild(thead);
    var tb = document.createElement("tbody");
    data.forEach(function (d) {
      var r = document.createElement("tr");
      var a = document.createElement("td"); a.textContent = d.label;
      var b = document.createElement("td"); b.textContent = fmt(d.value) + (unit || ""); b.className = "num";
      r.appendChild(a); r.appendChild(b); tb.appendChild(r);
    });
    t.appendChild(tb);
    return t;
  };

  window.addEventListener("scroll", hideTip, { passive: true });

})(window.TN);
