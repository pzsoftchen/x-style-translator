(() => {
  "use strict";

  const { findComposer, findReplyContext, readEditor, normalizeForCompare, replaceEditorText } =
    globalThis.XSTComposer;
  const { computePanelPosition } = globalThis.XSTPanelPosition;

  const ROOT_ID = "xst-root";
  const TRIGGER_WINDOW_MS = 900;
  const MAX_INPUT_CHARS = 4_000;
  const PANEL_MARGIN = 12;
  const PANEL_GAP = 8;

  let ui = null;
  let spaceTimestamps = [];
  let compositionActive = false;
  let pending = null;
  let nextRequestId = 0;
  let toastTimer = null;
  let panelAnchor = null;
  let positionFrame = 0;

  function createUi() {
    const root = document.createElement("div");
    root.id = ROOT_ID;
    root.innerHTML = `
      <div class="xst-toast" data-el="toast" data-kind="info" role="status" aria-live="polite" hidden></div>
      <section class="xst-panel" data-el="panel" role="dialog" aria-label="X Style Translation" hidden>
        <header class="xst-head">
          <div class="xst-head-title">
            <span data-el="title">X Style English</span>
            <span class="xst-badge">BYOK</span>
          </div>
          <button class="xst-icon-btn" type="button" data-action="close" aria-label="Close">×</button>
        </header>
        <div class="xst-body">
          <div class="xst-loading" data-el="loading" hidden>
            <span class="xst-spinner" aria-hidden="true"></span>
            <span data-el="loadingText">Translating…</span>
          </div>
          <div data-el="content" hidden>
            <div class="xst-translation" data-el="translation"></div>
            <details class="xst-original" data-el="originalWrap" hidden>
              <summary>View original</summary>
              <div class="xst-original-text" data-el="original"></div>
            </details>
            <div class="xst-warnings" data-el="warnings" hidden></div>
          </div>
          <div class="xst-message" data-el="message" hidden></div>
          <div class="xst-replies" data-el="replyOptions" hidden></div>
        </div>
        <footer class="xst-foot" data-el="resultActions" hidden>
          <span class="xst-count" data-el="count"></span>
          <div class="xst-actions">
            <button class="xst-btn xst-btn-ghost" type="button" data-action="regenerate-translation">Regenerate</button>
            <button class="xst-btn xst-btn-ghost" type="button" data-action="copy">Copy</button>
            <button class="xst-btn xst-btn-primary" type="button" data-action="replace">Replace</button>
          </div>
        </footer>
        <footer class="xst-foot" data-el="replyActions" hidden>
          <div class="xst-actions">
            <button class="xst-btn xst-btn-ghost" type="button" data-action="regenerate-replies">Regenerate</button>
          </div>
        </footer>
        <footer class="xst-foot" data-el="errorActions" hidden>
          <div class="xst-actions">
            <button class="xst-btn xst-btn-ghost" type="button" data-action="close">Close</button>
            <button class="xst-btn xst-btn-primary" type="button" data-action="options" data-el="optionsButton" hidden>Open settings</button>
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

  function getAnchorElement(anchor) {
    if (!anchor || !anchor.isConnected) return null;
    if (typeof anchor.closest === "function") {
      return (
        anchor.closest('[data-composer], [data-testid^="tweetTextarea_"]') ||
        anchor
      );
    }
    return anchor;
  }

  function positionPanel() {
    if (!ui) return;
    const panel = ui.els.panel;
    if (panel.hidden) return;

    const anchor = getAnchorElement(panelAnchor);
    const rect = anchor ? anchor.getBoundingClientRect() : null;
    const position = rect
      ? computePanelPosition({
          editorRect: rect,
          panelWidth: panel.offsetWidth,
          panelHeight: panel.offsetHeight,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          margin: PANEL_MARGIN,
          gap: PANEL_GAP
        })
      : null;

    if (!position) {
      panel.style.left = "";
      panel.style.top = "";
      panel.style.right = "";
      panel.style.bottom = "";
      return;
    }

    panel.style.left = `${position.left}px`;
    panel.style.top = `${position.top}px`;
    panel.style.right = "auto";
    panel.style.bottom = "auto";
  }

  function schedulePanelPosition() {
    if (!ui || ui.els.panel.hidden || positionFrame) return;
    positionFrame = requestAnimationFrame(() => {
      positionFrame = 0;
      positionPanel();
    });
  }

  function resetPanelBody(els) {
    els.loading.hidden = true;
    els.content.hidden = true;
    els.message.hidden = true;
    els.replyOptions.hidden = true;
    els.replyOptions.textContent = "";
    els.resultActions.hidden = true;
    els.replyActions.hidden = true;
    els.errorActions.hidden = true;
  }

  function showLoadingState(editor, replyMode = false) {
    if (editor) panelAnchor = editor;
    const { els } = getUi();
    resetPanelBody(els);
    els.title.textContent = replyMode ? "Reply suggestions" : "X Style English";
    els.panel.hidden = false;
    els.loading.hidden = false;
    els.loadingText.textContent = replyMode ? "Generating replies…" : "Translating…";
    positionPanel();
  }

  function renderReplyOptions(container, options) {
    container.textContent = "";
    options.forEach((option, index) => {
      const card = document.createElement("div");
      card.className = "xst-reply-option";

      const head = document.createElement("div");
      head.className = "xst-reply-head";

      const style = document.createElement("span");
      style.className = "xst-reply-style";
      style.textContent = option.language
        ? `${option.style || "Reply"} · ${option.language}`
        : option.style || "Reply";
      head.appendChild(style);
      card.appendChild(head);

      const text = document.createElement("div");
      text.className = "xst-reply-text";
      text.textContent = option.text;
      card.appendChild(text);

      if (Array.isArray(option.warnings) && option.warnings.length) {
        const warnings = document.createElement("div");
        warnings.className = "xst-warnings";
        warnings.textContent = option.warnings
          .map((warning) => `• ${warning}`)
          .join("\n");
        card.appendChild(warnings);
      }

      const meta = document.createElement("div");
      meta.className = "xst-reply-meta";

      const count = document.createElement("span");
      count.className = "xst-count";
      count.textContent = `${option.charCount} chars`;

      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = "xst-btn xst-btn-ghost";
      copyButton.dataset.action = "copy-reply";
      copyButton.dataset.index = String(index);
      copyButton.textContent = "Copy";

      const useButton = document.createElement("button");
      useButton.type = "button";
      useButton.className = "xst-btn xst-btn-primary";
      useButton.dataset.action = "use-reply";
      useButton.dataset.index = String(index);
      useButton.textContent = "Use";

      meta.append(count, copyButton, useButton);
      card.appendChild(meta);
      container.appendChild(card);
    });
  }

  function showReplyOptionsState(options) {
    const { els } = getUi();
    resetPanelBody(els);
    els.title.textContent = "Reply suggestions";
    els.panel.hidden = false;
    els.replyOptions.hidden = false;
    els.replyActions.hidden = false;
    renderReplyOptions(els.replyOptions, options);
    positionPanel();
  }

  function showResultState({ original, translated, warnings, charCount }) {
    const { els } = getUi();
    resetPanelBody(els);

    els.title.textContent = "X Style English";
    els.panel.hidden = false;
    els.content.hidden = false;
    els.resultActions.hidden = false;

    els.translation.textContent = translated;
    els.original.textContent = original;
    els.originalWrap.hidden = !original;
    els.originalWrap.open = false;

    els.warnings.hidden = !warnings.length;
    els.warnings.textContent = warnings.map((warning) => `• ${warning}`).join("\n");
    els.count.textContent = `${charCount} chars`;
    positionPanel();
  }

  function showErrorState(message, { offerOptions = false, replyMode = false } = {}) {
    const { els } = getUi();
    resetPanelBody(els);

    els.title.textContent = offerOptions
      ? "Setup required"
      : replyMode
        ? "Reply generation failed"
        : "Translation failed";
    els.panel.hidden = false;
    els.message.hidden = false;
    els.message.textContent = message;
    els.errorActions.hidden = false;
    els.optionsButton.hidden = !offerOptions;
    positionPanel();
  }

  function closePanel() {
    if (ui) {
      ui.els.panel.hidden = true;
    }
    pending = null;
    panelAnchor = null;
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

  async function translateEditor(
    editor,
    replyContext = null,
    { previousTranslation = "" } = {}
  ) {
    if (pending) {
      showToast("Still translating or previewing. Handle the current card first.");
      return;
    }

    const original = readEditor(editor).trim();
    const replyMode = Boolean(replyContext && replyContext.text);
    if (!replyMode && !original) return;
    if (Array.from(original).length > MAX_INPUT_CHARS) {
      showToast(`Content is too long. Maximum ${MAX_INPUT_CHARS} characters.`, "error");
      return;
    }

    const id = ++nextRequestId;
    pending = {
      id,
      editor,
      original,
      translated: "",
      warnings: [],
      options: [],
      replyContext: replyMode ? replyContext : null,
      replyMode
    };

    showLoadingState(editor, replyMode);

    let response;
    try {
      const message = replyMode
        ? {
            type: "SUGGEST_REPLIES",
            originalPost: replyContext.text,
            originalAuthor: replyContext.author || "",
            threadContext: Array.isArray(replyContext.thread)
              ? replyContext.thread
              : [],
            draft: original
          }
        : {
            type: "TRANSLATE",
            text: original,
            previousTranslation
          };
      response = await chrome.runtime.sendMessage(message);
    } catch {
      if (!pending || pending.id !== id) return;
      pending = null;
      showErrorState("Extension connection failed. Refresh the X page and try again.", { replyMode });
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
        error.message ||
          (replyMode
            ? "Failed to generate replies. Please try again later."
            : "Translation failed. Please try again later."),
        { offerOptions, replyMode }
      );
      return;
    }

    if (!editor.isConnected) {
      pending = null;
      showErrorState("The composer closed. The result was not applied.", { replyMode });
      return;
    }

    if (
      normalizeForCompare(readEditor(editor)) !==
      normalizeForCompare(original)
    ) {
      pending = null;
      showErrorState("Composer content changed. The result was not applied. Trigger again.", {
        replyMode
      });
      return;
    }

    if (replyMode) {
      const options = Array.isArray(response.options) ? response.options : [];
      if (!options.length) {
        pending = null;
        showErrorState("The model did not return usable reply suggestions. Try again or choose another model.", {
          replyMode: true
        });
        return;
      }
      pending.options = options;
      showReplyOptionsState(options);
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

    if (action === "regenerate-replies") {
      if (!pending?.replyContext || !pending?.editor) return;
      const { editor, replyContext } = pending;
      pending = null;
      translateEditor(editor, replyContext);
      return;
    }

    if (action === "close") {
      closePanel();
      return;
    }

    if (action === "options") {
      closePanel();
      try {
        await chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
      } catch {
        showToast("Could not open settings. Click the extension icon in the browser toolbar.", "error");
      }
      return;
    }

    if (action === "regenerate-translation") {
      if (!pending?.editor || !pending?.translated) return;
      const { editor, translated } = pending;
      if (!readEditor(editor).trim()) {
        showToast("There is no text to translate in the composer.", "error");
        return;
      }
      pending = null;
      translateEditor(editor, null, { previousTranslation: translated });
      return;
    }

    if (action === "copy-reply") {
      const index = Number(target.getAttribute("data-index"));
      const option = pending?.options?.[index];
      if (!option?.text) return;
      const copied = await copyText(option.text);
      showToast(
        copied ? "Copied reply." : "Copy failed. Select the reply and copy it manually.",
        copied ? "success" : "error"
      );
      return;
    }

    if (action === "use-reply") {
      const index = Number(target.getAttribute("data-index"));
      const option = pending?.options?.[index];
      if (!option?.text || !pending?.editor) return;

      const { editor } = pending;
      const replaced = await replaceEditorText(editor, option.text);

      if (replaced) {
        closePanel();
        showToast("Replaced. Review it before posting.", "success");
      } else {
        const copied = await copyText(option.text);
        showToast(
          copied
            ? "Auto-replace failed. Reply copied. Paste it manually."
            : "Auto-replace failed. Copy the reply manually.",
          "error"
        );
      }
      return;
    }

    if (action === "copy") {
      if (pending?.translated) {
        const copied = await copyText(pending.translated);
        showToast(
          copied ? "Copied translation." : "Copy failed. Select the translation and copy it manually.",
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
        showToast("Replaced. Review it before posting.", "success");
      } else {
        const copied = await copyText(translated);
        showToast(
          copied
            ? "Auto-replace failed. Translation copied. Paste it manually."
            : "Auto-replace failed. Copy the translation manually.",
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

    const editor = findComposer(event.target, document.activeElement);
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

    const draft = readEditor(editor).trim();
    const inDialog =
      typeof editor.closest === "function" &&
      Boolean(editor.closest('[role="dialog"]'));
    const includePreviousPosts =
      !inDialog &&
      typeof location !== "undefined" &&
      /\/status\//.test(location.pathname || "");
    const replyContext = findReplyContext(editor, { includePreviousPosts });
    if (!draft && !replyContext) return;

    event.preventDefault();
    event.stopPropagation();
    translateEditor(editor, replyContext);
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
  window.addEventListener("scroll", schedulePanelPosition, true);
  window.addEventListener("resize", schedulePanelPosition);
})();
