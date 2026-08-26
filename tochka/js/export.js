/* ==========================================================================
   export.js — сборка заявления в DOCX и PDF прямо в браузере.
   Ни одной внешней библиотеки: docx собирается как ZIP вручную,
   PDF — из отрисованных на canvas страниц (JPEG внутри PDF).

   Почему PDF через canvas: встроить кириллический шрифт в PDF —
   отдельная большая задача (нужны таблицы TrueType и CID-кодировка).
   Отрисовка страницы даёт корректную кириллицу без единого килобайта
   шрифтовых данных. Цена — текст в PDF нельзя выделить мышью;
   для правки есть версия в Word.
   ========================================================================== */

(function (TN) {
  "use strict";

  var TE = new TextEncoder();

  /* ---------- 1. Текст заявления как структура абзацев -------------------- */
  /**
   * @param {object} v — {fio, dob, city, organ}
   * @param {number} stageIndex
   * @returns {Array} абзацы: {t, a?: "right"|"center", b?: true, spacer?: true}
   */
  TN.buildStatement = function (v, stageIndex) {
    var s = TN.STAGES[stageIndex];
    var fio   = v.fio   || "________________________";
    var dob   = v.dob   || "__.__.____";
    var city  = v.city  || "____________";
    var organ = v.organ || "____________________________";

    var basis = stageIndex >= 5
      ? "п. «и» ч. 1 ст. 61 УК РФ (явка с повинной, активное способствование раскрытию преступления)"
      : "ст. 31 УК РФ (добровольный отказ от преступления), а также примечания к ст. 205.1 и ст. 281.1 УК РФ";

    return [
      { t: "В " + organ, a: "right" },
      { t: "от " + fio + ",", a: "right" },
      { t: dob + " года рождения,", a: "right" },
      { t: "проживающего(-ей) в г. " + city, a: "right" },
      { spacer: true },
      { t: "ЗАЯВЛЕНИЕ", a: "center", b: true },
      { t: "о добровольном сообщении", a: "center" },
      { spacer: true },
      { t: "Настоящим добровольно сообщаю о следующем." },
      { t: "В ______________ (указать период) через мессенджер со мной вступило в переписку неустановленное лицо, использующее аккаунт ______________. Указанное лицо предложило мне ______________ (изложить существо предложения своими словами, без домыслов и предположений)." },
      { t: "На момент подачи настоящего заявления мною совершены следующие действия: ______________ (перечислить только фактически совершённое; этап вовлечения по самооценке — «" + s.name + "»)." },
      { t: "Каких-либо действий, направленных на доведение задуманного до конца, я не совершал(-а) и совершать не намерен(-а). От дальнейшего участия отказываюсь добровольно и окончательно." },
      { t: "Готов(-а) представить переписку в полном объёме, а также иные сведения, способствующие предотвращению и пресечению преступления." },
      { t: "Правовое основание обращения: " + basis + "." },
      { spacer: true },
      { t: "Приложение:", b: true },
      { t: "1. Экспорт переписки на ___ л." },
      { t: "2. Сведения о поступивших денежных средствах на ___ л." },
      { spacer: true },
      { t: "«___» __________ 20___ г.                    ______________ / " + fio + " /" },
      { spacer: true },
      { t: "ПАМЯТКА", b: true },
      { t: "Это заготовка, а не готовый к подаче документ. Перед подачей обязательно обсудите текст с адвокатом: при подаче в правоохранительные органы такое заявление может быть расценено как признание, и от его формулировок зависит квалификация." },
      { t: "Несовершеннолетний участвует в процессуальных действиях только с законным представителем и защитником. Ст. 51 Конституции РФ позволяет не свидетельствовать против себя и близких родственников." }
    ];
  };

  TN.statementToText = function (paras) {
    return paras.map(function (p) { return p.spacer ? "" : p.t; }).join("\n");
  };

  /* ---------- 2. Минимальный ZIP (метод store, без сжатия) ---------------- */
  var CRC_T = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(buf) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function makeZip(files) {
    var local = [], central = [], offset = 0;

    files.forEach(function (f) {
      var nameBytes = TE.encode(f.name);
      var crc = crc32(f.data);
      var size = f.data.length;

      // локальный заголовок файла
      var lh = new Uint8Array(30 + nameBytes.length);
      var dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true);   // сигнатура
      dv.setUint16(4, 20, true);           // версия
      dv.setUint16(6, 0x0800, true);       // флаг: имена в UTF-8
      dv.setUint32(14, crc, true);
      dv.setUint32(18, size, true);
      dv.setUint32(22, size, true);
      dv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);
      local.push(lh, f.data);

      // запись в центральном каталоге
      var ch = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);

      offset += lh.length + size;
    });

    var cdSize = central.reduce(function (a, c) { return a + c.length; }, 0);
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    return concat(local.concat(central).concat([eocd]));
  }

  function concat(chunks) {
    var total = chunks.reduce(function (a, c) { return a + c.length; }, 0);
    var out = new Uint8Array(total), pos = 0;
    chunks.forEach(function (c) { out.set(c, pos); pos += c.length; });
    return out;
  }

  function xmlEsc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* ---------- 3. DOCX ------------------------------------------------------
     Общая часть (пакет, абзац) переиспользуется заявлением, планом урока
     и печатными карточками — второй генератор не пишем нигде.
     -------------------------------------------------------------------------- */
  function docxRunProps(p) {
    return '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>' +
      '<w:sz w:val="' + (p.size || 24) + '"/><w:szCs w:val="' + (p.size || 24) + '"/>' +
      (p.b ? "<w:b/>" : "") + (p.i ? "<w:i/>" : "") +
      (p.color ? '<w:color w:val="' + p.color + '"/>' : "");
  }

  // Тот же **жирный**, что и на экране (UI.linkTerms) — только вместо
  // <strong> получаются отдельные <w:r> с <w:b/>. Строка без ** превращается
  // в один run, так что для старых вызовов (заявление, карточки) ничего
  // не меняется.
  function splitBold(text) {
    var out = [], re = /\*\*([^*]+)\*\*/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ t: text.slice(last, m.index), b: false });
      out.push({ t: m[1], b: true });
      last = re.lastIndex;
    }
    if (last < text.length || !out.length) out.push({ t: text.slice(last), b: false });
    return out;
  }

  function docxPara(p) {
    if (p.spacer) return "<w:p/>";
    var jc = p.a === "right" ? "right" : p.a === "center" ? "center" : p.a === "left" ? "left" : "both";
    var runs = splitBold(String(p.t)).map(function (seg) {
      var rpr = docxRunProps({ size: p.size, b: p.b || seg.b, i: p.i, color: p.color });
      return "<w:r><w:rPr>" + rpr + '</w:rPr><w:t xml:space="preserve">' + xmlEsc(seg.t) + "</w:t></w:r>";
    }).join("");
    return '<w:p><w:pPr><w:jc w:val="' + jc + '"/>' +
           '<w:spacing w:after="' + (p.after != null ? p.after : 140) + '" w:line="300" w:lineRule="auto"/>' +
           (p.indent ? '<w:ind w:firstLine="' + p.indent + '"/>' : "") +
           "</w:pPr>" + runs + "</w:p>";
  }

  /**
   * «Прямоугольник» для важной мысли — таблица 1×1 с цветной левой полосой
   * и заливкой, тот же приём, что и контур карточек ниже. accent — HEX без
   * «#»; fill — заливка ячейки, тоже без «#».
   */
  function docxCallout(paras, widthTwips, accent, fill) {
    var content = paras.map(docxPara).join("");
    return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblLayout w:type="fixed"/><w:tblBorders>' +
      '<w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/>' +
      '<w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders></w:tblPr>' +
      '<w:tblGrid><w:gridCol w:w="' + widthTwips + '"/></w:tblGrid>' +
      "<w:tr><w:tc><w:tcPr>" +
      '<w:tcW w:w="' + widthTwips + '" w:type="dxa"/>' +
      "<w:tcBorders>" +
      borderSide("top", "single", "6", accent) + borderSide("bottom", "single", "6", accent) +
      borderSide("right", "single", "6", accent) + borderSide("left", "single", "24", accent) +
      "</w:tcBorders>" +
      '<w:shd w:val="clear" w:color="auto" w:fill="' + fill + '"/>' +
      '<w:tcMar><w:top w:w="160" w:type="dxa"/><w:left w:w="240" w:type="dxa"/>' +
      '<w:bottom w:w="160" w:type="dxa"/><w:right w:w="220" w:type="dxa"/></w:tcMar>' +
      "</w:tcPr>" + content + "</w:tc></w:tr></w:tbl>";
  }

  /**
   * Собирает .docx из готового XML тела документа.
   * opts.footer  — текст колонтитула (мелкая техническая сноска снизу
   *                каждой страницы); без него колонтитула нет вообще —
   *                заявление о добровольном сообщении им не обрастает.
   * opts.pgMar   — свои поля страницы (XML <w:pgMar .../>), иначе поля
   *                как у заявления (левое 3 см под подшивку).
   */
  function buildDocxPackage(bodyXml, opts) {
    opts = opts || {};
    var hasFooter = !!opts.footer;
    var pgMar = opts.pgMar ||
      '<w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/>';

    var document_xml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"' +
      (hasFooter ? ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' : "") +
      "><w:body>" + bodyXml +
      "<w:sectPr>" + (hasFooter ? '<w:footerReference w:type="default" r:id="rIdFooter"/>' : "") +
      '<w:pgSz w:w="11906" w:h="16838"/>' + pgMar +
      "</w:sectPr></w:body></w:document>";

    var content_types =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      (hasFooter ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : "") +
      "</Types>";

    var rels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      "</Relationships>";

    var files = [
      { name: "[Content_Types].xml", data: TE.encode(content_types) },
      { name: "_rels/.rels",         data: TE.encode(rels) },
      { name: "word/document.xml",   data: TE.encode(document_xml) }
    ];

    if (hasFooter) {
      var footer_xml =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
        docxPara({ t: opts.footer, a: "center", size: 15, color: "8A8A8A", after: 0 }) +
        "</w:ftr>";
      var docRels =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
        "</Relationships>";
      files.push({ name: "word/footer1.xml", data: TE.encode(footer_xml) });
      files.push({ name: "word/_rels/document.xml.rels", data: TE.encode(docRels) });
    }

    return makeZip(files);
  }

  var DOCX_CONTENT_W = 9355; // 11906 − 1701 − 850: ширина текста при полях заявления/плана по умолчанию

  TN.makeDocx = function (paras, opts) {
    var body = paras.map(function (p) {
      // {callout: [...]} — важная мысль в прямоугольнике (полоса слева + заливка)
      // вместо обычного абзаца. Остальные поля абзаца ведут себя как раньше.
      return p.callout ? docxCallout(p.callout, DOCX_CONTENT_W, p.accent || "0D6B5B", p.fill || "F5F7F6") : docxPara(p);
    }).join("");
    return buildDocxPackage(body, opts);
  };

  /* ---------- 3a. DOCX: печатные карточки -----------------------------------
     Настоящая раскладка для печати и вырезания, а не список абзацев:
     таблица на всю ширину страницы, одна карточка — одна ячейка-строка
     с лёгким пунктирным контуром (это линия для ножниц, поэтому она
     нарочно светлая — не рамка-акцент). Между карточками — пустая строка
     без контура, для отступа. Высота карточки и поля — 126 мм / 12 мм,
     те же числа, что и у экранной версии на печать (main.css, #deck).
     -------------------------------------------------------------------------- */
  var TWIPS_PER_MM = 56.6929;
  function mmToTwips(n) { return Math.round(n * TWIPS_PER_MM); }

  function borderSide(tag, val, sz, color) {
    return "<w:" + tag + ' w:val="' + val + '" w:sz="' + sz + '" w:space="0" w:color="' + color + '"/>';
  }

  var CUT_VAL = "dashed", CUT_SZ = "4", CUT_COLOR = "B0B8BC";       // внешний контур — между карточками
  var SPLIT_VAL = "dashed", SPLIT_SZ = "6", SPLIT_COLOR = "8A939A"; // внутренний разрез — между зонами одной карточки

  /**
   * Одна зона карточки (ячейка таблицы). opts.topCut/opts.bottomCut — можно
   * переопределить конкретную сторону (для внутреннего разреза между зонами);
   * opts.accent — цветная полоса слева вместо пунктира (категория светофора).
   */
  function zoneCellXml(lines, widthTwips, opts) {
    opts = opts || {};
    var borders =
      (opts.topCut || borderSide("top", CUT_VAL, CUT_SZ, CUT_COLOR)) +
      (opts.bottomCut || borderSide("bottom", CUT_VAL, CUT_SZ, CUT_COLOR)) +
      borderSide("right", CUT_VAL, CUT_SZ, CUT_COLOR) +
      (opts.accent ? borderSide("left", "single", "20", opts.accent) : borderSide("left", CUT_VAL, CUT_SZ, CUT_COLOR));

    var content = lines.map(function (ln) {
      return docxPara({
        t: ln.t, b: ln.b, i: ln.i, a: ln.a || (opts.center ? "center" : "left"),
        size: ln.size || 22, color: ln.color, after: ln.after != null ? ln.after : 80
      });
    }).join("");

    return '<w:tc><w:tcPr><w:tcW w:w="' + widthTwips + '" w:type="dxa"/>' +
      "<w:tcBorders>" + borders + "</w:tcBorders>" +
      '<w:tcMar><w:top w:w="220" w:type="dxa"/><w:left w:w="320" w:type="dxa"/>' +
      '<w:bottom w:w="220" w:type="dxa"/><w:right w:w="260" w:type="dxa"/></w:tcMar>' +
      '<w:vAlign w:val="center"/></w:tcPr>' + content + "</w:tc>";
  }

  function spacerRowXml(widthTwips, heightTwips) {
    return '<w:tr><w:trPr><w:trHeight w:val="' + heightTwips + '" w:hRule="exact"/><w:cantSplit/></w:trPr>' +
      '<w:tc><w:tcPr><w:tcW w:w="' + widthTwips + '" w:type="dxa"/>' +
      '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders>' +
      "</w:tcPr><w:p/></w:tc></w:tr>";
  }

  /**
   * Карточка из двух зон одна под другой, с отдельной линией разреза между
   * ними: верхняя (child) — крупно, по центру, для ребёнка; нижняя (teacher) —
   * мельче, для учителя. Обе линии — и внешний контур карточки, и внутренний
   * разрез — пунктирные, но внутренняя чуть заметнее, чтобы не перепутать,
   * где резать «по одной штуке», а где — «пополам».
   */
  function twoZoneRows(card, widthTwips, childH, teacherH) {
    var splitBottom = borderSide("bottom", SPLIT_VAL, SPLIT_SZ, SPLIT_COLOR);
    var splitTop = borderSide("top", SPLIT_VAL, SPLIT_SZ, SPLIT_COLOR);
    var childRow = '<w:tr><w:trPr><w:trHeight w:val="' + childH + '" w:hRule="atLeast"/><w:cantSplit/></w:trPr>' +
      zoneCellXml(card.child, widthTwips, { center: true, bottomCut: splitBottom }) + "</w:tr>";
    var teacherRow = '<w:tr><w:trPr><w:trHeight w:val="' + teacherH + '" w:hRule="atLeast"/><w:cantSplit/></w:trPr>' +
      zoneCellXml(card.teacher, widthTwips, { accent: card.accent, topCut: splitTop }) + "</w:tr>";
    return childRow + teacherRow;
  }

  /**
   * @param {Array<{child: Array<object>, teacher: Array<object>, accent?: string}>} cards
   *   child/teacher — абзацы зоны (как docxPara: t, b, i, size, color, a).
   *   accent — HEX без «#» для цветной полосы слева в зоне учителя
   *   (категория светофора); без него — обычный пунктир.
   * @param {{title?, subtitle?, footer?, cardHeightMm?, childShare?, gapMm?, marginMm?}} opts
   *   childShare — доля высоты карточки под зону ребёнка, по умолчанию 0.6.
   */
  TN.makeDocxCards = function (cards, opts) {
    opts = opts || {};
    var pageW = 11906; // A4, twips
    var margin = mmToTwips(opts.marginMm || 12);
    var width = pageW - margin * 2;
    var cardH = mmToTwips(opts.cardHeightMm || 126);
    var childShare = opts.childShare != null ? opts.childShare : 0.6;
    var childH = Math.round(cardH * childShare);
    var teacherH = cardH - childH;
    var gapH = mmToTwips(opts.gapMm || 6);

    var rows = cards.map(function (card, i) {
      var pair = twoZoneRows(card, width, childH, teacherH);
      return i < cards.length - 1 ? pair + spacerRowXml(width, gapH) : pair;
    }).join("");

    var body =
      (opts.title ? docxPara({ t: opts.title, a: "center", b: true, size: 26, after: 60 }) : "") +
      (opts.subtitle ? docxPara({ t: opts.subtitle, a: "center", size: 18, color: "5E6C68", after: 220 }) : "") +
      '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblLayout w:type="fixed"/><w:tblBorders>' +
      '<w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/>' +
      '<w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders></w:tblPr>' +
      '<w:tblGrid><w:gridCol w:w="' + width + '"/></w:tblGrid>' +
      rows + "</w:tbl><w:p/>";

    var pgMar = '<w:pgMar w:top="' + margin + '" w:right="' + margin + '" w:bottom="' + margin +
      '" w:left="' + margin + '" w:header="708" w:footer="708" w:gutter="0"/>';

    return buildDocxPackage(body, { footer: opts.footer, pgMar: pgMar });
  };

  /* ---------- 4. PDF ------------------------------------------------------- */
  // A4 при 150 dpi. Поля: левое 3 см, правое 1.5 см, верх/низ по 2 см.
  var PAGE = { W: 1240, H: 1754, ML: 177, MR: 88, MT: 118, MB: 118, size: 25, lh: 37 };

  function renderPages(paras) {
    var maxW = PAGE.W - PAGE.ML - PAGE.MR;
    var pages = [], c, ctx, y;

    function newPage() {
      c = document.createElement("canvas");
      c.width = PAGE.W; c.height = PAGE.H;
      ctx = c.getContext("2d");
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, PAGE.W, PAGE.H);
      ctx.fillStyle = "#000000"; ctx.textBaseline = "top";
      pages.push(c); y = PAGE.MT;
    }
    function setFont(bold) {
      ctx.font = (bold ? "bold " : "") + PAGE.size + 'px "Times New Roman", Georgia, serif';
    }

    newPage();
    paras.forEach(function (p) {
      if (p.spacer) { y += Math.round(PAGE.lh * 0.6); return; }
      setFont(p.b);

      var words = p.t.split(/\s+/), line = "", lines = [];
      words.forEach(function (w) {
        var test = line ? line + " " + w : w;
        if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
        else { line = test; }
      });
      if (line) lines.push(line);

      lines.forEach(function (ln) {
        if (y + PAGE.lh > PAGE.H - PAGE.MB) { newPage(); setFont(p.b); }
        var w = ctx.measureText(ln).width, x = PAGE.ML;
        if (p.a === "right") x = PAGE.W - PAGE.MR - w;
        else if (p.a === "center") x = (PAGE.W - w) / 2;
        ctx.fillText(ln, x, y);
        y += PAGE.lh;
      });
      y += 8;
    });
    return pages;
  }

  TN.makePdf = function (paras) {
    var canvases = renderPages(paras);

    return Promise.all(canvases.map(function (cv) {
      return new Promise(function (res) { cv.toBlob(function (b) { res(b.arrayBuffer()); }, "image/jpeg", 0.9); })
        .then(function (ab) { return new Uint8Array(ab); });
    })).then(function (jpegs) {
      var n = jpegs.length, objs = [], kids = [];
      for (var i = 0; i < n; i++) kids.push((3 + i * 3) + " 0 R");

      objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
      objs[2] = "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + n + " >>";

      for (var j = 0; j < n; j++) {
        var pg = 3 + j * 3, ct = 4 + j * 3, im = 5 + j * 3;
        objs[pg] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] " +
                   "/Resources << /XObject << /Im0 " + im + " 0 R >> >> /Contents " + ct + " 0 R >>";
        var stream = "q 595 0 0 842 0 0 cm /Im0 Do Q";
        objs[ct] = { h: "<< /Length " + stream.length + " >>", s: TE.encode(stream) };
        objs[im] = {
          h: "<< /Type /XObject /Subtype /Image /Width " + PAGE.W + " /Height " + PAGE.H +
             " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpegs[j].length + " >>",
          s: jpegs[j]
        };
      }

      var parts = [], off = 0, offsets = [];
      function push(u8) { parts.push(u8); off += u8.length; }

      push(TE.encode("%PDF-1.4\n"));
      for (var k = 1; k < objs.length; k++) {
        offsets[k] = off;
        var o = objs[k];
        if (typeof o === "string") {
          push(TE.encode(k + " 0 obj\n" + o + "\nendobj\n"));
        } else {
          push(TE.encode(k + " 0 obj\n" + o.h + "\nstream\n"));
          push(o.s);
          push(TE.encode("\nendstream\nendobj\n"));
        }
      }

      var xrefOff = off;
      var xref = "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
      for (var m = 1; m < objs.length; m++) {
        var so = String(offsets[m]);
        while (so.length < 10) so = "0" + so;
        xref += so + " 00000 n \n";
      }
      xref += "trailer\n<< /Size " + objs.length + " /Root 1 0 R >>\nstartxref\n" + xrefOff + "\n%%EOF\n";
      push(TE.encode(xref));

      return concat(parts);
    });
  };

  /* ---------- 5. XLSX ------------------------------------------------------
     Как и DOCX/PDF выше — вручную собранный ZIP (метод store) из минимального
     набора частей OOXML: книга, релейшены, по листу на sheet. Строки — как
     inline-строки (t="inlineStr"), без sharedStrings.xml — на объём витрины
     этого достаточно, а частей в архиве меньше.
     ------------------------------------------------------------------------- */
  function colLetter(i) {
    var s = "", n = i + 1;
    while (n > 0) {
      var m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function xlsxSheetXml(rows) {
    var body = rows.map(function (row, ri) {
      var cells = row.map(function (val, ci) {
        var ref = colLetter(ci) + (ri + 1);
        if (typeof val === "number") return '<c r="' + ref + '"><v>' + val + "</v></c>";
        return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(val) + "</t></is></c>";
      }).join("");
      return '<row r="' + (ri + 1) + '">' + cells + "</row>";
    }).join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      "<sheetData>" + body + "</sheetData></worksheet>";
  }

  /**
   * @param {Array<{name: string, rows: Array<Array<string|number>>}>} sheets
   */
  TN.makeXlsx = function (sheets) {
    var sheetTags = sheets.map(function (s, i) {
      return '<sheet name="' + xmlEsc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
    }).join("");
    var workbook_xml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      "<sheets>" + sheetTags + "</sheets></workbook>";

    var wbRelTags = sheets.map(function (s, i) {
      return '<Relationship Id="rId' + (i + 1) + '" ' +
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
        'Target="worksheets/sheet' + (i + 1) + '.xml"/>';
    }).join("");
    var workbook_rels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      wbRelTags + "</Relationships>";

    var overrideTags = sheets.map(function (s, i) {
      return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ' +
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    }).join("");
    var content_types =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      overrideTags + "</Types>";

    var rels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      "</Relationships>";

    var files = [
      { name: "[Content_Types].xml", data: TE.encode(content_types) },
      { name: "_rels/.rels", data: TE.encode(rels) },
      { name: "xl/workbook.xml", data: TE.encode(workbook_xml) },
      { name: "xl/_rels/workbook.xml.rels", data: TE.encode(workbook_rels) }
    ];
    sheets.forEach(function (s, i) {
      files.push({ name: "xl/worksheets/sheet" + (i + 1) + ".xml", data: TE.encode(xlsxSheetXml(s.rows)) });
    });

    return makeZip(files);
  };

  /* ---------- 6. Отдача файла пользователю -------------------------------- */
  TN.saveFile = function (filename, data, mime) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: mime || "application/octet-stream" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Ревокация с задержкой: Safari успевает начать скачивание.
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  };

})(window.TN);
