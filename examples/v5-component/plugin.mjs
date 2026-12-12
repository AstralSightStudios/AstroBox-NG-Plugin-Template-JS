import { emit } from "astrobox:psys-web-v5/host";

export const backend = {
  onLoad() {},
  onEvent() {},
  onWebRequest(method, payload) {
    if (method !== "echo") throw new Error(`Unknown method: ${method}`);
    emit("echo.received", payload);
    return payload;
  },
};
