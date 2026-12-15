(() => {
  "use strict";

  const ROOT_ID = "xst-root";
  const TRIGGER_WINDOW_MS = 900;
  const MAX_INPUT_CHARS = 4_000;

  let ui = null;
  let spaceTimestamps = [];
  let compositionActive = false;
  let pending = null;
  let nextRequestId = 0;
  let toastTimer = null;

  function createUi() {
    const root = document.createElement("div");
    root.id = ROOT_ID;
    root.innerHTML = `
      <div class="xst-toast" data-el="toast" data-kind="info" role="status" aria-live="polite" hidden></div>
      <section class="xst-panel" data-el="panel" role="dialog" aria-label="X 风格译文" hidden>
        <header class="xst-head">
          <div class="xst-head-title">
            <span data-el="title">X 风格英文</span>
            <span class="xst-badge">BYOK</span>
          </div>
          <button class="xst-icon-btn" type="button" data-action="close" aria-label="关闭">×</button>
        </header>
        <div class="xst-body">
          <div class="xst-loading" data-el="loading" hidden>
            <span class="xst-spinner" aria-hidden="true"></span>
            <span>正在翻译…</span>
          </div>
          <div data-el="content" hidden>
            <div class="xst-translation" data-el="translation"></div>
            <details class="xst-original" data-el="originalWrap" hidden>
              <summary>查看原文</summary>
              <div class="xst-original-text" data-el="original"></div>
            </details>
            <div class="xst-warnings" data-el="warnings" hidden></div>
          </div>
          <div class="xst-message" data-el="message" hidden></div>
        </div>
        <footer class="xst-foot" data-el="resultActions" hidden>
          <span class="xst-count" data-el="count"></span>
          <div class="xst-actions">
            <button class="xst-btn xst-btn-ghost" type="button" data-action="copy">复制</button>
            <button class="xst-btn xst-btn-primary" type="button" data-action="replace">替换输入框</button>
          </div>
        </footer>
        <footer class="xst-foot" data-el="errorActions" hidden>
          <div class="xst-actions">
            <button class="xst-btn xst-btn-ghost" type="button" data-action="close">关闭</button>
            <button class="xst-btn xst-btn-primary" type="button" data-action="options" data-el="optionsButton" hidden>打开设置</button>
          </div>
        </footer>
      </section>
    `;

    document.documentElement.appendChild(root);

    const els = {};
    root.querySelectorAll("[data-el]").forEach((el) => {
      els[el.getAttribute("data-el")] = el;
    });

    root.addEventListener("click", onUiClick);
    return { root, els };
  }

  function getUi() {
    if (!ui || !ui.root.isConnected) {
      ui = createUi();
    }
    return ui;
  }

  function resetPanelBody(els) {
    els.loading.hidden = true;
    els.content.hidden = true;
    els.message.hidden = true;
    els.resultActions.hidden = true;
    els.errorActions.hidden = true;
  }

  function showLoadingState() {
    const { els } = getUi();
    resetPanelBody(els);
    els.title.textContent = "X 风格英文";
    els.panel.hidden = false;
    els.loading.hidden = false;
  }

  function showResultState({ original, translated, warnings, charCount }) {
    const { els } = getUi();
    resetPanelBody(els);

    els.title.textContent = "X 风格英文";
    els.panel.hidden = false;
    els.content.hidden = false;
    els.resultActions.hidden = false;

    els.translation.textContent = translated;
    els.original.textContent = original;
    els.originalWrap.hidden = !original;
    els.originalWrap.open = false;

    els.warnings.hidden = !warnings.length;
    els.warnings.textContent = warnings.map((warning) => `• ${warning}`).join("\n");
    els.count.textContent = `${charCount} 字符`;
  }

  function showErrorState(message, { offerOptions = false } = {}) {
    const { els } = getUi();
    resetPanelBody(els);

    els.title.textContent = offerOptions ? "需要配置" : "翻译失败";
    els.panel.hidden = false;
    els.message.hidden = false;
    els.message.textContent = message;
    els.errorActions.hidden = false;
    els.optionsButton.hidden = !offerOptions;
  }

  function closePanel() {
    if (ui) {
      ui.els.panel.hidden = true;
    }
    pending = null;
  }

  function showToast(message, kind = "info") {
    const { els } = getUi();
    els.toast.textContent = message;
    els.toast.dataset.kind = kind;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 4_500);
  }

  function readEditor(editor) {
    return (editor.innerText || editor.textContent || "")
      .replace(/\r\n/g, "\n")
      .replace(/\u00a0/g, " ")
      .replace(/\u200b/g, "")
      .trimEnd();
  }

  function normalizeForCompare(text) {
    return (text || "")
      .replace(/\r\n/g, "\n")
      .replace(/\u00a0/g, " ")
      .replace(/\u200b/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .trim();
  }

  function textsMatch(actual, expected) {
    // Keep line breaks significant so a Draft.js replacement that squashes
    // paragraphs is detected and can fall back to the paste path.
    const normalize = (text) =>
      normalizeForCompare(text)
        .replace(/[ \t]+/g, " ")
        .replace(/\n{2,}/g, "\n");
    const a = normalize(actual);
    const b = normalize(expected);
    return a === b;
  }

  function findComposer(target) {
    const element =
      target instanceof Element
        ? target
        : document.activeElement instanceof Element
          ? document.activeElement
          : null;
    if (!element) return null;

    const editable = element.closest('[contenteditable="true"]');
    if (!editable) return null;

    const composer = editable.closest('[data-testid^="tweetTextarea_"]');
    return composer ? editable : null;
  }

  async function copyText(text) {
    if (!text) return false;

    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy copy path.
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "0";
      textarea.style.left = "-9999px";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      return copied;
    } catch {
      return false;
    }
  }

  function selectEditorContents(editor) {
    const selection = window.getSelection();
    if (!selection) return false;
    const range = document.createRange();
    range.selectNodeContents(editor);
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  }

  async function replaceEditorText(editor, text) {
    if (!editor || !editor.isConnected) return false;

    editor.focus({ preventScroll: true });
    selectEditorContents(editor);

    let inserted = false;
    try {
      inserted = document.execCommand("insertText", false, text);
    } catch {
      inserted = false;
    }

    await new Promise((resolve) => setTimeout(resolve, 0));
    if (inserted && textsMatch(readEditor(editor), text)) {
      return true;
    }

    // Try a paste event, which X's rich-text editor may handle more reliably.
    try {
      editor.focus({ preventScroll: true });
      selectEditorContents(editor);
      const dataTransfer = new DataTransfer();
      dataTransfer.setData("text/plain", text);
      editor.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData: dataTransfer,
          bubbles: true,
          cancelable: true
        })
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (textsMatch(readEditor(editor), text)) {
        return true;
      }
    } catch {
      // Fall back to copying the text for manual replacement.
    }

    return false;
  }

  async function translateEditor(editor) {
    if (pending) {
      showToast("正在翻译或预览中，请先处理当前卡片。");
      return;
    }

    const original = readEditor(editor).trim();
    if (!original) return;
    if (Array.from(original).length > MAX_INPUT_CHARS) {
      showToast(`内容过长，最多支持 ${MAX_INPUT_CHARS} 字符。`, "error");
      return;
    }

    const id = ++nextRequestId;
    pending = {
      id,
      editor,
      original,
      translated: "",
      warnings: []
    };

    showLoadingState();

    let response;
    try {
      response = await chrome.runtime.sendMessage({
        type: "TRANSLATE",
        text: original
      });
    } catch {
      if (!pending || pending.id !== id) return;
      pending = null;
      showErrorState("扩展连接失败，请刷新 X 页面后重试。");
      return;
    }

    if (!pending || pending.id !== id) return;

    if (!response?.ok) {
      const error = response?.error || {};
      pending = null;
      const offerOptions = [
        "not_configured",
        "invalid_provider",
        "invalid_key"
      ].includes(error.code);
      showErrorState(
        error.message || "翻译失败，请稍后重试。",
        { offerOptions }
      );
      return;
    }

    if (!editor.isConnected) {
      pending = null;
      showErrorState("输入框已关闭，译文未应用。");
      return;
    }

    if (
      normalizeForCompare(readEditor(editor)) !==
      normalizeForCompare(original)
    ) {
      pending = null;
      showErrorState("输入框内容已变化，译文未应用。请重新触发翻译。");
      return;
    }

    pending.translated = response.text;
    pending.warnings = Array.isArray(response.warnings)
      ? response.warnings
      : [];

    const charCount =
      typeof response.charCount === "number"
        ? response.charCount
        : Array.from(response.text).length;

    showResultState({
      original,
      translated: response.text,
      warnings: pending.warnings,
      charCount
    });
  }

  async function onUiClick(event) {
    const target =
      event.target instanceof Element
        ? event.target.closest("[data-action]")
        : null;
    if (!target) return;

    const action = target.getAttribute("data-action");

    if (action === "close") {
      closePanel();
      return;
    }

    if (action === "options") {
      closePanel();
      try {
        await chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
      } catch {
        showToast("无法打开设置页，请点击浏览器工具栏中的扩展图标。", "error");
      }
      return;
    }

    if (action === "copy") {
      if (pending?.translated) {
        const copied = await copyText(pending.translated);
        showToast(
          copied ? "已复制译文。" : "复制失败，请手动选中译文复制。",
          copied ? "success" : "error"
        );
      }
      return;
    }

    if (action === "replace") {
      if (!pending?.translated || !pending.editor) return;

      const { editor, translated } = pending;
      const replaced = await replaceEditorText(editor, translated);

      if (replaced) {
        closePanel();
        showToast("已替换为英文，发送前记得再检查一下。", "success");
      } else {
        const copied = await copyText(translated);
        showToast(
          copied
            ? "自动替换失败，已复制译文，请手动粘贴替换。"
            : "自动替换失败，请手动复制译文。",
          "error"
        );
      }
    }
  }

  function onKeyDown(event) {
    if (event.key === "Escape") {
      if (ui && !ui.els.panel.hidden) {
        closePanel();
        event.preventDefault();
        event.stopPropagation();
      }
      spaceTimestamps = [];
      return;
    }

    const isSpace = event.code === "Space" || event.key === " ";
    if (!isSpace) {
      spaceTimestamps = [];
      return;
    }

    if (
      event.repeat ||
      event.isComposing ||
      compositionActive ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    ) {
      spaceTimestamps = [];
      return;
    }

    const editor = findComposer(event.target);
    if (!editor) {
      spaceTimestamps = [];
      return;
    }

    const now = performance.now();
    spaceTimestamps = spaceTimestamps.filter(
      (timestamp) => now - timestamp <= TRIGGER_WINDOW_MS
    );
    spaceTimestamps.push(now);

    if (spaceTimestamps.length < 3) return;
    spaceTimestamps = [];

    if (!readEditor(editor).trim()) return;

    event.preventDefault();
    event.stopPropagation();
    translateEditor(editor);
  }

  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener(
    "compositionstart",
    () => {
      compositionActive = true;
      spaceTimestamps = [];
    },
    true
  );
  document.addEventListener(
    "compositionend",
    () => {
      compositionActive = false;
    },
    true
  );
  window.addEventListener("blur", () => {
    spaceTimestamps = [];
  });
})();
