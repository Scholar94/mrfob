// Resolves app paths against Vite's configured BASE_URL so both root hosting (/)
// and GitHub Pages subpath hosting (/mrfob/) resolve assets and routes cleanly.
export function getBasePath() {
  const raw = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";
  if (raw === "/") return "";
  return raw.endsWith("/") ? raw.slice(0, -1) : raw;
}

export function withBase(path = "/") {
  const base = getBasePath();
  const clean = path.startsWith("/") ? path : "/" + path;
  return (base + clean) || "/";
}
