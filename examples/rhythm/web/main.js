import { createRouter } from "@astrobox/plugin-v5/navigation";
import { mountNavigation } from "@astrobox/plugin-v5/navigation/dom";
import { connectAstroboxWeb } from "@astrobox/plugin-v5/web";
import timerIcon from "./timer.png?inline";
import timerSelected from "./timer-selected.png?inline";
import recordIcon from "./record.png?inline";
import recordSelected from "./record-selected.png?inline";
import "./style.css";

const presets = { focus: "专注", short: "短休", long: "长休" };
const labels = { ready: "就绪", running: "计时中", paused: "已暂停", complete: "已完成" };
const router = createRouter({
  initialRoute: "timer",
  routes: {
    timer: { title: "节奏", tab: "计时" },
    history: { title: "会话记录", tab: "记录" },
    settings: { title: "计时设置" },
  },
});
const web = connectAstroboxWeb();
let settings = { focus: 25, short: 5, long: 15, autoBreak: false };
let records = [];
let ready = false;
let mode = "focus";
let phase = "ready";
let remaining = settings.focus * 60;
let sessionSeconds = remaining;
let deadline;
let completionTask;
let error = "";
let paintTimer;
let paintHistory;
const timeFormatter = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit" });

function applyState(state) {
  settings = state.settings;
  records = state.records;
  if (phase === "ready") remaining = settings[mode] * 60;
  paintTimer?.();
  paintHistory?.();
}

function secondsLeft() {
  return phase === "running" ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : remaining;
}

function reset(nextMode = mode) {
  clearTimeout(completionTask);
  phase = "ready";
  mode = nextMode;
  remaining = settings[mode] * 60;
  paintTimer?.();
}

function start() {
  if (phase === "complete") reset();
  if (phase === "ready") sessionSeconds = remaining;
  phase = "running";
  deadline = Date.now() + remaining * 1000;
  completionTask = setTimeout(finish, remaining * 1000);
  paintTimer?.();
}

function pause() {
  remaining = secondsLeft();
  if (remaining <= 0) { finish(); return; }
  clearTimeout(completionTask);
  phase = "paused";
  paintTimer?.();
}

function finish() {
  const completed = mode;
  clearTimeout(completionTask);
  phase = "complete";
  remaining = 0;
  void web.request("rhythm.record", { mode: completed, seconds: sessionSeconds }).then(applyState, reason => {
    error = reason.message;
    paintTimer?.();
  });
  if (completed === "focus" && settings.autoBreak) {
    reset("short");
    start();
  }
  paintTimer?.();
}

function useTemplate(container, id) {
  container.append(document.getElementById(`${id}-template`).content.cloneNode(true));
}

function showError(node, message) {
  node.textContent = message;
  node.hidden = !message;
}

web.on("rhythm.changed", applyState);
void web.request("rhythm.open").then(state => {
  ready = true;
  applyState(state);
}, reason => {
  error = reason.message;
  paintTimer?.();
});

mountNavigation(document.getElementById("rhythm"), router, {
  web,
  backLabel: "返回",
  tabBarLabel: "节奏导航",
  tabBarAppearance: { iconBackground: false, hoverBackground: false },
  tabIcons: {
    timer: { src: timerIcon, selectedSrc: timerSelected },
    history: { src: recordIcon, selectedSrc: recordSelected },
  },
  pages: {
    timer({ container }) {
      useTemplate(container, "timer");
      const pick = id => container.querySelector(`#${id}`);
      const readout = pick("clock-value");
      const startButton = pick("clock-start");
      const resetButton = pick("clock-reset");
      const settingsButton = pick("settings-link");
      const status = pick("clock-status");
      const options = Object.entries(presets).map(([key, label]) => {
        const button = document.createElement("button");
        const value = document.createElement("span");
        button.type = "button";
        button.className = "preset";
        value.className = "preset-value";
        button.append(label, value);
        button.onclick = () => reset(key);
        pick("preset-list").append(button);
        return { key, button, value };
      });
      let visible = false;
      let ticker;
      function updateReadout() {
        const seconds = secondsLeft();
        readout.dateTime = `PT${seconds}S`;
        readout.textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
      }
      function paint() {
        updateReadout();
        pick("active-mode").textContent = presets[mode];
        pick("phase").textContent = labels[phase];
        status.dataset.phase = phase;
        startButton.textContent = phase === "running" ? "暂停" : phase === "paused" ? "继续" : `开始${presets[mode]}`;
        startButton.disabled = resetButton.disabled = settingsButton.disabled = !ready;
        for (const { key, button, value } of options) {
          button.setAttribute("aria-pressed", String(key === mode));
          button.disabled = !ready || phase === "running";
          value.textContent = `${settings[key]} 分钟`;
        }
        showError(pick("timer-error"), error);
        clearInterval(ticker);
        if (visible && phase === "running") ticker = setInterval(updateReadout, 200);
      }
      paintTimer = paint;
      startButton.onclick = () => phase === "running" ? pause() : start();
      resetButton.onclick = () => reset();
      settingsButton.onclick = () => router.navigateTo("settings");
      return {
        onShow() { visible = true; paint(); },
        onHide() { visible = false; clearInterval(ticker); },
        onUnload() { clearInterval(ticker); paintTimer = undefined; },
      };
    },
    settings({ container }) {
      useTemplate(container, "settings");
      const form = container.querySelector("form");
      for (const key of Object.keys(presets)) form.elements[key].value = settings[key];
      form.elements.autoBreak.checked = settings.autoBreak;
      const save = form.querySelector("button[type=submit]");
      form.onsubmit = async event => {
        event.preventDefault();
        save.disabled = true;
        try {
          const next = Object.fromEntries(Object.keys(presets).map(key => [key, form.elements[key].valueAsNumber]));
          next.autoBreak = form.elements.autoBreak.checked;
          applyState(await web.request("rhythm.settings", next));
          if (router.getSnapshot().current.name === "settings" && form.isConnected) router.navigateBack();
        } catch (reason) {
          showError(form.querySelector(".notice"), reason.message);
        } finally {
          save.disabled = false;
        }
      };
    },
    history({ container }) {
      useTemplate(container, "history");
      const list = container.querySelector("#record-list");
      function paint() {
        container.querySelector("#history-empty").hidden = records.length > 0;
        container.querySelector("#record-total").textContent = `${records.length} 段`;
        list.replaceChildren(...records.map(({ mode: recordMode, seconds, at }) => {
          const row = document.createElement("li");
          const when = document.createElement("time");
          row.className = "record";
          when.dateTime = new Date(at).toISOString();
          when.textContent = timeFormatter.format(at);
          row.append(`${presets[recordMode]} · ${seconds / 60} 分钟`, when);
          return row;
        }));
      }
      paintHistory = paint;
      return { onShow: paint, onUnload() { paintHistory = undefined; } };
    },
  },
});
