import { createRouter } from "@astrobox/plugin-v5/navigation";
import { mountNavigation } from "@astrobox/plugin-v5/navigation/dom";
import { connectAstroboxWeb } from "@astrobox/plugin-v5/web";

const router = createRouter({
  initialRoute: "echo",
  routes: {
    echo: { title: "JavaScript echo", tab: "Echo" },
    navigation: { title: "Navigation", tab: "Navigation" },
    payload: { title: "Payload" },
    review: { title: "Review" },
  },
});

const web = connectAstroboxWeb();
const payload = { text: "Hello" };
const echo = { ready: false, response: "", event: "" };
let updateEcho;
web.on("echo.received", (message) => {
  echo.event = JSON.stringify(message);
  updateEcho?.();
});
web.ready.then(() => {
  echo.ready = true;
  updateEcho?.();
}, (error) => {
  echo.response = error.message;
  updateEcho?.();
});

function showTemplate(container, name) {
  container.append(document.getElementById(`${name}-page`).content.cloneNode(true));
}

function tabIcon(path, color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const echoIcon = "M20.5 11a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.6-.8l-4.9 1 1.2-4.5A8.5 8.5 0 1 1 20.5 11ZM8.5 11h7";
const navigationIcon = "M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5";

mountNavigation(document.getElementById("plugin"), router, {
  web,
  tabIcons: {
    echo: { src: tabIcon(echoIcon, "#7d828b"), selectedSrc: tabIcon(echoIcon, "#4384dc") },
    navigation: { src: tabIcon(navigationIcon, "#7d828b"), selectedSrc: tabIcon(navigationIcon, "#4384dc") },
  },
  pages: {
    echo({ container }) {
      showTemplate(container, "echo");
      const send = container.querySelector("#send");
      const response = container.querySelector("#response");
      const event = container.querySelector("#event");
      updateEcho = () => {
        send.disabled = !echo.ready;
        response.textContent = echo.response;
        event.textContent = echo.event;
      };
      updateEcho();
      send.addEventListener("click", async () => {
        try {
          echo.response = JSON.stringify(await web.request("echo", payload));
        } catch (error) {
          echo.response = error.message;
        }
        updateEcho?.();
      });
      container.querySelector("#view-payload").onclick = () => router.navigateTo("payload", payload);
      return () => { updateEcho = undefined; };
    },
    navigation({ container }) {
      showTemplate(container, "navigation");
      container.querySelector("#open-payload").onclick = () => router.navigateTo("payload", payload);
      container.querySelector("#restart").onclick = () => router.reLaunch("echo");
    },
    payload({ container, route }) {
      showTemplate(container, "payload");
      container.querySelector("#payload").textContent = JSON.stringify(route.params, null, 2);
      container.querySelector("#review").onclick = () => router.redirectTo("review", route.params);
    },
    review({ container, route }) {
      showTemplate(container, "review");
      container.querySelector("#payload").textContent = JSON.stringify(route.params, null, 2);
      container.querySelector("#switch-echo").onclick = () => router.switchTab("echo");
    },
  },
});
