import React from "react";
import { createRoot } from "react-dom/client";
import PosShifts, { shiftFigures, zReport } from "../../src/PosShifts.jsx";
import "../../src/firebase.js";
window.__pos = { shiftFigures, zReport };
createRoot(document.getElementById("root")).render(<PosShifts user={{ uid: "sa1", displayName: "Owner", email: "o@t.l" }} claims={{ role: "superAdmin", superAdmin: true, staffRole: null }} />);
