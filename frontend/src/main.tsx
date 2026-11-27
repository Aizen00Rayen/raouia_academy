import { createRoot } from "react-dom/client";
import App from "./App.tsx";
// Self-hosted fonts (no third-party font requests; allows a strict CSP).
import "@fontsource/montserrat/300.css";
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/600.css";
import "@fontsource/montserrat/700.css";
import "@fontsource/montserrat/800.css";
import "@fontsource/tajawal/400.css";
import "@fontsource/tajawal/500.css";
import "@fontsource/tajawal/700.css";
import "@fontsource/tajawal/800.css";
// Display faces: Playfair Display (Latin) and El Messiri (Arabic) for headings.
import "@fontsource/playfair-display/500.css";
import "@fontsource/playfair-display/600.css";
import "@fontsource/playfair-display/500-italic.css";
import "@fontsource/el-messiri/500.css";
import "@fontsource/el-messiri/600.css";
import "@fontsource/el-messiri/700.css";
import "./index.css";
import "./i18n";
import { installAuthFetch } from "./lib/auth";
import { initPixel } from "./lib/pixel";

installAuthFetch();
initPixel();

createRoot(document.getElementById("root")!).render(<App />);
