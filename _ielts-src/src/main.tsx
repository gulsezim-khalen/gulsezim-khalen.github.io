import { watchTheme } from "./lib/theme";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import App from "./App";
import { startFx } from "./lib/fx";

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
startFx();
watchTheme();
