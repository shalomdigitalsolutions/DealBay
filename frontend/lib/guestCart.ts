import type { Product } from "@/types/dealbay";

const GUEST_CART_KEY = "dealbay_guest_shopping_cart";

export interface GuestCartItem {
  product_id: number;
  selected_variant: string;
  quantity: number;
  product: Product;
}

export function getGuestCart(): GuestCartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestCart(items: GuestCartItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("dealbay-guest-cart-updated"));
}

export function addToGuestCart(product: Product, quantity = 1, selectedVariant = ""): GuestCartItem[] {
  const items = getGuestCart();
  const idx = items.findIndex(
    (it) => it.product_id === product.id && (it.selected_variant || "") === (selectedVariant || "")
  );
  if (idx >= 0) {
    items[idx].quantity = Math.min(product.stock_quantity || 99, items[idx].quantity + quantity);
  } else {
    items.push({ product_id: product.id, selected_variant: selectedVariant, quantity, product });
  }
  saveGuestCart(items);
  return items;
}

export function updateGuestCartQty(productId: number, selectedVariant: string, quantity: number): GuestCartItem[] {
  let items = getGuestCart();
  if (quantity < 1) {
    items = items.filter((it) => !(it.product_id === productId && (it.selected_variant || "") === (selectedVariant || "")));
  } else {
    items = items.map((it) =>
      it.product_id === productId && (it.selected_variant || "") === (selectedVariant || "")
        ? { ...it, quantity }
        : it
    );
  }
  saveGuestCart(items);
  return items;
}

export function clearGuestCart() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(GUEST_CART_KEY);
  window.dispatchEvent(new Event("dealbay-guest-cart-updated"));
}
