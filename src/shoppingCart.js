const CART_KEY = "mrfop-shopping-cart-v1";
const PENDING_ORDER_KEY = "mrfop-pending-cart-order-v1";

export function loadCart() {
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(i => i && i.productId && Number(i.quantity) > 0) : [];
  } catch {
    return [];
  }
}

export function saveCart(items) {
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {}
}

export function clearStoredCart() {
  try {
    window.localStorage.removeItem(CART_KEY);
  } catch {}
}

export function savePendingCartCheckout(items) {
  try {
    window.localStorage.setItem(PENDING_ORDER_KEY, JSON.stringify(items || []));
  } catch {}
}

export function consumePendingCartCheckout() {
  try {
    const raw = window.localStorage.getItem(PENDING_ORDER_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(PENDING_ORDER_KEY);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

export function cartItemKey(productId, size = "", colour = "") {
  return [String(productId || ""), String(size || "").trim().toLowerCase(), String(colour || "").trim().toLowerCase()].join("|");
}

export function addItemToCart(items, product, { size = "", colour = "", quantity = 1 } = {}) {
  const qty = Math.max(1, Math.min(99, Math.round(Number(quantity) || 1)));
  const key = cartItemKey(product.id, size, colour);
  const existing = items.find(i => i.key === key);
  if (existing) {
    return items.map(i => i.key === key ? { ...i, quantity: Math.min(99, i.quantity + qty) } : i);
  }
  return [
    ...items,
    {
      key,
      productId: product.id,
      name: String(product.name || "Product").slice(0, 160),
      category: String(product.category || ""),
      price: Number(product.price || 0),
      imageUrl: String(product.imageUrl || ""),
      size: String(size || "").trim(),
      colour: String(colour || "").trim(),
      quantity: qty
    }
  ];
}

export function updateCartItemQty(items, key, quantity) {
  const qty = Math.round(Number(quantity) || 0);
  if (qty <= 0) return items.filter(i => i.key !== key);
  return items.map(i => i.key === key ? { ...i, quantity: Math.min(99, qty) } : i);
}

export function removeCartItem(items, key) {
  return items.filter(i => i.key !== key);
}

export function cartSummary(items) {
  const totalCount = items.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
  const subtotalKobo = items.reduce((sum, i) => sum + Math.round(Number(i.price || 0) * 100) * Number(i.quantity || 0), 0);
  const hasUnpriced = items.some(i => !(Number(i.price) > 0));
  return { totalCount, subtotalKobo, subtotalNaira: subtotalKobo / 100, hasUnpriced };
}

export function cartToWhatsAppMessage(items, symbol = "₦") {
  const lines = ["Hello MR FOP FASHIONS, I would like to order / enquire about the following items from your catalogue:"];
  items.forEach((item, idx) => {
    const opts = [item.size ? `Size: ${item.size}` : "", item.colour ? `Colour: ${item.colour}` : ""].filter(Boolean).join(", ");
    const unit = Number(item.price || 0) > 0 ? `${symbol}${Number(item.price).toLocaleString("en-NG")}` : "Price on request";
    lines.push(`${idx + 1}. ${item.name}${opts ? ` (${opts})` : ""} × ${item.quantity} — ${unit}`);
  });
  const { subtotalNaira, hasUnpriced } = cartSummary(items);
  if (subtotalNaira > 0) {
    lines.push(`Estimated total: ${symbol}${subtotalNaira.toLocaleString("en-NG")}${hasUnpriced ? " (excluding price-on-request items)" : ""}`);
  }
  lines.push("Please confirm availability, payment details and delivery/collection options.");
  return lines.join("\n");
}
