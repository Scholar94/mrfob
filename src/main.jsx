import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider } from "./AuthProvider.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode><AuthProvider><App /></AuthProvider></React.StrictMode>
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    const swUrl = (import.meta.env.BASE_URL || "/") + "sw.js";
    navigator.serviceWorker.register(swUrl).catch(console.error);
  });
}
