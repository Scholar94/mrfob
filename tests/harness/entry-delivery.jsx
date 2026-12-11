import React from "react";
import { createRoot } from "react-dom/client";
import DeliveryRecords from "../../src/DeliveryRecords.jsx";
import "../../src/firebase.js";
const orders = [
  { id: "o1", orderNumber: "ORD-1", item: "Agbada", customerUid: "c1", status: "completed" },
  { id: "o2", orderNumber: "ORD-2", item: "Suit", customerUid: "c2", status: "completed" },
  { id: "o3", orderNumber: "ORD-3", item: "Gown", customerUid: "c3", status: "sewing" }
];
createRoot(document.getElementById("root")).render(<DeliveryRecords user={{ uid: "m1", displayName: "Manager" }} claims={{ staffRole: "manager" }} orders={orders} />);
