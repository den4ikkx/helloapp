/**
 * КиберЩит — интерактивный тренажёр: 10 вопросов, выдача результата,
 * разбор ошибок, рекомендации. Анонимно: ответы не покидают браузер.
 * Классический скрипт; требует quiz-core.js, stats.js, main.js.
 */

(function (root) {
  "use strict";

  const {
    QUESTIONS, MODULES, scoreAnswers, buildRecommendations, recordQuiz, renderStats,
  } = root.CyberShield;

  const LETTERS = ["А", "Б", "В", "Г"];
  const RING_R = 62;
  const RING_C = 2 * Math.PI * RING_R;

  const intro = document.getElementById("quiz-intro");
  const play = document.getElementById("quiz-play");
  const resultBox = document.getElementById("quiz-result");

  if (intro && play && resultBox) {
    const startBtn = document.getElementById("quiz-start");
    const countEl = document.getElementById("quiz-count");
    const tagEl = document.getElementById("quiz-module-tag");
    const barEl = document.getElementById("quiz-bar");
    const questionEl = document.getElementById("quiz-question");
    const optionsEl = document.getElementById("quiz-options");
    const backBtn = document.getElementById("quiz-back");
    const nextBtn = document.getElementById("quiz-next");
    const liveEl = document.getElementById("quiz-live");

    let current = 0;
    let answers = new Array(QUESTIONS.length).fill(null);

    const show = (el) => {
      [intro, play, resultBox].forEach((box) => (box.hidden = box !== el));
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };

    function renderQuestion() {
      const q = QUESTIONS[current];
      const mod = MODULES.find((m) => m.id === q.module);

      countEl.textContent = `Вопрос ${current + 1} из ${QUESTIONS.length}`;
      tagEl.textContent = `Тема: ${mod.short}`;
      barEl.style.width = `${((current + 1) / QUESTIONS.length) * 100}%`;
      barEl.parentElement.setAttribute("aria-valuenow", String(current + 1));
      questionEl.textContent = q.question;
      liveEl.textContent = `Вопрос ${current + 1} из ${QUESTIONS.length}. ${q.question}`;

      optionsEl.innerHTML = "";
      q.options.forEach((text, i) => {
        const label = document.createElement("label");
        label.className = "option";
        if (answers[current] === i) label.classList.add("selected");

        const input = document.createElement("input");
        input.type = "radio";
        input.name = "quiz-option";
        input.value = String(i);
        input.className = "sr-only";
        input.checked = answers[current] === i;
        input.addEventListener("change", () => {
          answers[current] = i;
          optionsEl.querySelectorAll(".option").forEach((o) => o.classList.remove("selected"));
          label.classList.add("selected");
          nextBtn.disabled = false;
        });

        const marker = document.createElement("span");
        marker.className = "option-marker";
        marker.setAttribute("aria-hidden", "true");
        marker.textContent = LETTERS[i] || String(i + 1);

        const span = document.createElement("span");
        span.textContent = text;

        label.append(input, marker, span);
        optionsEl.appendChild(label);
      });

      backBtn.disabled = current === 0;
      nextBtn.disabled = answers[current] === null;
      nextBtn.textContent = current === QUESTIONS.length - 1 ? "Показать результат" : "Далее →";
    }

    function renderResult() {
      const result = scoreAnswers(answers);
      recordQuiz(result.score, result.total);
      renderStats();

      // Кольцо результата
      const ring = document.getElementById("ring-val");
      ring.style.strokeDasharray = String(RING_C);
      ring.style.strokeDashoffset = String(RING_C);
      ring.style.stroke = result.level.color;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          ring.style.strokeDashoffset = String(RING_C * (1 - result.percent / 100));
        });
      });
      document.getElementById("result-score").textContent = `${result.score}/${result.total}`;
      document.getElementById("result-percent").textContent = `${result.percent}% верно`;

      const badge = document.getElementById("result-level");
      badge.textContent = result.level.title;
      badge.className = `result-level-badge ${result.level.badgeClass}`;
      document.getElementById("result-summary").textContent = result.level.summary;
      document.getElementById("result-live").textContent =
        `Тест завершён. Результат: ${result.score} из ${result.total}. Уровень: ${result.level.title}.`;

      // Рекомендации
      const recList = document.getElementById("result-recs");
      recList.innerHTML = "";
      buildRecommendations(result).forEach((rec) => {
        const li = document.createElement("li");
        const text = document.createTextNode(rec.text + " ");
        const a = document.createElement("a");
        a.href = rec.href;
        a.textContent = rec.label;
        li.append(text, a);
        recList.appendChild(li);
      });

      // Разбор ответов
      const review = document.getElementById("result-review");
      review.innerHTML = "";
      result.results.forEach((r, i) => {
        const details = document.createElement("details");
        details.className = "review-item";
        if (!r.isCorrect) details.open = true;

        const summary = document.createElement("summary");
        const mark = document.createElement("span");
        mark.className = `review-mark ${r.isCorrect ? "ok" : "bad"}`;
        mark.textContent = r.isCorrect ? "✓" : "✗";
        mark.setAttribute("aria-hidden", "true");
        const title = document.createElement("span");
        title.textContent = `${i + 1}. ${r.question.question}`;
        summary.append(mark, title);

        const body = document.createElement("div");
        body.className = "review-body";

        const yours = document.createElement("p");
        yours.className = r.isCorrect ? "review-answer-ok" : "review-answer-bad";
        const chosenText = r.chosenIndex === null ? "нет ответа" : r.question.options[r.chosenIndex];
        yours.innerHTML = `<strong>Ваш ответ:</strong> `;
        yours.append(document.createTextNode(chosenText));
        body.appendChild(yours);

        if (!r.isCorrect) {
          const correct = document.createElement("p");
          correct.className = "review-answer-ok";
          correct.innerHTML = `<strong>Правильный ответ:</strong> `;
          correct.append(document.createTextNode(r.question.options[r.correctIndex]));
          body.appendChild(correct);
        }

        const expl = document.createElement("p");
        expl.textContent = r.question.explanation;
        body.appendChild(expl);

        const mod = MODULES.find((m) => m.id === r.question.module);
        const linkP = document.createElement("p");
        const link = document.createElement("a");
        link.href = mod.href;
        link.textContent = `→ Модуль ${mod.num}: ${mod.title}`;
        linkP.appendChild(link);
        body.appendChild(linkP);

        details.append(summary, body);
        review.appendChild(details);
      });

      show(resultBox);
    }

    startBtn.addEventListener("click", () => {
      current = 0;
      answers = new Array(QUESTIONS.length).fill(null);
      renderQuestion();
      show(play);
      questionEl.focus?.();
    });

    backBtn.addEventListener("click", () => {
      if (current > 0) {
        current -= 1;
        renderQuestion();
      }
    });

    nextBtn.addEventListener("click", () => {
      if (answers[current] === null) return;
      if (current < QUESTIONS.length - 1) {
        current += 1;
        renderQuestion();
      } else {
        renderResult();
      }
    });

    document.getElementById("quiz-retry").addEventListener("click", () => {
      current = 0;
      answers = new Array(QUESTIONS.length).fill(null);
      renderQuestion();
      show(play);
    });
  }

})(window);
