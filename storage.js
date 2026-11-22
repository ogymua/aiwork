/* =========================================================
   纠结终结所 · 本地数据层
   - 统一管理「已终结 XX 次纠结」计数和历史记录
   - 只使用 localStorage，不上传任何个人数据
   - 所有页面都引入本文件，因此计数器会自动出现
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "juejie.dopamine.store.v1";
  const MAX_HISTORY = 100;

  const CATEGORY_LABELS = {
    general: "自由提问",
    eat: "吃什么",
    wear: "穿什么",
    play: "去哪玩",
    buy: "买哪个",
    reply: "怎么回复",
    gift: "送什么礼物",
    attend: "要不要去",
  };

  let memoryStore = {
    count: 0,
    history: [],
  };

  function emptyStore() {
    return { count: 0, history: [] };
  }

  function normalizeStore(value) {
    if (!value || typeof value !== "object") return emptyStore();

    const numericCount = Number(value.count);
    const count = Number.isFinite(numericCount) ? Math.max(0, Math.floor(numericCount)) : 0;

    const history = Array.isArray(value.history)
      ? value.history
          .filter(function (item) {
            return item && typeof item.question === "string" && typeof item.decision === "string";
          })
          .slice(0, MAX_HISTORY)
          .map(function (item) {
            return {
              id: String(item.id || ""),
              question: item.question,
              decision: item.decision,
              reason: typeof item.reason === "string" ? item.reason : "",
              next: typeof item.next === "string" ? item.next : "",
              category: typeof item.category === "string" ? item.category : "general",
              categoryLabel:
                typeof item.categoryLabel === "string" && item.categoryLabel
                  ? item.categoryLabel
                  : CATEGORY_LABELS[item.category] || "自由提问",
              createdAt:
                typeof item.createdAt === "string" && !Number.isNaN(Date.parse(item.createdAt))
                  ? item.createdAt
                  : new Date().toISOString(),
            };
          })
      : [];

    return { count: count, history: history };
  }

  function cloneStore(store) {
    return {
      count: store.count,
      history: store.history.map(function (item) {
        return { ...item };
      }),
    };
  }

  function readStore() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        memoryStore = normalizeStore(JSON.parse(raw));
      }
    } catch (error) {
      // localStorage 不可用或内容损坏时，保留当前会话中的内存数据。
    }
    return cloneStore(memoryStore);
  }

  function writeStore(store) {
    memoryStore = cloneStore(store);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryStore));
    } catch (error) {
      // 无痕模式或空间不足时，至少让当前页面内的计数器继续工作。
    }
  }

  function formatCount(value) {
    return Math.max(0, Number(value) || 0).toLocaleString("zh-CN");
  }

  function refreshTextNodes(store) {
    document.querySelectorAll("[data-counter-value], [data-total-count]").forEach(function (element) {
      element.textContent = formatCount(store.count);
    });
  }

  let lastRenderedCount = null;

  function canShowFloatingCounter() {
    const pathname = window.location.pathname;
    const segments = pathname.split("/").filter(Boolean);
    return !segments.includes("pages") && !pathname.endsWith("history.html");
  }

  function ensureCounter() {
    if (!canShowFloatingCounter()) return null;

    let counter = document.querySelector("[data-decision-counter]");
    if (counter) return counter;

    counter = document.createElement("a");
    counter.className = "decision-counter";
    counter.href = "history.html";
    counter.setAttribute("data-decision-counter", "");
    counter.setAttribute("aria-label", "已为你终结的纠结次数，查看历史记录");
    counter.setAttribute("aria-live", "polite");
    counter.innerHTML =
      '<span class="decision-counter-icon" aria-hidden="true">✦</span>' +
      '<span class="decision-counter-text">已为你终结 <strong data-counter-value>0</strong> 次纠结</span>' +
      '<span class="decision-counter-arrow" aria-hidden="true">↗</span>';

    document.body.appendChild(counter);
    return counter;
  }

  function render(store) {
    const counter = ensureCounter();
    refreshTextNodes(store);

    if (counter && lastRenderedCount !== null && lastRenderedCount !== store.count) {
      counter.classList.remove("is-bumping");
      // 强制重排，让连续增加时动画可以重新播放。
      void counter.offsetWidth;
      counter.classList.add("is-bumping");
      window.setTimeout(function () {
        counter.classList.remove("is-bumping");
      }, 700);
    }

    lastRenderedCount = store.count;
  }

  function notify(store) {
    window.dispatchEvent(
      new CustomEvent("juejie:store-updated", {
        detail: cloneStore(store),
      })
    );
  }

  function init() {
    const store = readStore();
    render(store);
  }

  function addDecision(input) {
    const store = readStore();
    const question = typeof input.question === "string" ? input.question.trim() : "";
    const decision = typeof input.decision === "string" ? input.decision.trim() : "";

    if (!question || !decision) return store.count;

    const category = typeof input.category === "string" ? input.category : "general";
    const createdAt = new Date().toISOString();

    store.history.unshift({
      id: createdAt + "-" + Math.random().toString(36).slice(2, 8),
      question: question,
      decision: decision,
      reason: typeof input.reason === "string" ? input.reason.trim() : "",
      next: typeof input.next === "string" ? input.next.trim() : "",
      category: category,
      categoryLabel: CATEGORY_LABELS[category] || "自由提问",
      createdAt: createdAt,
    });

    store.history = store.history.slice(0, MAX_HISTORY);
    store.count += 1;

    writeStore(store);
    render(store);
    notify(store);
    return store.count;
  }

  function getCount() {
    return readStore().count;
  }

  function getHistory() {
    return readStore().history;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  window.addEventListener("juejie:store-updated", function (event) {
    render(event.detail || readStore());
  });

  window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY) {
      render(readStore());
    }
  });

  window.JuejieStore = {
    key: STORAGE_KEY,
    labels: { ...CATEGORY_LABELS },
    addDecision: addDecision,
    getCount: getCount,
    getHistory: getHistory,
    formatCount: formatCount,
  };
})();
