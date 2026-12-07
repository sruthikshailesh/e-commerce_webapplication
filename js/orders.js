// Phase 6: "My orders" on orders.html.
import { supabase } from "./supabase.js";
import { formatMoney, showLoading, showMessage } from "./ui.js";

export async function initOrdersPage() {
  const list = document.getElementById("orders-list");
  const message = document.getElementById("orders-msg");
  if (!list || !message) return;

  showLoading(message, "Loading your orders…");

  // RLS note: there is no "where user_id = ..." filter here on purpose.
  // The Phase 4 policy "Users read own orders" already limits this query to
  // the current user's rows (admins see everyone's), and order_items has its
  // own matching policy. Adding a JS filter would only hide data the database
  // has already protected.
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, status, total, created_at, order_items(quantity, price_at_purchase, products(name))"
    )
    .order("created_at", { ascending: false });

  if (error) {
    showMessage(message, error.message, "error");
    return;
  }

  if (!data || data.length === 0) {
    showMessage(message, "No orders yet.", "info");
    message.classList.add("empty-state");
    return;
  }

  message.hidden = true;
  list.textContent = "";

  for (const order of data) {
    const card = document.createElement("article");
    card.className = "order-card";

    const head = document.createElement("div");
    head.className = "order-head";

    const number = document.createElement("h2");
    number.className = "order-number";
    number.textContent = "Order #" + order.id;
    head.appendChild(number);

    const badge = document.createElement("span");
    badge.className = "badge badge-" + order.status;
    badge.textContent = order.status;
    head.appendChild(badge);

    card.appendChild(head);

    const meta = document.createElement("p");
    meta.className = "muted order-meta";
    meta.textContent =
      "Placed " +
      new Date(order.created_at).toLocaleString() +
      " · Total " +
      formatMoney(order.total);
    card.appendChild(meta);

    const items = document.createElement("ul");
    items.className = "order-items";

    const lines = order.order_items || [];
    if (lines.length === 0) {
      const li = document.createElement("li");
      li.className = "muted";
      li.textContent = "No items on this order.";
      items.appendChild(li);
    }

    for (const line of lines) {
      const li = document.createElement("li");
      const name = line.products ? line.products.name : "Unavailable product";

      // Two columns: "2 × Name" on the left, the unit price on the right.
      const nameText = document.createElement("span");
      nameText.className = "item-name";
      nameText.textContent = line.quantity + " × " + name;

      const amount = document.createElement("span");
      amount.className = "item-amount";
      amount.textContent = formatMoney(line.price_at_purchase) + " each";

      li.appendChild(nameText);
      li.appendChild(amount);
      items.appendChild(li);
    }

    card.appendChild(items);
    list.appendChild(card);
  }
}
