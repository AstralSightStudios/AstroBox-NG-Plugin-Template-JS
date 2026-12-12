import assert from "node:assert/strict";
import { test } from "node:test";
import { createRouter } from "@astrobox/plugin-v5/navigation";
import { mountNavigation } from "@astrobox/plugin-v5/navigation/dom";
import { onWebRequest } from "../backend/main.mjs";

class TestElement extends EventTarget {
  children = [];
  attributes = new Map();
  hidden = false;
  textContent = "";

  constructor(ownerDocument) {
    super();
    this.ownerDocument = ownerDocument;
  }

  append(...children) {
    for (const child of children) {
      child.parent = this;
      this.children.push(child);
    }
  }

  remove() {
    if (!this.parent) return;
    const siblings = this.parent.children;
    siblings.splice(siblings.indexOf(this), 1);
    this.parent = undefined;
  }

  getAttribute(name) { return this.attributes.get(name) ?? null; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  focus() { this.ownerDocument.activeElement = this; }

  querySelector(selector) {
    for (const child of this.children) {
      if (selector === `#${child.id}` || selector === `.${child.className}`) return child;
      const match = child.querySelector(selector);
      if (match) return match;
    }
    return null;
  }

  click() {
    if (this.disabled) return;
    const event = new Event("click");
    this.dispatchEvent(event);
    this.onclick?.(event);
  }
}

function fixture() {
  const document = { createElement: () => new TestElement(document) };
  const root = document.createElement("div");
  const part = (name) => root.querySelector(`.ab-v5-nav__${name}`);
  return { document, root, part };
}

test("the JavaScript example navigates locally during an IPC echo and keeps the existing connection", async (t) => {
  const { document, root, part } = fixture();
  const ids = {
    "echo-page": ["send", "view-payload", "response", "event"],
    "navigation-page": ["open-payload", "restart"],
    "payload-page": ["payload", "review"],
    "review-page": ["payload", "switch-echo"],
  };
  document.getElementById = (templateId) => templateId === "plugin" ? root : {
    content: {
      cloneNode() {
        const template = document.createElement("div");
        for (const id of ids[templateId]) {
          const element = document.createElement("div");
          element.id = id;
          template.append(element);
        }
        return template;
      },
    },
  };

  const session = "navigation-example-session";
  const sent = [];
  const toParent = [];
  const parent = { postMessage: (message) => toParent.push(message) };
  const port = Object.assign(new EventTarget(), {
    start() {},
    postMessage: (message) => sent.push(message),
  });
  const window = Object.assign(new EventTarget(), {
    parent, crypto: globalThis.crypto, __ASTROBOX_WEB_SESSION__: session,
  });
  for (const [name, value] of Object.entries({ window, document })) {
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => { delete globalThis[name]; });
  }
  for (const name of ["location", "history", "navigation"]) {
    Object.defineProperty(window, name, { get() { assert.fail(`unexpected window.${name} access`); } });
    Object.defineProperty(parent, name, { get() { assert.fail(`unexpected parent.${name} access`); } });
  }
  const receive = (message) => port.dispatchEvent(new MessageEvent("message", {
    data: { astroboxWeb: 5, session, ...message },
  }));
  await import("../web/main.js");
  window.dispatchEvent(Object.assign(new Event("message"), {
    source: parent, data: { astroboxWeb: 5, type: "connect" }, ports: [port],
  }));
  receive({ type: "ready" });
  await Promise.resolve();

  const echoPage = part("page");
  const send = echoPage.querySelector("#send");
  assert.equal(send.disabled, false);
  send.click();
  echoPage.querySelector("#view-payload").click();
  assert.equal(part("title").textContent, "Payload");
  await Promise.resolve();

  const [connected, request] = sent;
  assert.equal(connected.type, "connected");
  assert.equal(request.method, "echo");
  const reply = await onWebRequest(request.method, JSON.parse(request.payload), {
    emit: (topic, payload) => receive({ type: "event", topic, payload: JSON.stringify(payload) }),
  });
  receive({ type: "response", id: request.id, ok: true, payload: JSON.stringify(reply) });
  await new Promise(setImmediate);

  part("outlet").children[1].querySelector("#review").click();
  assert.equal(part("title").textContent, "Review");
  part("back").click();
  assert.equal(part("page"), echoPage);
  assert.equal(echoPage.hidden, false);
  const expected = { runtime: "JavaScript", echo: { text: "Hello" } };
  assert.deepEqual(JSON.parse(echoPage.querySelector("#response").textContent), expected);
  assert.deepEqual(JSON.parse(echoPage.querySelector("#event").textContent), expected);
  const navigationTab = part("tabs").children[1];
  navigationTab.click();
  assert.equal(part("title").textContent, "Navigation");
  part("page").querySelector("#open-payload").click();
  const payloadPage = part("outlet").children[1];
  assert.deepEqual(JSON.parse(payloadPage.querySelector("#payload").textContent), { text: "Hello" });
  payloadPage.querySelector("#review").click();
  part("outlet").children[1].querySelector("#switch-echo").click();
  assert.equal(part("title").textContent, "JavaScript echo");
  assert.equal(part("back").hidden, true);
  navigationTab.click();
  part("page").querySelector("#restart").click();
  assert.equal(part("title").textContent, "JavaScript echo");
  assert.equal(part("back").hidden, true);
  assert.equal(toParent.length, 1);
  assert.equal(sent.length, 2);
});
