import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { DEFAULT_CONFIG, normalizeConfig } from "./businessConfig.js";
import { applyStageLabels } from "./orderStages.js";

let cached = null; // one read per page load
const subscribers = new Set();

/** Used after the Super Admin saves: updates the cache, renames stages and re-renders every screen that uses the config. */
export function setCachedBusinessConfig(config) {
  cached = config; applyStageLabels(config.stageLabels);
  subscribers.forEach(fn => fn(config));
}

/** Returns the business configuration (defaults until the stored one loads, and if it cannot be read). */
export default function useBusinessConfig() {
  const [config, setConfig] = useState(cached || normalizeConfig(null));
  useEffect(() => {
    let alive = true;
    const listener = next => { if (alive) setConfig(next); };
    subscribers.add(listener);
    if (cached) setConfig(cached);
    else if (db) getDoc(doc(db, "publicSettings", "businessConfig")).then(snap => {
      const next = normalizeConfig(snap.exists() ? snap.data() : null);
      if (!cached) setCachedBusinessConfig(next);
    }).catch(() => { if (alive && !cached) setConfig(normalizeConfig(null)); });
    else if (alive) setConfig(normalizeConfig(null));
    return () => { alive = false; subscribers.delete(listener); };
  }, []);
  return config;
}
export { DEFAULT_CONFIG };
