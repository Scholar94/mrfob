import React from "react";
import { createRoot } from "react-dom/client";
import MaterialsInventory, { planMovement, valuation, nairaToKobo, stockReportCsv } from "../../src/MaterialsInventory.jsx";
import "../../src/firebase.js";
window.__mat = { planMovement, valuation, nairaToKobo, stockReportCsv };
const user = { uid: "m1", displayName: "Manager", email: "m@test.local" };
const orders = [{ id: "o1", orderNumber: "ORD-001", item: "Agbada" }];
createRoot(document.getElementById("root")).render(<MaterialsInventory user={user} claims={{ role: "manager", superAdmin: false, staffRole: "manager" }} orders={orders} />);
