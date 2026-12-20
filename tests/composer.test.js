import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

class FakeElement {
  constructor(tagName, attrs = {}, parent = null) {
    this.tagName = tagName.toUpperCase();
    this.attrs = attrs;
    this.parentElement = parent;
    this.isConnected = true;
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name)
      ? this.attrs[name]
      : null;
  }

  closest(selector) {
    const selectors = selector.split(",").map((part) => part.trim());
    let node = this;
    while (node) {
      if (selectors.some((sel) => matchesSelector(node, sel))) return node;
      node = node.parentElement || null;
    }
    return null;
  }
}

class FakeTextArea extends FakeElement {
  constructor(attrs = {}, parent = null) {
    super("textarea", attrs, parent);
    this._value = attrs.value || "";
    this.events = [];
  }

  get value() {
    return this._value;
  }

  set value(next) {
    this._value = String(next);
  }

  focus() {}
  select() {
    this.selected = true;
  }

  dispatchEvent(event) {
    this.events.push(event.type);
    return true;
  }
}

class FakeEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.bubbles = Boolean(init.bubbles);
  }
}

function matchesSelector(node, selector) {
  if (selector === "textarea") return node.tagName === "TEXTAREA";
  const match = selector.match(/^\[([a-z0-9-]+)(?:(\^?=)"([^"]*)")?\]$/i);
  if (!match) return false;
  const [, name, operator, value] = match;
  const actual = node.getAttribute(name);
  if (actual === null) return false;
  if (!operator) return true;
  if (operator === "=") return actual === value;
  if (operator === "^=") return actual.startsWith(value);
  return false;
}

function loadComposer() {
  const source = readFileSync(
    new URL("../src/lib/composer.js", import.meta.url),
    "utf8"
  );
  const context = {
    HTMLTextAreaElement: FakeTextArea,
    Event: FakeEvent,
    document: { execCommand: () => false },
    setTimeout
  };
  context.globalThis = context;
  vm.runInNewContext(source, context);
  return context.XSTComposer;
}

test("findComposer matches the new X textarea inside data-composer", () => {
  const composer = new FakeElement("div", { "data-composer": "v1" });
  const textarea = new FakeTextArea({ "aria-multiline": "true" }, composer);
  assert.equal(loadComposer().findComposer(textarea, textarea), textarea);
});

test("findComposer still matches the legacy tweetTextarea contenteditable", () => {
  const wrapper = new FakeElement("div", { "data-testid": "tweetTextarea_0" });
  const editable = new FakeElement("div", { contenteditable: "true" }, wrapper);
  assert.equal(loadComposer().findComposer(editable, editable), editable);
});

test("findComposer ignores textareas outside an X composer", () => {
  const textarea = new FakeTextArea({ "aria-label": "search" });
  assert.equal(loadComposer().findComposer(textarea, textarea), null);
});

test("findComposer ignores non-editable content inside a composer", () => {
  const composer = new FakeElement("div", { "data-composer": "v1" });
  const editable = new FakeElement(
    "div",
    { contenteditable: "false" },
    composer
  );
  assert.equal(loadComposer().findComposer(editable, editable), null);
});

test("readEditor reads the textarea value", () => {
  const textarea = new FakeTextArea({ value: "hello\r\nworld\u00a0" });
  assert.equal(loadComposer().readEditor(textarea), "hello\nworld");
});

test("readEditor keeps reading legacy contenteditable text", () => {
  const editable = { tagName: "DIV", innerText: " 你好 " };
  assert.equal(loadComposer().readEditor(editable), " 你好");
});

test("replaceEditorText updates a textarea through the native value setter", async () => {
  const composer = new FakeElement("div", { "data-composer": "v1" });
  const textarea = new FakeTextArea({}, composer);
  const composerApi = loadComposer();

  const replaced = await composerApi.replaceEditorText(textarea, "Hello from X");

  assert.equal(replaced, true);
  assert.equal(textarea.value, "Hello from X");
  assert.ok(textarea.events.includes("input"));
});

test("findReplyContext reads the original post from the reply article", () => {
  const tweetText = {
    innerText: "Original post text",
    closest: () => null
  };
  const scope = {
    querySelectorAll: () => [tweetText]
  };
  const editor = {
    closest: (selector) => (selector === "article" ? scope : null)
  };
  assert.deepEqual(
    JSON.parse(JSON.stringify(loadComposer().findReplyContext(editor))),
    { text: "Original post text", author: null, thread: [] }
  );
});

test("findReplyContext falls back to a dialog and skips composer content", () => {
  const draftNode = { innerText: "draft" };
  const tweetText = {
    innerText: "Post in modal",
    closest: (selector) => (selector === "[data-composer]" ? {} : null)
  };
  const field = {
    contains: (node) => node === draftNode
  };
  const scope = {
    querySelectorAll: () => [draftNode, tweetText]
  };
  const editor = {
    parentElement: field,
    contains: () => false,
    closest: (selector) =>
      selector === "article" ? null : selector === '[role="dialog"]' ? scope : null
  };
  assert.deepEqual(
    JSON.parse(JSON.stringify(loadComposer().findReplyContext(editor))),
    { text: "Post in modal", author: null, thread: [] }
  );
});

test("findReplyContext returns null outside a reply context", () => {
  const editor = { closest: () => null };
  assert.equal(loadComposer().findReplyContext(editor), null);
});

test("findReplyContext extracts the original author when present", () => {
  const userName = { innerText: "Matt\n@matt_makes\n· 2h" };
  const tweetText = {
    innerText: "three taps of Space to get natural English, i like that trigger",
    closest: () => null
  };
  const scope = {
    querySelectorAll: () => [tweetText],
    querySelector: (selector) =>
      selector === '[data-testid="User-Name"]' ? userName : null
  };
  const editor = {
    closest: (selector) => (selector === "article" ? scope : null)
  };
  assert.deepEqual(
    JSON.parse(JSON.stringify(loadComposer().findReplyContext(editor))),
    {
      text: "three taps of Space to get natural English, i like that trigger",
      author: "Matt (@matt_makes)",
      thread: []
    }
  );
});

test("findReplyContext includes earlier thread posts when requested", () => {
  const parentName = { innerText: "Alex\n@alex" };
  const parentText = {
    innerText: "I built X Style Translator, an open-source Chrome extension for X.",
    closest: () => null
  };
  const parentScope = {
    querySelectorAll: () => [parentText],
    querySelector: (selector) =>
      selector === '[data-testid="User-Name"]' ? parentName : null
  };
  const directName = { innerText: "Matt\n@matt_makes" };
  const directText = {
    innerText: "three taps of Space to get natural English, i like that trigger",
    closest: () => null
  };
  const scope = {
    querySelectorAll: () => [directText],
    querySelector: (selector) =>
      selector === '[data-testid="User-Name"]' ? directName : null,
    previousElementSibling: parentScope,
    parentElement: null
  };
  const editor = {
    closest: (selector) => (selector === "article" ? scope : null)
  };
  assert.deepEqual(
    JSON.parse(
      JSON.stringify(
        loadComposer().findReplyContext(editor, { includePreviousPosts: true })
      )
    ),
    {
      text: "three taps of Space to get natural English, i like that trigger",
      author: "Matt (@matt_makes)",
      thread: [
        {
          author: "Alex (@alex)",
          text: "I built X Style Translator, an open-source Chrome extension for X."
        }
      ]
    }
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(loadComposer().findReplyContext(editor))),
    {
      text: "three taps of Space to get natural English, i like that trigger",
      author: "Matt (@matt_makes)",
      thread: []
    }
  );
});
