import React from "react";
import { createRoot } from "react-dom/client";
import BusinessReports from "../../src/BusinessReports.jsx";
import "../../src/firebase.js";
createRoot(document.getElementById("root")).render(<BusinessReports user={{ uid: "sa1", displayName: "Owner", email: "o@t.l" }} />);
