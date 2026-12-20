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

  const TWEET_TEXT_SELECTOR =
    '[data-testid="tweetText"], div[dir="auto"].whitespace-pre-wrap';

  function readNodeText(node) {
    return String(node?.innerText || node?.textContent || "").trim();
  }

  function getNodeAttr(node, name) {
    return typeof node?.getAttribute === "function"
      ? node.getAttribute(name)
      : null;
  }

  function extractAuthor(node, scope) {
    let container = null;
    if (typeof node?.closest === "function") {
      container = node.closest("article");
    }
    if (!container) container = scope;

    let displayName = "";
    let handle = "";
    if (container && typeof container.querySelector === "function") {
      const userName = container.querySelector('[data-testid="User-Name"]');
      if (userName) {
        const text = readNodeText(userName);
        const match = text.match(/@([A-Za-z0-9_]{1,15})/);
        if (match) {
          handle = match[1];
          displayName = text
            .replace(match[0], "")
            .replace(/\s*·.*$/, "")
            .replace(/\s+/g, " ")
            .trim();
        } else {
          displayName = text;
        }
      }
    }

    if (
      !handle &&
      container &&
      typeof container.querySelectorAll === "function"
    ) {
      const anchors = container.querySelectorAll("a[href]") || [];
      for (const anchor of anchors) {
        const href = getNodeAttr(anchor, "href") || "";
        const match = href.match(/^\/([A-Za-z0-9_]{1,15})$/);
        if (!match) continue;
        handle = match[1];
        const anchorText = readNodeText(anchor).replace(/^@.*$/, "").trim();
        if (anchorText) displayName = displayName || anchorText;
        break;
      }
    }

    if (displayName && handle) return `${displayName} (@${handle})`;
    if (handle) return `@${handle}`;
    return displayName || null;
  }

  function collectPosts(root, editor, inputRoot) {
    if (!root || typeof root.querySelectorAll !== "function") return [];
    const nodes = root.querySelectorAll(TWEET_TEXT_SELECTOR) || [];
    const posts = [];
    for (const node of nodes) {
      if (!node || node === editor) continue;
      if (typeof editor.contains === "function" && editor.contains(node)) {
        continue;
      }
      if (
        inputRoot &&
        typeof inputRoot.contains === "function" &&
        inputRoot.contains(node)
      ) {
        continue;
      }
      const text = readNodeText(node);
      if (!text) continue;
      posts.push({ text, author: extractAuthor(node, root) });
    }
    return posts;
  }

  function collectPreviousThreadPosts(scope, editor) {
    const posts = [];
    if (!scope || typeof scope !== "object") return posts;
    let current = scope;
    for (let depth = 0; depth < 3 && current; depth += 1) {
      let sibling = current.previousElementSibling || null;
      while (sibling && posts.length < 4) {
        const siblingPosts = collectPosts(sibling, editor, null);
        for (const post of siblingPosts) posts.push(post);
        sibling = sibling.previousElementSibling || null;
      }
      if (posts.length >= 4) break;
      const parent = current.parentElement || null;
      if (!parent || parent.tagName === "MAIN" || parent.tagName === "BODY") {
        break;
      }
      current = parent;
    }
    return posts.reverse();
  }

  function findReplyContext(editor, options = {}) {
    if (!isElement(editor)) return null;

    const scope =
      editor.closest("article") || editor.closest('[role="dialog"]');
    if (!scope || typeof scope.querySelectorAll !== "function") return null;

    const inputRoot = editor.parentElement || null;
    const posts = collectPosts(scope, editor, inputRoot);
    if (!posts.length) return null;

    const direct = posts[0];
    const thread = [];
    if (options && options.includePreviousPosts) {
      thread.push(...collectPreviousThreadPosts(scope, editor));
    }
    for (const post of posts.slice(1)) thread.push(post);

    return {
      text: direct.text,
      author: direct.author || null,
      thread
    };
  }

  function selectEditorContents(editor) {    const selection = window.getSelection();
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
    findReplyContext,
    readEditor,
    normalizeForCompare,
    textsMatch,
    replaceEditorText
  };
})();
