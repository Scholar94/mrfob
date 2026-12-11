import React from "react";
import { createRoot } from "react-dom/client";
import QualityControl from "../../src/QualityControl.jsx";
import QRCodeKit from "../../src/QRCodeKit.jsx";
import "../../src/firebase.js";
const params = new URLSearchParams(location.search);
const role = params.get("role") || "manager";
const user = { uid: params.get("uid") || "m1", displayName: "Test Inspector", email: "inspector@test.local" };
const claims = role === "superAdmin" ? { role, superAdmin: true, staffRole: null } : { role, superAdmin: false, staffRole: role };
const orders = [
  { id: "o1", orderNumber: "ORD-001", item: "Agbada", customerName: "Ada", customerUid: "c1", assignedDesignerUid: "t1", status: "quality_control" },
  { id: "o2", orderNumber: "ORD-002", item: "Suit", customerName: "Bayo", customerUid: "c2", assignedDesignerUid: "t1", status: "finishing" }
];
function Host() { const [n, setN] = React.useState(0); return <div><QRCodeKit /><QualityControl key={n} user={user} claims={claims} orders={orders} /></div>; }
createRoot(document.getElementById("root")).render(<Host />);
