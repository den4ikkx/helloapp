/**
 * КиберЩит — самоаудит защиты: чек-лист из 10 мер с мгновенной
 * оценкой уровня защищённости. Данные хранятся только локально.
 * Классический скрипт; требует quiz-core.js, stats.js, main.js.
 */

(function (root) {
  "use strict";

  const { getStats, recordAudit, renderStats } = root.CyberShield;

  const ITEMS = [
    { title: "У соцсетей и почты разные пароли", hint: "Утечка одного сервиса не откроет остальные аккаунты.", href: "modules/passwords.html" },
    { title: "Пароли длинные — от 12 символов", hint: "Длинные фразы из несвязанных слов взломать практически невозможно.", href: "modules/passwords.html" },
    { title: "Пароли хранятся в менеджере паролей или бумажном блокноте дома", hint: "Не в заметках телефона и не в «избранном» мессенджера.", href: "modules/passwords.html" },
    { title: "Включена двухфакторная аутентификация в основных соцсетях", hint: "Второй фактор останавливает вход даже с украденным паролем.", href: "modules/two-factor.html" },
    { title: "Включена 2FA на электронной почте", hint: "Почта — ключ к восстановлению всех остальных аккаунтов.", href: "modules/two-factor.html" },
    { title: "Резервные коды 2FA сохранены в надёжном месте", hint: "Они спасут аккаунт при потере телефона.", href: "modules/two-factor.html" },
    { title: "Я проверяю домены сайтов перед вводом пароля", hint: "Пароль вводится только на официальных адресах, открытых вручную.", href: "modules/phishing.html" },
    { title: "Я никому не сообщаю коды из SMS и push — даже «друзьям» и «поддержке»", hint: "Одноразовые коды нужны только вам.", href: "modules/social-engineering.html" },
    { title: "Профиль закрыт или настроена приватность постов и данных", hint: "Адрес, телефон, планы отъезда не видны посторонним.", href: "modules/privacy.html" },
    { title: "Активные сеансы проверены, чужие устройства отключены", hint: "Раздел «Безопасность → Активные сеансы» в каждой соцсети.", href: "modules/privacy.html" },
  ];

  function levelFor(score) {
    if (score <= 3)
      return { title: "Аккаунт уязвим", color: "#dc2626", bar: "red", hint: "Начните с паролей и 2FA — это закрывает большинство взломов." };
    if (score <= 6)
      return { title: "Базовая защита", color: "#d97706", bar: "amber", hint: "Хорошее начало! Отметьте оставшиеся пункты и примените их на практике." };
    if (score <= 9)
      return { title: "Хорошая защита", color: "#0d9488", bar: "green", hint: "Почти идеально. Закройте последние пункты — и защита будет образцовой." };
    return { title: "Отличная защита", color: "#16a34a", bar: "green", hint: "Все меры применены. Проверяйте настройки раз в 2–3 месяца и помогите близким." };
  }

  const list = document.getElementById("audit-list");
  const meterFill = document.getElementById("audit-bar");
  const scoreEl = document.getElementById("audit-score");
  const levelEl = document.getElementById("audit-level");
  const hintEl = document.getElementById("audit-hint");

  if (list && meterFill && scoreEl && levelEl && hintEl) {
    const saved = getStats();
    const savedChecked = saved.auditChecked || [];

    ITEMS.forEach((item, i) => {
      const label = document.createElement("label");
      label.className = "check-item";

      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = savedChecked.includes(i);

      const text = document.createElement("span");
      text.className = "check-item-text";
      const strong = document.createElement("strong");
      strong.textContent = item.title;
      const hint = document.createElement("span");
      hint.textContent = item.hint;
      text.append(strong, hint);

      label.append(input, text);
      list.appendChild(label);
      input.addEventListener("change", update);
    });

    function update() {
      const boxes = [...list.querySelectorAll('input[type="checkbox"]')];
      const indexes = boxes.map((b, i) => (b.checked ? i : -1)).filter((i) => i >= 0);
      const score = indexes.length;

      boxes.forEach((b) => b.closest(".check-item").classList.toggle("checked", b.checked));

      const level = levelFor(score);
      scoreEl.textContent = `${score} из ${ITEMS.length} мер`;
      levelEl.textContent = level.title;
      levelEl.style.color = level.color;
      meterFill.style.width = `${(score / ITEMS.length) * 100}%`;
      meterFill.className = `bar-fill ${level.bar}`;
      meterFill.parentElement.setAttribute("aria-valuenow", String(score));

      const firstUnchecked = ITEMS.find((_, i) => !indexes.includes(i));
      hintEl.textContent = firstUnchecked
        ? `${level.hint} Ближайший шаг: «${firstUnchecked.title}».`
        : level.hint;

      recordAudit(score, ITEMS.length, indexes);
      renderStats();
    }

    update();
  }

})(window);
