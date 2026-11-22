/* =========================================================
   历史记录页
   - 从 localStorage 读取提问和 AI 决定
   - 以时间线列表展示；没有数据时显示空状态
   ========================================================= */
(function () {
  "use strict";

  // 自动更新页脚年份
  document.querySelectorAll("[data-year]").forEach(function (element) {
    element.textContent = String(new Date().getFullYear());
  });

  const store = window.JuejieStore;
  const list = document.querySelector("[data-history-list]");
  const emptyState = document.querySelector("[data-history-empty]");
  const countElements = document.querySelectorAll("[data-history-count]");

  if (!store || !list || !emptyState) return;

  function formatTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "刚刚";

    const now = new Date();
    const includeYear = date.getFullYear() !== now.getFullYear();

    return new Intl.DateTimeFormat("zh-CN", {
      year: includeYear ? "numeric" : undefined,
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }

  function createElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (typeof text === "string") element.textContent = text;
    return element;
  }

  function buildHistoryItem(item) {
    const listItem = createElement("li", "history-item");
    const marker = createElement("span", "history-node", "✦");
    marker.setAttribute("aria-hidden", "true");

    const card = createElement("article", "history-card");
    if (item.category) card.dataset.category = item.category;

    const meta = createElement("div", "history-meta");
    const category = createElement("span", "history-category", item.categoryLabel || "自由提问");
    const time = createElement("time", "history-time", formatTime(item.createdAt));
    time.dateTime = item.createdAt;
    meta.append(category, time);

    const question = createElement("p", "history-question", "“" + item.question + "”");

    const answer = createElement("div", "history-answer");
    const answerLabel = createElement("span", "history-answer-label", "AI 决定");
    const answerText = createElement("p", "history-answer-text", item.decision);
    answer.append(answerLabel, answerText);

    card.append(meta, question, answer);

    if (item.reason) {
      const reason = createElement("p", "history-reason", item.reason);
      card.append(reason);
    }

    if (item.next) {
      const next = createElement("div", "history-next");
      const nextLabel = createElement("span", "", "下一步");
      const nextText = createElement("p", "", item.next);
      next.append(nextLabel, nextText);
      card.append(next);
    }

    listItem.append(marker, card);
    return listItem;
  }

  function renderHistory() {
    const history = store.getHistory();
    const count = store.getCount();

    countElements.forEach(function (element) {
      element.textContent = store.formatCount(count);
    });

    if (history.length === 0) {
      list.hidden = true;
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;
    list.hidden = false;

    const fragment = document.createDocumentFragment();
    history.forEach(function (item) {
      fragment.appendChild(buildHistoryItem(item));
    });
    list.replaceChildren(fragment);
  }

  renderHistory();

  // 支持同浏览器多标签页时同步刷新。
  window.addEventListener("storage", function (event) {
    if (event.key === store.key) renderHistory();
  });

  window.addEventListener("juejie:store-updated", renderHistory);
})();
