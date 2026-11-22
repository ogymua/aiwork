/* =========================================================
   纠结终结所 · 前端交互
   - 首页和各分类页共用
   - 负责输入交互、调用纯前端 AI 模块、展示决定
   ========================================================= */
(function () {
  "use strict";

  // 自动更新页脚年份
  document.querySelectorAll("[data-year]").forEach(function (element) {
    element.textContent = String(new Date().getFullYear());
  });

  const form = document.querySelector("[data-decision-form]");
  if (!form) return;

  const questionInput = form.querySelector('[name="question"]');
  const submitButton = form.querySelector('button[type="submit"]');
  const submitLabel = submitButton ? submitButton.querySelector(".btn-label") : null;
  const defaultSubmitText = submitLabel ? submitLabel.textContent : "";
  const charCount = document.querySelector("[data-char-count]");
  const resultCard = document.querySelector("[data-result]");
  const resultDecision = document.querySelector("[data-result-decision]");
  const resultReason = document.querySelector("[data-result-reason]");
  const resultNext = document.querySelector("[data-result-next]");
  const resultNextWrap = resultCard ? resultCard.querySelector(".result-next") : null;
  const errorBox = document.querySelector("[data-error]");
  const resetButton = document.querySelector("[data-reset]");
  const category = form.dataset.category || "general";
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!questionInput || !submitButton || !resultCard) return;

  function updateCharCount() {
    if (charCount) {
      charCount.textContent = String(questionInput.value.length);
    }
  }

  function setLoading(isLoading) {
    submitButton.disabled = isLoading;
    form.setAttribute("aria-busy", String(isLoading));
    if (submitLabel) {
      submitLabel.textContent = isLoading ? "正在拍板…" : defaultSubmitText;
    }
  }

  function showError(message) {
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  function hideError() {
    if (!errorBox) return;
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function displayResult(result) {
    resultDecision.textContent = result.decision;
    resultDecision.classList.toggle("is-long", Array.from(result.decision).length > 38);
    resultReason.textContent = result.reason || "这个决定，值得你立刻执行。";

    if (result.next) {
      resultNext.textContent = result.next;
      if (resultNextWrap) resultNextWrap.hidden = false;
    } else if (resultNextWrap) {
      resultNextWrap.hidden = true;
    }

    resultCard.hidden = false;
    resultCard.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }

  async function requestDecision(question) {
    if (!window.JuejieAI) {
      throw new Error("AI 模块没有加载成功，请刷新页面后重试。");
    }
    return window.JuejieAI.decide(category, question);
  }

  // 点击示例问题，填入输入框但不自动提交。
  document.querySelectorAll("[data-fill-question]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      questionInput.value = chip.dataset.fillQuestion || "";
      updateCharCount();
      questionInput.focus();
    });
  });

  questionInput.addEventListener("input", updateCharCount);
  updateCharCount();

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    const question = questionInput.value.trim();
    if (!question) {
      showError("先告诉我你在纠结什么，我才能替你拍板。");
      questionInput.focus();
      return;
    }

    setLoading(true);
    hideError();
    resultCard.hidden = true;
    document.body.classList.add("is-thinking");

    try {
      const outcome = await requestDecision(question);
      displayResult(outcome.result);

      // 演示模式不写入真实 AI 历史记录，也不增加“已终结”计数。
      if (!outcome.demo && window.JuejieStore) {
        window.JuejieStore.addDecision({
          question: question,
          decision: outcome.result.decision,
          reason: outcome.result.reason,
          next: outcome.result.next,
          category: category,
        });
      }
    } catch (error) {
      showError(error.message || "出了点小问题，请稍后再试。");
    } finally {
      setLoading(false);
      document.body.classList.remove("is-thinking");
    }
  });

  if (resetButton) {
    resetButton.addEventListener("click", function () {
      resultCard.hidden = true;
      questionInput.value = "";
      updateCharCount();
      hideError();
      questionInput.focus();
      form.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "center",
      });
    });
  }
})();
