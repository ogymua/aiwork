/* =========================================================
   纠结终结所 · API Key 设置
   - 在页头右上角添加齿轮按钮
   - 通过原生 dialog 输入、保存、清除 DeepSeek API Key
   - Key 只写入当前浏览器的 localStorage
   ========================================================= */
(function () {
  "use strict";

  const FALLBACK_KEY = "juejie.deepseek.apiKey";
  let dialog = null;
  let input = null;
  let message = null;
  let revealButton = null;
  let settingsButton = null;

  function getKey() {
    if (window.JuejieAI) return window.JuejieAI.getApiKey();
    try {
      return (window.localStorage.getItem(FALLBACK_KEY) || "").trim();
    } catch (error) {
      return "";
    }
  }

  function saveKey(key) {
    if (window.JuejieAI) return window.JuejieAI.setApiKey(key);
    try {
      if (key) {
        window.localStorage.setItem(FALLBACK_KEY, key);
      } else {
        window.localStorage.removeItem(FALLBACK_KEY);
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  function updateButtonState() {
    if (!settingsButton) return;
    const hasKey = Boolean(getKey());
    settingsButton.classList.toggle("has-key", hasKey);
    settingsButton.setAttribute(
      "aria-label",
      hasKey ? "API Key 已配置，点击修改设置" : "设置 DeepSeek API Key"
    );
    settingsButton.title = hasKey ? "API Key 已配置" : "设置 DeepSeek API Key";
  }

  function setMessage(text, isError) {
    message.textContent = text;
    message.hidden = false;
    message.classList.toggle("is-error", Boolean(isError));
  }

  function clearMessage() {
    message.hidden = true;
    message.textContent = "";
    message.classList.remove("is-error");
  }

  function openSettings() {
    if (!dialog) return;
    document.body.classList.add("has-settings-open");
    input.value = getKey();
    input.type = "password";
    revealButton.textContent = "显示";
    clearMessage();
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    window.setTimeout(function () {
      input.focus();
      input.select();
    }, 30);
  }

  function closeSettings() {
    if (!dialog) return;
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
      document.body.classList.remove("has-settings-open");
    }
  }

  function buildButton() {
    const header = document.querySelector(".site-header");
    if (!header) return;

    settingsButton = document.createElement("button");
    settingsButton.type = "button";
    settingsButton.className = "settings-button";
    settingsButton.setAttribute("aria-label", "设置 DeepSeek API Key");
    settingsButton.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none">' +
      '<path d="M9.6 3.6h4.8l.7 2.2c.65.25 1.26.6 1.8 1.05l2.22-.8 2.4 4.16-1.7 1.63a7.4 7.4 0 0 1 0 2.14l1.7 1.63-2.4 4.16-2.22-.8a7.1 7.1 0 0 1-1.8 1.05l-.7 2.2H9.6l-.7-2.2a7.1 7.1 0 0 1-1.8-1.05l-2.22.8-2.4-4.16 1.7-1.63a7.4 7.4 0 0 1 0-2.14L2.48 10.2l2.4-4.16 2.22.8c.54-.45 1.15-.8 1.8-1.05l.7-2.2Z" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"/>' +
      '<circle cx="12" cy="12" r="2.65" stroke="currentColor" stroke-width="1.55"/>' +
      "</svg>";

    settingsButton.addEventListener("click", openSettings);
    header.appendChild(settingsButton);
    updateButtonState();
  }

  function buildDialog() {
    dialog = document.createElement("dialog");
    dialog.className = "settings-dialog";
    dialog.setAttribute("aria-labelledby", "settings-title");
    dialog.innerHTML =
      '<div class="settings-card">' +
      '  <button type="button" class="settings-close" aria-label="关闭设置">×</button>' +
      '  <p class="settings-eyebrow">SETTINGS</p>' +
      '  <h2 id="settings-title">连接你的 DeepSeek</h2>' +
      '  <p class="settings-desc">填入自己的 API Key，就能获得 AI 专属建议。留空则自动使用演示模式。</p>' +
      '  <label class="settings-label" for="settings-key">DeepSeek API Key</label>' +
      '  <div class="settings-input-row">' +
      '    <input id="settings-key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-...">' +
      '    <button type="button" class="settings-reveal">显示</button>' +
      "  </div>" +
      '  <div class="settings-actions">' +
      '    <button type="button" class="settings-save">保存 Key</button>' +
      '    <button type="button" class="settings-clear">清除 Key</button>' +
      "  </div>" +
      '  <p class="settings-message" role="status" hidden></p>' +
      '  <p class="settings-security">Key 只保存在当前浏览器 localStorage，提问时只会发送给 DeepSeek 官方接口。请使用自己的 Key，并在公共设备上及时清除。</p>' +
      '  <a class="settings-link" href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener noreferrer">去 DeepSeek 获取 API Key <span aria-hidden="true">↗</span></a>' +
      "</div>";

    document.body.appendChild(dialog);

    input = dialog.querySelector("#settings-key");
    message = dialog.querySelector(".settings-message");
    revealButton = dialog.querySelector(".settings-reveal");
    const saveButton = dialog.querySelector(".settings-save");
    const clearButton = dialog.querySelector(".settings-clear");
    const closeButton = dialog.querySelector(".settings-close");

    revealButton.addEventListener("click", function () {
      const isPassword = input.type === "password";
      input.type = isPassword ? "text" : "password";
      revealButton.textContent = isPassword ? "隐藏" : "显示";
    });

    saveButton.addEventListener("click", function () {
      const value = input.value.trim();
      if (!value) {
        setMessage("请先输入 API Key，或点击“清除 Key”使用演示模式。", true);
        input.focus();
        return;
      }
      const saved = saveKey(value);
      if (!saved) {
        setMessage("当前浏览器无法保存数据，请检查隐私模式或存储权限。", true);
        return;
      }
      updateButtonState();
      setMessage("已保存。现在可以关闭设置，开始向 AI 提问啦。", false);
    });

    clearButton.addEventListener("click", function () {
      saveKey("");
      input.value = "";
      updateButtonState();
      setMessage("API Key 已清除，之后会使用演示模式。", false);
      input.focus();
    });

    closeButton.addEventListener("click", closeSettings);

    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeSettings();
    });

    dialog.addEventListener("close", function () {
      document.body.classList.remove("has-settings-open");
      input.value = "";
      clearMessage();
    });
  }

  function init() {
    if (document.querySelector(".settings-dialog")) return;
    buildButton();
    buildDialog();
    updateButtonState();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
