const modes = ["focus", "short", "long"];
let settings = { focus: 25, short: 5, long: 15, autoBreak: false };
const records = [];

function snapshot() {
  return { settings, records };
}

export function onWebRequest(method, payload, host) {
  switch (method) {
    case "rhythm.open":
      return snapshot();
    case "rhythm.settings": {
      if (!payload || modes.some(mode => !Number.isInteger(payload[mode]) || payload[mode] < 1 || payload[mode] > 120) ||
          typeof payload.autoBreak !== "boolean") {
        throw new Error("计时时长应为 1 至 120 分钟");
      }
      const { focus, short, long, autoBreak } = payload;
      settings = { focus, short, long, autoBreak };
      host.emit("rhythm.changed", snapshot());
      return snapshot();
    }
    case "rhythm.record":
      if (!payload || !modes.includes(payload.mode) || !Number.isInteger(payload.seconds) ||
          payload.seconds < 60 || payload.seconds > 7200) throw new Error("无效的会话");
      records.unshift({ mode: payload.mode, seconds: payload.seconds, at: Date.now() });
      if (records.length > 24) records.pop();
      host.emit("rhythm.changed", snapshot());
      return snapshot();
    default:
      throw new Error(`未知操作 ${method}`);
  }
}
