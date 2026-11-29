/**
 * КиберЩит — общая логика всех страниц:
 * меню, активный пункт, прогресс, чек-листы, вкладки, анимации.
 * Классический скрипт; требует quiz-core.js и stats.js.
 */

(function (root) {
  "use strict";

  const {
    trackPageView, getStats, setModuleRead, isModuleRead, resetStats,
    getChecklist, saveChecklist, MODULE_COUNT,
  } = root.CyberShield;

  document.documentElement.classList.add("js");

  /* ---------- Мобильное меню ---------- */
  const navToggle = document.querySelector(".nav-toggle");
  const siteNav = document.getElementById("site-nav");

  function closeNav() {
    if (!navToggle || !siteNav) return;
    siteNav.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Открыть меню");
  }

  if (navToggle && siteNav) {
    navToggle.addEventListener("click", () => {
      const open = siteNav.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    });
    siteNav.addEventListener("click", (e) => {
      if (e.target.closest("a")) closeNav();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeNav();
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".site-header")) closeNav();
    });
  }

  /* ---------- Активный пункт меню ---------- */
  const page = document.body.dataset.page || "";
  document.querySelectorAll(".nav-link[data-nav]").forEach((link) => {
    const target = link.dataset.nav;
    const active =
      target === page ||
      (target === "modules" && page === "module");
    if (active) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
  });

  /* ---------- Анонимный учёт просмотра ---------- */
  trackPageView();

  /* ---------- Появление блоков при прокрутке ---------- */
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const revealEls = document.querySelectorAll(".reveal");
  if (!reduceMotion && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("visible"));
  }

  /* ---------- Заполнение показателей прогресса ---------- */
  function renderStats() {
    const stats = getStats();
    const readCount = stats.modulesRead.length;

    document.querySelectorAll('[data-stat="modules-read"]').forEach((el) => {
      el.textContent = `${readCount} / ${MODULE_COUNT}`;
    });
    document.querySelectorAll('[data-bar="modules"]').forEach((el) => {
      el.style.width = `${(readCount / MODULE_COUNT) * 100}%`;
      el.parentElement?.setAttribute("aria-valuenow", String(readCount));
    });
    document.querySelectorAll('[data-stat="quiz-best"]').forEach((el) => {
      el.textContent = stats.quizBest ? `${stats.quizBest.score} / ${stats.quizBest.total}` : "—";
    });
    document.querySelectorAll('[data-stat="quiz-last"]').forEach((el) => {
      el.textContent = stats.quizLast ? `${stats.quizLast.score} / ${stats.quizLast.total}` : "—";
    });
    document.querySelectorAll('[data-stat="quiz-attempts"]').forEach((el) => {
      el.textContent = String(stats.quizAttempts);
    });
    document.querySelectorAll('[data-stat="audit-score"]').forEach((el) => {
      el.textContent = stats.auditScore === null ? "—" : `${stats.auditScore} / ${stats.auditTotal}`;
    });
    document.querySelectorAll('[data-stat="views"]').forEach((el) => {
      el.textContent = String(stats.views);
    });
    document.querySelectorAll('[data-stat="sessions"]').forEach((el) => {
      el.textContent = String(stats.sessions);
    });
    document.querySelectorAll('[data-module-badge]').forEach((el) => {
      el.hidden = !isModuleRead(el.dataset.moduleBadge);
    });
  }
  renderStats();

  /* ---------- Кнопка «Модуль пройден» ---------- */
  document.querySelectorAll("[data-module-complete]").forEach((btn) => {
    const id = btn.dataset.moduleComplete;
    const wrap = btn.closest(".module-complete");
    const status = wrap?.querySelector("[data-complete-status]");

    const paint = () => {
      const done = isModuleRead(id);
      btn.textContent = done ? "✓ Модуль пройден" : "Отметить модуль пройденным";
      btn.classList.toggle("btn-secondary", done);
      btn.classList.toggle("btn-primary", !done);
      btn.setAttribute("aria-pressed", String(done));
      wrap?.classList.toggle("done", done);
      if (status) {
        status.textContent = done
          ? "Отлично! Модуль засчитан в ваш прогресс (хранится только в этом браузере)."
          : "Прочитали инструкцию? Отметьте модуль — прогресс сохранится в этом браузере.";
      }
      renderStats();
    };

    btn.addEventListener("click", () => {
      setModuleRead(id, !isModuleRead(id));
      paint();
    });
    paint();
  });

  /* ---------- Чек-листы «Проверь себя» (локальное сохранение) ---------- */
  document.querySelectorAll("[data-checklist]").forEach((list) => {
    const group = list.dataset.checklist;
    const boxes = [...list.querySelectorAll('input[type="checkbox"]')];
    const saved = getChecklist(group);

    const paintItem = (box) => {
      box.closest(".check-item")?.classList.toggle("checked", box.checked);
    };

    boxes.forEach((box, i) => {
      box.checked = saved.includes(i);
      paintItem(box);
      box.addEventListener("change", () => {
        paintItem(box);
        const indexes = boxes.map((b, idx) => (b.checked ? idx : -1)).filter((idx) => idx >= 0);
        saveChecklist(group, indexes);
      });
    });
  });

  /* ---------- Вкладки ---------- */
  document.querySelectorAll("[data-tabs]").forEach((root) => {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));

    const select = (tab, focus = false) => {
      tabs.forEach((t, i) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (panels[i]) panels[i].hidden = !on;
      });
      if (focus) tab.focus();
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(tab));
      tab.addEventListener("keydown", (e) => {
        let next = null;
        if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (next) {
          e.preventDefault();
          select(next, true);
        }
      });
    });

    // Открытие вкладки по якорю #audit
    if (window.location.hash === "#audit") {
      const auditTab = tabs.find((t) => t.dataset.tab === "audit");
      if (auditTab) select(auditTab);
    }
  });

  /* ---------- Сброс прогресса ---------- */
  document.querySelectorAll("[data-reset-stats]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (window.confirm("Удалить весь локальный прогресс (модули, результаты теста и самоаудита) из этого браузера?")) {
        resetStats();
        window.location.reload();
      }
    });
  });

  /* ---------- Печать инструкции ---------- */
  document.querySelectorAll("[data-print]").forEach((btn) => {
    btn.addEventListener("click", () => window.print());
  });

  /* ---------- Год в подвале ---------- */
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  root.CyberShield = Object.assign(root.CyberShield || {}, { renderStats });
})(window);
