import type { Order } from "@/contracts/api";
import { fetchOrder, RequestError } from "./api";
import { findReceipt } from "./checkout-attempt";
import { useRemote, type Remote } from "./use-remote";

export type LoadedOrder = { order: Order; /** True when the server no longer has it and this browser does. */ isLocalCopy: boolean };

export function useOrder(id: string): Remote<LoadedOrder> {
  return useRemote(id, async (signal) => {
    try {
      return { order: await fetchOrder(id, signal), isLocalCopy: false };
    } catch (error) {
      const copy = error instanceof RequestError && error.code === "order_not_found" ? findReceipt(id) : null;
      if (copy) return { order: copy, isLocalCopy: true };
      throw error;
    }
  });
}
