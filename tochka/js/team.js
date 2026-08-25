/* ==========================================================================
   team.js — вкладка «Команда»: кто делал сервис и как с нами связаться.

   Это презентационное содержимое для защиты, а не юридический или
   методический текст — сюда не нужно тащить формулировки из data.js
   или lessons.js. Меняет тот, кто отвечает за оформление команды.
   ========================================================================== */

(function (TN) {
  "use strict";

  var UI = TN.ui;
  var $ = UI.$;

  var MOTTO = "Мы не пишем код — мы ловим вайб. Баг — это просто вайб, который пошёл не по плану.";

  var MEMBERS = [
    { name: "Байрамова Ангелина", role: "Капитан вайба", fact: "Придумала идею сервиса и держит в голове все дедлайны команды." },
    { name: "Петрунина Алина",    role: "Вайб-дизайнер", fact: "Следит, чтобы ничего не резало глаз — в том числе в этой самой палитре." },
    { name: "Асонов Степан",      role: "Ловец багов",   fact: "Находит баг быстрее, чем кто-либо успевает сказать «а у меня работает»." },
    { name: "Стрекалов Марк",     role: "Синхронизатор кода и вайба", fact: "Следит, чтобы код и вайб не расходились во времени." },
    { name: "Сазонова Полина",    role: "Хранитель дедлайнов", fact: "В любой момент времени знает точное число часов до защиты." },
    { name: "Андреев Иван",       role: "Техподдержка вайба", fact: "Первый, к кому бежим, когда «всё сломалось прямо перед показом»." }
  ];

  var STATS = [
    ["Часов без сна", "∞"],
    ["Чашек кофе", "47"],
    ["Строк кода", "тысячи"],
    ["Уровень вайба", "100%"]
  ];

  var CONTACTS = {
    company: "ООО «Vibe. Coding»",
    group: "Хакатон 2026 XV Международной летней школы права при БФУ им. И. Канта",
    email: "bajramova.angelina@yandex.ru",
    telegramHandle: "@wwwangel_ina",
    telegramUrl: "https://t.me/wwwangel_ina"
  };
  TN.TEAM_CONTACTS = CONTACTS; // используется в подвале index.html

  function renderIntro() {
    $("#teamCompany").textContent = CONTACTS.company + " · " + CONTACTS.group;
    $("#teamMotto").textContent = MOTTO;
  }

  /* ---------- Карточки участников: клик/Enter переворачивает карточку ---------- */
  function renderMembers() {
    var host = $("#teamGrid");
    MEMBERS.forEach(function (m) {
      var card = UI.el("div", "team-card");
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", m.name + " — нажмите, чтобы увидеть вайб-факт");

      var inner = UI.el("div", "team-card-inner");

      var front = UI.el("div", "team-face team-front");
      front.appendChild(UI.el("div", "team-name", m.name));
      front.appendChild(UI.el("div", "team-role", m.role));
      front.appendChild(UI.el("div", "team-hint", "Нажмите — вайб-факт"));

      var back = UI.el("div", "team-face team-back");
      back.appendChild(UI.el("div", "team-fact", m.fact));
      back.appendChild(UI.el("div", "team-hint", "Нажмите — назад"));

      inner.appendChild(front);
      inner.appendChild(back);
      card.appendChild(inner);

      function toggle() { card.classList.toggle("flipped"); }
      card.addEventListener("click", toggle);
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      });

      host.appendChild(card);
    });
  }

  function renderStats() {
    var host = $("#teamStats");
    STATS.forEach(function (s) { host.appendChild(TN.charts.tile(s[1], s[0])); });
  }

  function renderContacts() {
    var host = $("#teamContacts");
    var mail = UI.el("a", "contact-row");
    mail.href = "mailto:" + CONTACTS.email;
    mail.appendChild(UI.el("span", "label", "Почта"));
    mail.appendChild(document.createTextNode(CONTACTS.email));
    host.appendChild(mail);

    var tg = UI.el("a", "contact-row");
    tg.href = CONTACTS.telegramUrl;
    tg.target = "_blank";
    tg.rel = "noopener noreferrer";
    tg.appendChild(UI.el("span", "label", "Telegram"));
    tg.appendChild(document.createTextNode(CONTACTS.telegramHandle));
    host.appendChild(tg);
  }

  renderIntro();
  renderMembers();
  renderStats();
  renderContacts();

})(window.TN);
