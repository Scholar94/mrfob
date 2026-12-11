import React from "react";
import { createRoot } from "react-dom/client";
import BackupStatus from "../../src/BackupStatus.jsx";
import "../../src/firebase.js";
createRoot(document.getElementById("root")).render(<BackupStatus />);
