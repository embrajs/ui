import { createStageApp, type StageLoader } from "@embra/stage";
import { backgroundTool, dirTool, themeTool, viewportTool } from "@embra/stage/tools";
import logoUrl from "../assets/logo.svg";

const stages = import.meta.glob("./**/*.stage.ts") as Record<string, StageLoader>;

const loadTheme = async () => {
  await Promise.all([import("@embra/ui/styles.css"), import("./stage.css")]);
};

const app = createStageApp({
  brand: {
    title: "@embra/ui",
    logo: logoUrl,
    href: "../",
  },
  stages,
  toolbar: {
    start: [
      [
        themeTool([
          { id: "auto", label: "Auto", icon: "eclipse", light: "light", dark: "dark" },
          { id: "light", label: "Light", icon: "sun", load: loadTheme },
          { id: "dark", label: "Dark", icon: "moon", load: loadTheme },
          { id: "unstyled", label: "Unstyled", icon: "ban" },
        ]),
        backgroundTool([
          { id: "default", label: "Default" },
          { id: "grid", label: "Grid", grid: true },
        ]),
      ],
      [dirTool()],
    ],
    center: [viewportTool()],
  },
});

app.mount("#app");
