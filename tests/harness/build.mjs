// Bundles harness entry points with esbuild, swapping Firebase and lucide-react for in-memory stand-ins.
// Usage: node tests/harness/build.mjs <entry.jsx> <out.js>
import { createRequire } from "module";
// esbuild ships with Vite, so it resolves from the project after `npm install`; the fallback covers offline sandboxes.
const fallback = process.env.HARNESS_NODE_PATH || "/opt/npm-tools/node_modules";
let esbuild;
try { esbuild = createRequire(import.meta.url)("esbuild"); } catch { esbuild = createRequire(fallback + "/")("esbuild"); }
const { build } = esbuild;
import path from "path";
import { fileURLToPath } from "url";
const here = path.dirname(fileURLToPath(import.meta.url));
const [entry, out] = process.argv.slice(2);
await build({
  entryPoints: [path.resolve(entry)], outfile: path.resolve(out), bundle: true, format: "iife", jsx: "automatic", sourcemap: false, logLevel: "error",
  loader: { ".jsx": "jsx", ".webp": "dataurl", ".svg": "dataurl", ".css": "css" },
  alias: { "firebase/app": path.join(here, "fake-app.js"), "firebase/auth": path.join(here, "fake-auth.js"), "firebase/firestore": path.join(here, "fake-firestore.js"), "lucide-react": path.join(here, "lucide-stub.js") },
  nodePaths: [fallback],
  define: {
    // Whole-object define so any VITE_* variable the app reads resolves (unset ones are simply undefined).
    "import.meta.env": JSON.stringify({ VITE_FIREBASE_API_KEY: "test-key", VITE_FIREBASE_AUTH_DOMAIN: "test.local", VITE_FIREBASE_PROJECT_ID: "test", VITE_FIREBASE_MESSAGING_SENDER_ID: "1", VITE_FIREBASE_APP_ID: "1:1:web:1", VITE_GOOGLE_DRIVE_CLIENT_ID: "", VITE_GOOGLE_DRIVE_FOLDER_ID: "", VITE_ASSESSMENT_GRADING_URL: "", BASE_URL: "/", PROD: false, DEV: true, MODE: "test" }),
    "process.env.NODE_ENV": '"development"'
  }
});
console.log("built", out);
