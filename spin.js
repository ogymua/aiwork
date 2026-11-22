/* =========================================================
   命运转盘
   - 用户输入 2-8 个选项
   - Canvas 绘制柔和渐变转盘，CSS 负责旋转动画
   - 结果完全随机，不写入 AI 历史记录
   ========================================================= */
(function () {
  "use strict";

  document.querySelectorAll("[data-year]").forEach(function (element) {
    element.textContent = String(new Date().getFullYear());
  });

  const textarea = document.querySelector("#spin-options");
  const canvas = document.querySelector("[data-spin-canvas]");
  const spinButton = document.querySelector("[data-spin-button]");
  const spinButtonLabel = spinButton ? spinButton.querySelector(".spin-button-label") : null;
  const againButton = document.querySelector("[data-spin-again]");
  const countLabel = document.querySelector("[data-spin-count]");
  const resultCard = document.querySelector("[data-spin-result]");
  const resultText = document.querySelector("[data-spin-result-text]");
  const stage = document.querySelector("[data-spin-stage]");
  const errorBox = document.querySelector("[data-spin-error]");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!textarea || !canvas || !spinButton || !resultCard || !resultText) return;

  const context = canvas.getContext("2d");
  const colors = ["#ffb5ca", "#ffe3a0", "#d9f2b7", "#b5ead5", "#c5dcff", "#dcc9ff", "#ffd1bb", "#f3d4e8"];
  let rotation = 0;
  let spinning = false;
  let currentOptions = [];

  function parseOptions() {
    return textarea.value
      .split(/\r?\n/)
      .map(function (line) {
        return line.trim();
      })
      .filter(Boolean);
  }

  function updateCount() {
    const options = parseOptions();
    if (countLabel) {
      countLabel.textContent = options.length + " 个选项";
      countLabel.classList.toggle("is-warning", options.length < 2 || options.length > 8);
    }
    return options;
  }

  function truncateLabel(text) {
    return Array.from(text).length > 8 ? Array.from(text).slice(0, 8).join("") + "…" : text;
  }

  function drawWheel(options) {
    const size = canvas.width;
    const center = size / 2;
    const radius = center - 10;
    const arc = (Math.PI * 2) / options.length;
    const fontSize = options.length > 6 ? 30 : 34;

    context.clearRect(0, 0, size, size);

    options.forEach(function (option, index) {
      const start = -Math.PI / 2 + index * arc;
      const end = start + arc;

      context.beginPath();
      context.moveTo(center, center);
      context.arc(center, center, radius, start, end);
      context.closePath();
      context.fillStyle = colors[index % colors.length];
      context.fill();
      context.strokeStyle = "rgba(255, 253, 245, 0.72)";
      context.lineWidth = 5;
      context.stroke();

      context.save();
      context.translate(center, center);
      context.rotate(start + arc / 2);
      context.textAlign = "right";
      context.textBaseline = "middle";
      context.fillStyle = "#5d4352";
      context.font = "700 " + fontSize + "px 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";
      context.fillText(truncateLabel(option), radius - 48, 0);
      context.restore();
    });

    // 中间留一个奶油色圆，让 HTML 的“天意”圆片更自然地落在中心。
    context.beginPath();
    context.arc(center, center, 112, 0, Math.PI * 2);
    context.fillStyle = "#fffdf5";
    context.fill();

    canvas.setAttribute(
      "aria-label",
      "命运转盘，包含 " + options.length + " 个选项：" + options.join("、")
    );
  }

  function resetWheel() {
    if (spinning) return;
    const options = updateCount();
    resultCard.hidden = true;
    hideError();

    if (options.length >= 2 && options.length <= 8) {
      currentOptions = options;
      drawWheel(options);
      if (rotation !== 0) {
        rotation = 0;
        canvas.style.transition = "none";
        canvas.style.transform = "rotate(0rad)";
      }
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

  function randomFraction() {
    if (window.crypto && window.crypto.getRandomValues) {
      const values = new Uint32Array(1);
      window.crypto.getRandomValues(values);
      return values[0] / 4294967296;
    }
    return Math.random();
  }

  function setSpinning(value) {
    spinning = value;
    spinButton.disabled = value;
    textarea.disabled = value;
    if (spinButtonLabel) {
      spinButtonLabel.textContent = value ? "命运正在旋转…" : "把选择交给天意";
    }
  }

  function spin() {
    if (spinning) return;

    const options = parseOptions();
    updateCount();

    if (options.length < 2) {
      showError("至少写 2 个选项，命运才有的选。");
      textarea.focus();
      return;
    }

    if (options.length > 8) {
      showError("最多写 8 个选项，太多的话天意也会选择困难。");
      return;
    }

    hideError();
    resultCard.hidden = true;
    setSpinning(true);

    currentOptions = options;
    drawWheel(options);

    const winnerIndex = Math.floor(randomFraction() * options.length);
    const arc = (Math.PI * 2) / options.length;
    const jitter = (randomFraction() - 0.5) * arc * 0.52;
    const currentMod = ((rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const desiredMod =
      ((-(winnerIndex + 0.5) * arc + jitter) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const delta = (desiredMod - currentMod + Math.PI * 2) % (Math.PI * 2);

    rotation += Math.PI * 2 * 6 + delta;

    canvas.style.transition = prefersReducedMotion
      ? "transform 180ms ease-out"
      : "transform 4.2s cubic-bezier(0.12, 0.72, 0.12, 1)";
    canvas.style.transform = "rotate(" + rotation + "rad)";

    let finished = false;

    function finishSpin() {
      if (finished) return;
      finished = true;
      setSpinning(false);
      resultText.textContent = options[winnerIndex];
      resultCard.hidden = false;
      stage.classList.remove("is-celebrating");
      void stage.offsetWidth;
      stage.classList.add("is-celebrating");
    }

    canvas.addEventListener("transitionend", finishSpin, { once: true });
    window.setTimeout(finishSpin, prefersReducedMotion ? 350 : 4500);
  }

  textarea.addEventListener("input", resetWheel);
  spinButton.addEventListener("click", spin);
  if (againButton) {
    againButton.addEventListener("click", spin);
  }

  currentOptions = updateCount();
  drawWheel(currentOptions);
})();
