/**
 * Юнит-тесты ядра тренажёра (чистая логика).
 * Запуск: node --test tests/
 */

import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Загружаем тот самый файл, что отдаётся браузеру (классический скрипт, неймспейс CyberShield)
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(readFileSync(path.join(ROOT, "assets/js/quiz-core.js"), "utf-8"), sandbox, {
  filename: "quiz-core.js",
});
const { MODULES, QUESTIONS, LEVELS, getLevel, scoreAnswers, buildRecommendations } = sandbox.CyberShield;

test("ровно 5 модулей, у каждого корректные данные и существующая страница", () => {
  assert.equal(MODULES.length, 5);
  const ids = new Set();
  for (const m of MODULES) {
    assert.ok(m.id && m.title && m.short, `пустые поля у модуля ${m.id}`);
    assert.ok(!ids.has(m.id), `дубликат id модуля ${m.id}`);
    ids.add(m.id);
    assert.ok(existsSync(path.join(ROOT, m.href)), `страница модуля не найдена: ${m.href}`);
  }
});

test("ровно 10 вопросов, по 2 на каждый модуль", () => {
  assert.equal(QUESTIONS.length, 10);
  const perModule = {};
  for (const q of QUESTIONS) {
    perModule[q.module] = (perModule[q.module] || 0) + 1;
  }
  assert.equal(Object.keys(perModule).length, 5);
  for (const m of MODULES) {
    assert.equal(perModule[m.id], 2, `модуль ${m.id}: ожидается 2 вопроса`);
  }
});

test("каждый вопрос имеет 4 варианта, валидный правильный ответ и объяснение", () => {
  const ids = new Set();
  for (const q of QUESTIONS) {
    assert.ok(!ids.has(q.id), `дубликат id вопроса ${q.id}`);
    ids.add(q.id);
    assert.equal(q.options.length, 4, `вопрос ${q.id}: ожидается 4 варианта`);
    assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 4, `вопрос ${q.id}: correct вне диапазона`);
    assert.ok(q.question.trim().length > 10, `вопрос ${q.id}: слишком короткий текст`);
    assert.ok(q.explanation.trim().length > 30, `вопрос ${q.id}: слишком короткое объяснение`);
    assert.ok(MODULES.some((m) => m.id === q.module), `вопрос ${q.id}: неизвестный модуль`);
    for (const opt of q.options) assert.ok(opt.trim().length > 0, `вопрос ${q.id}: пустой вариант`);
  }
});

test("границы уровней: 0–4 риск, 5–7 базовый, 8–9 хороший, 10 эксперт", () => {
  assert.equal(getLevel(0).key, "risk");
  assert.equal(getLevel(4).key, "risk");
  assert.equal(getLevel(5).key, "basic");
  assert.equal(getLevel(7).key, "basic");
  assert.equal(getLevel(8).key, "good");
  assert.equal(getLevel(9).key, "good");
  assert.equal(getLevel(10).key, "expert");
  assert.throws(() => getLevel(-1), (e) => e.name === "RangeError");
  assert.throws(() => getLevel(11), (e) => e.name === "RangeError");
});

test("уровни покрывают весь диапазон 0–10 без пересечений", () => {
  for (let score = 0; score <= 10; score++) {
    const matches = LEVELS.filter((l) => score >= l.min && score <= l.max);
    assert.equal(matches.length, 1, `балл ${score}: уровней ${matches.length}`);
  }
});

test("все ответы верны → 10/10, 100%, эксперт", () => {
  const answers = QUESTIONS.map((q) => q.correct);
  const r = scoreAnswers(answers);
  assert.equal(r.score, 10);
  assert.equal(r.total, 10);
  assert.equal(r.percent, 100);
  assert.equal(r.level.key, "expert");
  assert.ok(r.results.every((x) => x.isCorrect));
});

test("все ответы неверны → 0/10, 0%, зона риска", () => {
  const answers = QUESTIONS.map((q) => (q.correct + 1) % 4);
  const r = scoreAnswers(answers);
  assert.equal(r.score, 0);
  assert.equal(r.percent, 0);
  assert.equal(r.level.key, "risk");
  assert.ok(r.results.every((x) => !x.isCorrect));
});

test("смешанные ответы: 5 верных → базовая защита, 50%", () => {
  const answers = QUESTIONS.map((q, i) => (i < 5 ? q.correct : (q.correct + 1) % 4));
  const r = scoreAnswers(answers);
  assert.equal(r.score, 5);
  assert.equal(r.percent, 50);
  assert.equal(r.level.key, "basic");
});

test("пропущенный ответ (null) считается неверным", () => {
  const answers = QUESTIONS.map((q) => q.correct);
  answers[3] = null;
  const r = scoreAnswers(answers);
  assert.equal(r.score, 9);
  assert.equal(r.results[3].isCorrect, false);
  assert.equal(r.results[3].chosenIndex, null);
  assert.equal(r.level.key, "good");
});

test("некорректная длина массива ответов отклоняется", () => {
  assert.throws(() => scoreAnswers([]), (e) => e.name === "Error");
  assert.throws(() => scoreAnswers(new Array(9).fill(0)), (e) => e.name === "Error");
  assert.throws(() => scoreAnswers(null), (e) => e.name === "Error");
});

test("рекомендации: модули с ошибками без дублей + совет по уровню", () => {
  const answers = QUESTIONS.map((q) => (q.correct + 1) % 4);
  const r = scoreAnswers(answers);
  const recs = buildRecommendations(r);
  // 5 модулей с ошибками + 1 общий совет
  assert.equal(recs.length, 6);
  const hrefs = recs.slice(0, 5).map((x) => x.href);
  assert.equal(new Set(hrefs).size, 5);
  for (const rec of recs) {
    assert.ok(rec.text && rec.href && rec.label);
  }
});

test("рекомендации при идеальном результате: только общий совет", () => {
  const r = scoreAnswers(QUESTIONS.map((q) => q.correct));
  const recs = buildRecommendations(r);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].href, "test.html#audit");
});
