import React from "react";
import { ShoppingBag, Trash2, X, Plus, Minus, ArrowUpRight, MessageCircle } from "lucide-react";
import { cartSummary, cartToWhatsAppMessage } from "./shoppingCart.js";

export default function ShoppingCartDrawer({
  open,
  onClose,
  items = [],
  onUpdateQty,
  onRemove,
  onClear,
  onCheckoutPortal,
  whatsapp,
  currencySymbol = "₦",
  checkoutLabel = "Continue in customer portal"
}) {
  if (!open) return null;
  const { totalCount, subtotalNaira, hasUnpriced } = cartSummary(items);
  const money = n => currencySymbol + Number(n || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 });

  return (
    <div className="cart-drawer-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title" data-testid="shopping-cart-drawer">
        <div className="cart-drawer-header">
          <div>
            <h3 id="cart-drawer-title"><ShoppingBag size={18} /> Order Basket ({totalCount})</h3>
            <p>Review selected garments before submitting your order request.</p>
          </div>
          <button type="button" className="cart-close-btn" onClick={onClose} aria-label="Close order basket"><X size={18} /></button>
        </div>

        <div className="cart-drawer-body">
          {items.length === 0 ? (
            <p className="staff-empty">Your order basket is empty. Add garments from the catalogue to start an order.</p>
          ) : (
            <ul className="cart-item-list">
              {items.map(item => (
                <li key={item.key} className="cart-item-row" data-testid="cart-item-row">
                  <div className="cart-item-info">
                    <strong>{item.name}</strong>
                    <span>
                      {[item.category, item.size ? `Size ${item.size}` : "", item.colour ? `Colour ${item.colour}` : ""].filter(Boolean).join(" · ") || "Standard specification"}
                    </span>
                    <b>{Number(item.price) > 0 ? money(item.price) : "Price on request"}</b>
                  </div>
                  <div className="cart-item-controls">
                    <button type="button" aria-label={`Decrease quantity for ${item.name}`} onClick={() => onUpdateQty(item.key, item.quantity - 1)}><Minus size={14} /></button>
                    <span className="tabular-nums">{item.quantity}</span>
                    <button type="button" aria-label={`Increase quantity for ${item.name}`} onClick={() => onUpdateQty(item.key, item.quantity + 1)}><Plus size={14} /></button>
                    <button type="button" className="cart-remove-btn" aria-label={`Remove ${item.name}`} onClick={() => onRemove(item.key)}><Trash2 size={14} /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="cart-drawer-footer">
            <div className="cart-subtotal">
              <span>Estimated subtotal</span>
              <strong className="tabular-nums">{subtotalNaira > 0 ? money(subtotalNaira) : "Price on request"}</strong>
            </div>
            {hasUnpriced && <p className="portal-hint">Some items are priced on request; the team will confirm the full quotation before payment.</p>}
            <div className="cart-actions">
              {onCheckoutPortal && (
                <button type="button" className="portal-submit" onClick={() => onCheckoutPortal(items)}>
                  {checkoutLabel} <ArrowUpRight size={15} />
                </button>
              )}
              {whatsapp && (
                <a className="portal-submit secondary" href={whatsapp(cartToWhatsAppMessage(items, currencySymbol))} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={15} /> Send basket on WhatsApp
                </a>
              )}
              <button type="button" className="cart-clear-btn" onClick={onClear}>Clear basket</button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
