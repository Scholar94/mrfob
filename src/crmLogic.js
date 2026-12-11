export const CRM_SEGMENTS = ["New", "Active", "Repeat Customer", "VIP", "High Value", "Bridal / Occasion", "Corporate", "Dormant"];
export const FOLLOWUP_CHANNELS = ["WhatsApp", "Phone Call", "Portal Message", "Email", "In-Person Visit"];

export function buildCustomerDirectory(customers = [], orders = [], crmNotes = [], followUps = []) {
  const orderStats = new Map();
  orders.forEach(o => {
    const uid = o.customerUid || o.customerId;
    if (!uid) return;
    const entry = orderStats.get(uid) || { count: 0, totalSpent: 0, lastOrderAt: 0 };
    entry.count += 1;
    entry.totalSpent += Number(o.amountPaid || o.quotedAmount || o.amount || 0);
    const t = o.createdAt?.toMillis ? o.createdAt.toMillis() : (o.createdAt ? new Date(o.createdAt).getTime() : 0);
    if (t > entry.lastOrderAt) entry.lastOrderAt = t;
    orderStats.set(uid, entry);
  });
  const notesByCustomer = new Map();
  crmNotes.forEach(n => {
    const cid = n.customerUid;
    if (!cid) return;
    const arr = notesByCustomer.get(cid) || [];
    arr.push(n);
    notesByCustomer.set(cid, arr);
  });
  const followByCustomer = new Map();
  followUps.forEach(f => {
    const cid = f.customerUid;
    if (!cid) return;
    const arr = followByCustomer.get(cid) || [];
    arr.push(f);
    followByCustomer.set(cid, arr);
  });

  return customers
    .filter(c => !c.accountType || c.accountType === "customer")
    .map(c => {
      const uid = c.id || c.uid;
      const stats = orderStats.get(uid) || { count: 0, totalSpent: 0, lastOrderAt: 0 };
      const autoSegment = stats.totalSpent >= 500000 ? "High Value" : stats.count >= 2 ? "Repeat Customer" : stats.count === 1 ? "Active" : "New";
      return {
        ...c,
        uid,
        segment: c.crmSegment || autoSegment,
        preferences: c.crmPreferences || "",
        orderCount: stats.count,
        totalSpent: stats.totalSpent,
        lastOrderAt: stats.lastOrderAt,
        notesCount: (notesByCustomer.get(uid) || []).length,
        openFollowUps: (followByCustomer.get(uid) || []).filter(f => f.status !== "completed" && f.status !== "cancelled")
      };
    });
}
