import React from "react";
import { createRoot } from "react-dom/client";
import ProductionDashboard, { productionSummary, isOverdue } from "../../src/ProductionDashboard.jsx";
window.__prod = { productionSummary, isOverdue };
const o = (id, status, dueDate, uid, name) => ({ id, orderNumber: "ORD-" + id, item: "Item " + id, customerName: "C" + id, status, dueDate, assignedDesignerUid: uid, assignedDesignerName: name });
const orders = [o(1,"received","2020-01-01"), o(2,"confirmed","2099-01-01","t1","Tola"), o(3,"sewing","2020-02-02","t1","Tola"), o(4,"cutting","","t2","Seun"), o(5,"alterations","2020-03-03","t2","Seun"), o(6,"quality_control","2099-01-01","t1","Tola"), o(7,"completed","2099-01-01","t1","Tola"), o(8,"delivered","2020-01-01","t1","Tola"), o(9,"sewing","2099-01-01")];
createRoot(document.getElementById("root")).render(<ProductionDashboard orders={orders} />);
