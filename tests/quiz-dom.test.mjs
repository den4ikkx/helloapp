/**
 * Функциональный DOM-тест тренажёра и самоаудита (jsdom).
 * Проверяет реальные сценарии: прохождение теста, выдачу результата,
 * повторную попытку, блокировку кнопки «Далее», вкладку самоаудита,
 * сохранение статистики в localStorage.
 * Запуск: node --test
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { JSDOM } from "jsdom";

import { QUESTIONS } from "../assets/js/quiz-core.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(path.join(ROOT, "test.html"), "utf-8");

const dom = new JSDOM(html, {
  url: "http://localhost:8000/test.html",
  pretendToBeVisual: true,
});

const { window } = dom;
// Полифиллы того, чего нет в jsdom
window.HTMLElement.prototype.scrollIntoView = () => {};
window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} }));
window.confirm = () => true;

globalThis.window = window;
globalThis.document = window.document;
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
globalThis.IntersectionObserver = undefined;

// Подключаем скрипты страницы как ES-модули (порядок как в test.html)
await import("../assets/js/main.js");
await import("../assets/js/quiz.js");
await import("../assets/js/audit.js");

const $ = (sel) => window.document.querySelector(sel);
const change = (el) => el.dispatchEvent(new window.Event("change", { bubbles: true }));

function answerCurrent(correct) {
  const qIndex = Number($("#quiz-count").textContent.match(/\d+/)[0]) - 1;
  const q = QUESTIONS[qIndex];
  const inputs = [...window.document.querySelectorAll("#quiz-options input")];
  const pick = correct ? q.correct : (q.correct + 1) % 4;
  inputs[pick].checked = true;
  change(inputs[pick]);
}

test("интро показано, вопросы и результат скрыты", () => {
  assert.equal($("#quiz-intro").hidden, false);
  assert.equal($("#quiz-play").hidden, true);
  assert.equal($("#quiz-result").hidden, true);
});

test("полное прохождение: 10 верных ответов → 10/10, «Эксперт», разбор из 10 пунктов", () => {
  $("#quiz-start").click();
  assert.equal($("#quiz-play").hidden, false);
  assert.equal($("#quiz-next").disabled, true, "«Далее» заблокирована до выбора ответа");

  for (let i = 0; i < 10; i++) {
    assert.ok($("#quiz-count").textContent.includes(`${i + 1} из 10`));
    answerCurrent(true);
    assert.equal($("#quiz-next").disabled, false, "после выбора «Далее» разблокирована");
    $("#quiz-next").click();
  }

  assert.equal($("#quiz-result").hidden, false);
  assert.equal($("#result-score").textContent, "10/10");
  assert.equal($("#result-percent").textContent, "100% верно");
  assert.equal($("#result-level").textContent, "Эксперт");
  assert.equal(window.document.querySelectorAll("#result-review .review-item").length, 10);
  assert.equal(window.document.querySelectorAll("#result-recs li").length, 1);

  const stats = JSON.parse(window.localStorage.getItem("cybershield.stats.v1"));
  assert.equal(stats.quizAttempts, 1);
  assert.equal(stats.quizBest.score, 10);
});

test("кнопка «Назад» возвращает к предыдущему вопросу с сохранённым ответом", () => {
  $("#quiz-retry").click();
  answerCurrent(true);
  $("#quiz-next").click(); // вопрос 2
  assert.ok($("#quiz-count").textContent.includes("2 из 10"));
  $("#quiz-back").click(); // обратно на вопрос 1
  assert.ok($("#quiz-count").textContent.includes("1 из 10"));
  const checked = [...window.document.querySelectorAll("#quiz-options input")].filter((i) => i.checked);
  assert.equal(checked.length, 1, "ответ на вопрос 1 восстановлен");
  assert.equal(Number(checked[0].value), QUESTIONS[0].correct);
});

test("повторная попытка: все ответы неверны → 0/10, «Зона риска», лучший результат сохранён", () => {
  // завершаем текущую попытку неверными ответами
  for (let i = 0; i < 10; i++) {
    answerCurrent(false);
    $("#quiz-next").click();
  }
  assert.equal($("#result-score").textContent, "0/10");
  assert.equal($("#result-level").textContent, "Зона риска");
  // ошибки раскрыты в разборе
  const openItems = window.document.querySelectorAll("#result-review details[open]").length;
  assert.equal(openItems, 10);
  // рекомендации: 5 модулей + общий совет
  assert.equal(window.document.querySelectorAll("#result-recs li").length, 6);

  const stats = JSON.parse(window.localStorage.getItem("cybershield.stats.v1"));
  assert.equal(stats.quizAttempts, 2);
  assert.equal(stats.quizBest.score, 10, "лучший результат не затёрт худшим");
  assert.equal(stats.quizLast.score, 0);
});

test("вкладка самоаудита открывается, оценка пересчитывается и сохраняется", () => {
  $("#tab-audit").click();
  assert.equal($("#audit").hidden, false);
  assert.equal($("#panel-quiz").hidden, true);

  const boxes = [...window.document.querySelectorAll("#audit-list input")];
  assert.equal(boxes.length, 10);

  for (let i = 0; i < 4; i++) {
    boxes[i].checked = true;
    change(boxes[i]);
  }
  assert.equal($("#audit-score").textContent, "4 из 10 мер");
  assert.equal($("#audit-level").textContent, "Базовая защита");
  assert.equal($("#audit-bar").style.width, "40%");

  const stats = JSON.parse(window.localStorage.getItem("cybershield.stats.v1"));
  assert.equal(stats.auditScore, 4);
  assert.deepEqual(stats.auditChecked, [0, 1, 2, 3]);

  for (let i = 4; i < 10; i++) {
    boxes[i].checked = true;
    change(boxes[i]);
  }
  assert.equal($("#audit-level").textContent, "Отличная защита");
  assert.equal($("#audit-score").textContent, "10 из 10 мер");
});

test("просмотры страниц учитываются анонимно в localStorage", () => {
  const stats = JSON.parse(window.localStorage.getItem("cybershield.stats.v1"));
  assert.ok(stats.views >= 1);
  assert.ok(stats.sessions >= 1);
  assert.ok(stats.firstVisit);
});
