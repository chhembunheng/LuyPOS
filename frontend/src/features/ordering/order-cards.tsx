import type { ReactNode } from "react";
import { formatMoney, localized, orderStatus, Totals } from "./guest-ui";
import type { GuestLocale } from "./routes";
import type { LineSnapshot, Order } from "./types";

export function OrderCards({ orders, lang, action, lineAction }: {
  orders: Order[]; lang: GuestLocale; action?: (order: Order) => ReactNode;
  lineAction?: (order: Order, line: LineSnapshot) => ReactNode;
}) {
  return <div className="grid gap-4">
    {orders.map((order) => <article key={order.id} className="rounded-lg border border-slate-200 bg-white p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">{lang === "km" ? "ការកុម្ម៉ង់" : "Order"} {order.number}</h2>
          <p className="text-sm text-slate-600">{lang === "km" ? "តុ" : "Table"} {order.tableNumber}
            {order.createdAt && <time dateTime={order.createdAt}> · {order.createdAt.replace("T", " ").slice(0, 16)} UTC</time>}</p>
        </div>
        <span className="rounded bg-slate-100 px-2 py-1 text-sm font-medium">{orderStatus(order.status, lang)}</span>
      </header>
      <ul className="my-3 divide-y border-y">
        {order.items.map((item, index) => <li key={index} className="flex items-start justify-between gap-3 py-2 text-sm">
          <div>
            <p className="font-medium">{item.quantity} × {localized(lang, item.name, item.nameKh)}
              {item.variantName && ` · ${localized(lang, item.variantName, item.variantNameKh)}`}</p>
            {item.modifiers.length > 0 && <p className="text-slate-600">{item.modifiers.map((modifier) =>
              localized(lang, modifier.name, modifier.nameKh)).join(" · ")}</p>}
            {item.instructions && <p className="text-slate-600">{item.instructions}</p>}
            {item.status && <p className="text-sm font-medium">{orderStatus(item.status, lang)}{item.cancellationReason && ` · ${item.cancellationReason}`}</p>}
            {lineAction && <div className="mt-1 flex flex-wrap gap-1">{lineAction(order, item)}</div>}
          </div>
          <span>{formatMoney(item.lineTotal, order.currency, lang)}</span>
        </li>)}
      </ul>
      <Totals amounts={order.amounts} currency={order.currency} lang={lang} />
      {order.rejectionReason && <p className="mt-3 text-sm text-red-800">{order.rejectionReason}</p>}
      {action?.(order)}
    </article>)}
    {orders.length === 0 && <p className="rounded-lg bg-white p-4 text-sm">{lang === "km" ? "មិនមានការកុម្ម៉ង់។" : "No orders yet."}</p>}
  </div>;
}
