(() => {
  "use strict";

  function isTextarea(editor) {
    return Boolean(editor) && editor.tagName === "TEXTAREA";
  }

  function isElement(value) {
    return Boolean(value) && typeof value.closest === "function";
  }

  function readEditor(editor) {
    const raw = isTextarea(editor)
      ? editor.value || ""
      : editor.innerText || editor.textContent || "";
    return raw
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

  function findComposer(target, activeElement) {
    const element = isElement(target)
      ? target
      : isElement(activeElement)
        ? activeElement
        : null;
    if (!element) return null;

    const editable = element.closest("textarea, [contenteditable]");
    if (!editable) return null;
    if (
      !isTextarea(editable) &&
      (editable.getAttribute("contenteditable") || "").toLowerCase() ===
        "false"
    ) {
      return null;
    }

    const composer = editable.closest(
      '[data-testid^="tweetTextarea_"], [data-composer]'
    );
    return composer ? editable : null;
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

  async function replaceTextareaText(editor, text) {
    if (!editor || !editor.isConnected) return false;

    editor.focus({ preventScroll: true });

    try {
      editor.select();
      const inserted = document.execCommand("insertText", false, text);
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (inserted && textsMatch(readEditor(editor), text)) {
        return true;
      }
    } catch {
      // Fall through to setting the value natively.
    }

    try {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value"
      )?.set;
      if (setter) {
        setter.call(editor, text);
      } else {
        editor.value = text;
      }
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      editor.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
      return textsMatch(readEditor(editor), text);
    } catch {
      return false;
    }
  }

  async function replaceEditorText(editor, text) {
    if (!editor || !editor.isConnected) return false;
    if (isTextarea(editor)) {
      return replaceTextareaText(editor, text);
    }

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

  globalThis.XSTComposer = {
    findComposer,
    readEditor,
    normalizeForCompare,
    textsMatch,
    replaceEditorText
  };
})();
