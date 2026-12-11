import React from "react";
import { createRoot } from "react-dom/client";
import ProductionTasks from "../../src/ProductionTasks.jsx";
import "../../src/firebase.js";
const q = new URLSearchParams(location.search), role = q.get("role") || "manager";
const orders = [{ id: "o1", orderNumber: "ORD-1", item: "Agbada", status: "sewing", assignedDesignerUid: "t1", assignedDesignerName: "Tola" }, { id: "o2", orderNumber: "ORD-2", item: "Suit", status: "cutting" }, { id: "o9", orderNumber: "ORD-9", item: "Old", status: "delivered" }];
const user = role === "tailor" ? { uid: q.get("uid") || "t1", displayName: "Tola" } : { uid: "m1", displayName: "Manager" };
createRoot(document.getElementById("root")).render(<ProductionTasks user={user} claims={{ superAdmin: false, staffRole: role }} orders={orders} />);
