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
      { t: "Это заготовка, а не готовый к подаче документ. Перед подачей обязательно обсудите текст с адвокатом: заявление одновременно является признанием, и от его формулировок зависит квалификация." },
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

  /* ---------- 3. DOCX ------------------------------------------------------ */
  TN.makeDocx = function (paras) {
    var body = paras.map(function (p) {
      if (p.spacer) return "<w:p/>";
      var jc = p.a === "right" ? "right" : p.a === "center" ? "center" : "both";
      var rpr = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>' +
                '<w:sz w:val="24"/><w:szCs w:val="24"/>' + (p.b ? "<w:b/>" : "");
      return '<w:p><w:pPr><w:jc w:val="' + jc + '"/>' +
             '<w:spacing w:after="140" w:line="300" w:lineRule="auto"/>' +
             "<w:rPr>" + rpr + "</w:rPr></w:pPr>" +
             "<w:r><w:rPr>" + rpr + '</w:rPr><w:t xml:space="preserve">' + xmlEsc(p.t) + "</w:t></w:r></w:p>";
    }).join("");

    var document_xml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/>' +
      "</w:sectPr></w:body></w:document>";

    var content_types =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      "</Types>";

    var rels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      "</Relationships>";

    return makeZip([
      { name: "[Content_Types].xml", data: TE.encode(content_types) },
      { name: "_rels/.rels",         data: TE.encode(rels) },
      { name: "word/document.xml",   data: TE.encode(document_xml) }
    ]);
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

  /* ---------- 5. Отдача файла пользователю -------------------------------- */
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
