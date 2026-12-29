import type { LineInput } from "./types";

export type CartItem = LineInput & {
  key: string; name: string; nameKh: string | null; variantName: string | null; variantNameKh: string | null;
  options: { name: string; nameKh: string | null }[];
  imageUrl?: string | null;
  unitPrice?: number;
};
export type Attempt = { idempotencyKey: string; quoteVersion: string; items: LineInput[]; credential?: string };
export type Cart = { items: CartItem[]; attempt: Attempt | null };

export const emptyCart: Cart = { items: [], attempt: null };

export function parseCart(raw: string): Cart {
  if (!raw) return emptyCart;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.items) ? { items: parsed.items, attempt: parsed.attempt ?? null } : emptyCart;
  } catch {
    return emptyCart;
  }
}

export function cartPayload(items: CartItem[]): LineInput[] {
  return items.map(({ productId, variantId, quantity, modifierIds, instructions }) => (
    { productId, variantId, quantity, modifierIds: [...modifierIds].sort((a, b) => a - b), instructions }
  ));
}
