/**
 * КиберЩит — анонимная локальная статистика.
 * Все данные хранятся ТОЛЬКО в браузере пользователя (localStorage)
 * и никуда не отправляются. Персональные данные не собираются.
 * Классический скрипт; требует quiz-core.js (неймспейс CyberShield).
 */

(function (root) {
  "use strict";

  const { MODULES } = root.CyberShield;

  const KEY = "cybershield.stats.v1";
  const SESSION_KEY = "cybershield.session";

  const DEFAULTS = {
    views: 0,
    sessions: 0,
    firstVisit: null,
    lastVisit: null,
    modulesRead: [],
    quizAttempts: 0,
    quizBest: null,
    quizLast: null,
    auditScore: null,
    auditTotal: 10,
    auditDate: null,
    auditChecked: [],
  };

  function storage() {
    try {
      const s = window.localStorage;
      const probe = "__cybershield_probe__";
      s.setItem(probe, "1");
      s.removeItem(probe);
      return s;
    } catch {
      return null; // приватный режим / отключённое хранилище — работаем без сохранения
    }
  }

  function getStats() {
    const s = storage();
    if (!s) return { ...DEFAULTS, modulesRead: [], auditChecked: [] };
    try {
      const raw = s.getItem(KEY);
      if (!raw) return { ...DEFAULTS, modulesRead: [], auditChecked: [] };
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULTS,
        ...parsed,
        modulesRead: Array.isArray(parsed.modulesRead) ? parsed.modulesRead : [],
        auditChecked: Array.isArray(parsed.auditChecked) ? parsed.auditChecked : [],
      };
    } catch {
      return { ...DEFAULTS, modulesRead: [], auditChecked: [] };
    }
  }

  function save(stats) {
    const s = storage();
    if (!s) return;
    try {
      s.setItem(KEY, JSON.stringify(stats));
    } catch {
      /* переполнение хранилища — игнорируем */
    }
  }

  /** Учитывает просмотр страницы; новый визит — один раз за сессию вкладки. */
  function trackPageView() {
    const stats = getStats();
    const now = new Date().toISOString();
    stats.views += 1;
    if (!stats.firstVisit) stats.firstVisit = now;
    stats.lastVisit = now;
    try {
      if (!window.sessionStorage.getItem(SESSION_KEY)) {
        window.sessionStorage.setItem(SESSION_KEY, "1");
        stats.sessions += 1;
      }
    } catch {
      /* sessionStorage недоступен — считаем только просмотры */
    }
    save(stats);
  }

  function isModuleRead(id) {
    return getStats().modulesRead.includes(id);
  }

  function setModuleRead(id, read) {
    if (!MODULES.some((m) => m.id === id)) return;
    const stats = getStats();
    const set = new Set(stats.modulesRead);
    if (read) set.add(id);
    else set.delete(id);
    stats.modulesRead = [...set];
    save(stats);
  }

  function recordQuiz(score, total) {
    const stats = getStats();
    stats.quizAttempts += 1;
    stats.quizLast = { score, total, date: new Date().toISOString() };
    if (stats.quizBest === null || score > stats.quizBest.score) {
      stats.quizBest = { score, total, date: new Date().toISOString() };
    }
    save(stats);
  }

  function recordAudit(score, total, checked = []) {
    const stats = getStats();
    stats.auditScore = score;
    stats.auditTotal = total;
    stats.auditDate = new Date().toISOString();
    stats.auditChecked = Array.isArray(checked) ? checked : [];
    save(stats);
  }

  function resetStats() {
    const s = storage();
    if (!s) return;
    try {
      s.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }

  /** Сохранение чек-листов «Проверь себя» в модулях (тоже только локально). */
  function getChecklist(group) {
    const s = storage();
    if (!s) return [];
    try {
      const raw = s.getItem(`cybershield.checklist.${group}`);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function saveChecklist(group, indexes) {
    const s = storage();
    if (!s) return;
    try {
      s.setItem(`cybershield.checklist.${group}`, JSON.stringify(indexes));
    } catch {
      /* ignore */
    }
  }

  const MODULE_COUNT = MODULES.length;

  root.CyberShield = Object.assign(root.CyberShield || {}, {
    getStats, trackPageView, isModuleRead, setModuleRead,
    recordQuiz, recordAudit, resetStats, getChecklist, saveChecklist, MODULE_COUNT,
  });
})(typeof window !== "undefined" ? window : globalThis);
