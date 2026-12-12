import { reply } from "./echo.mjs";

export async function onWebRequest(method, payload, host) {
  if (method !== "echo") throw new Error(`Unknown method: ${method}`);
  const result = reply(payload);
  await host.emit("echo.received", result);
  return result;
}
