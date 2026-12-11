import React from "react";
import { createRoot } from "react-dom/client";
import StaffRecords, { nextStaffId, validateStaffForm } from "../../src/StaffRecords.jsx";
import "../../src/firebase.js";
window.__hr = { nextStaffId, validateStaffForm };
const role = new URLSearchParams(location.search).get("role") || "superAdmin";
createRoot(document.getElementById("root")).render(<StaffRecords user={{ uid: "sa1", displayName: "Owner" }} claims={role === "superAdmin" ? { superAdmin: true, role } : { superAdmin: false, staffRole: role }} />);
