// Phase 6: the cart page. The Phase 5 checkout handler is kept as it was.
import { supabase } from "./supabase.js";
import { getCurrentUser } from "./auth.js";
import { formatMoney, productImage, showLoading, showMessage } from "./ui.js";

// Adds a product to the signed-in user's cart, merging with a row that is
// already there. Returns { ok, message, login } so the caller can show the
// result (or send a guest to the login page) without duplicating the rules.
export async function addToCart(product, quantity) {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, login: true, message: "Log in to add items to your cart." };
  }

  const { data: existing, error: readError } = await supabase
    .from("cart_items")
    .select("id, quantity")
    .eq("user_id", user.id)
    .eq("product_id", product.id)
    .maybeSingle();

  if (readError) return { ok: false, message: readError.message };

  const already = existing ? existing.quantity : 0;
  const newQuantity = already + quantity;

  if (newQuantity > product.stock) {
    return {
      ok: false,
      message:
        "You already have " + already + " in your cart, and only " +
        product.stock + " are in stock.",
    };
  }

  const { error: writeError } = existing
    ? await supabase
        .from("cart_items")
        .update({ quantity: newQuantity })
        .eq("id", existing.id)
    : await supabase.from("cart_items").insert({
        user_id: user.id,
        product_id: product.id,
        quantity: newQuantity,
      });

  if (writeError) return { ok: false, message: writeError.message };
  return { ok: true, message: "Added to cart." };
}

// Called once by cart.html, after requireLogin().
export async function initCartPage() {
  initCheckout(); // Phase 5 — unchanged
  await loadCart(); // Phase 6 — the list, totals and row buttons
}

// ---------------------------------------------------------------------------
// Phase 5: checkout (unchanged)
// ---------------------------------------------------------------------------
function initCheckout() {
  const button = document.getElementById("checkout-button");
  const message = document.getElementById("checkout-msg");
  if (!button || !message) return;

  function show(text, kind) {
    message.textContent = text;
    message.className = "msg " + kind;
    message.hidden = false;
  }

  button.addEventListener("click", async () => {
    // Disable the button while the request runs, so an impatient double
    // click cannot fire two checkouts and create two orders.
    button.disabled = true;
    show("Placing your order…", "info");

    // The database does all the work: it checks the cart, the stock, writes
    // the order, and empties the cart.
    const { data, error } = await supabase.rpc("place_order");

    if (error) {
      // Show the message text only — never the raw error object.
      show(error.message, "error");
      button.disabled = false;
      return;
    }

    // data is the new order id.
    show("Order #" + data + " placed!", "success");

    // Give the message a moment to be read, then go to the order list.
    setTimeout(() => {
      window.location.replace("orders.html");
    }, 1500);
  });
}

// ---------------------------------------------------------------------------
// Phase 6: the cart list
// ---------------------------------------------------------------------------
async function loadCart() {
  const list = document.getElementById("cart-list");
  const message = document.getElementById("cart-msg");
  const summary = document.getElementById("cart-summary");
  const totalEl = document.getElementById("cart-total");
  const checkoutButton = document.getElementById("checkout-button");
  if (!list || !message) return;

  showLoading(message, "Loading your cart…");

  const user = await getCurrentUser();
  if (!user) return; // requireLogin() on the page is already redirecting

  // products(...) pulls the product name, price and stock for each row.
  // RLS means this only ever returns this user's own rows.
  const { data, error } = await supabase
    .from("cart_items")
    .select("id, quantity, product_id, products(name, price, stock, image_url)")
    .eq("user_id", user.id);

  if (error) {
    showMessage(message, error.message, "error");
    if (summary) summary.hidden = true;
    if (checkoutButton) checkoutButton.hidden = true;
    return;
  }

  list.textContent = "";

  if (!data || data.length === 0) {
    showMessage(message, "Your cart is empty.", "info");
    message.classList.add("empty-state");

    // Give the empty state a way out, back to the catalog.
    const browse = document.createElement("a");
    browse.className = "btn";
    browse.href = "index.html";
    browse.textContent = "Browse products";
    message.appendChild(document.createElement("br"));
    message.appendChild(browse);

    if (summary) summary.hidden = true;
    if (checkoutButton) checkoutButton.hidden = true;
    return;
  }

  message.hidden = true;
  if (checkoutButton) checkoutButton.hidden = false;

  let grandTotal = 0;

  for (const item of data) {
    const product = item.products;
    // A product could be missing if it was deleted; guard against that.
    const name = product ? product.name : "Unavailable product";
    const price = product ? Number(product.price) : 0;
    const stock = product ? product.stock : 0;
    const lineTotal = price * item.quantity;
    grandTotal += lineTotal;

    const row = document.createElement("div");
    row.className = "cart-row";

    // 64px thumbnail. productImage() swaps in "No image" if the URL is empty
    // or broken, and never inserts the URL as markup.
    const thumb = document.createElement("div");
    thumb.className = "cart-thumb";
    thumb.appendChild(productImage(product ? product.image_url : null, name));
    row.appendChild(thumb);

    const nameEl = document.createElement("div");
    nameEl.className = "cart-name";
    nameEl.textContent = name;
    row.appendChild(nameEl);

    const priceEl = document.createElement("div");
    priceEl.className = "cart-price";
    priceEl.textContent = formatMoney(price) + " each";
    row.appendChild(priceEl);

    // Quantity: [−] 2 [+]
    const qtyBox = document.createElement("div");
    qtyBox.className = "cart-qty";

    const minus = document.createElement("button");
    minus.type = "button";
    minus.className = "qty-btn";
    minus.textContent = "−";
    minus.setAttribute("aria-label", "Decrease quantity");

    const count = document.createElement("span");
    count.className = "cart-count";
    count.textContent = String(item.quantity);

    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "qty-btn";
    plus.textContent = "+";
    plus.setAttribute("aria-label", "Increase quantity");

    // "+" stops at the available stock.
    if (item.quantity >= stock) plus.disabled = true;

    minus.addEventListener("click", () => {
      // At 1, we do not delete the row — Remove does that.
      if (item.quantity <= 1) {
        showMessage(message, "Quantity is 1. Use Remove to delete this item.", "info");
        return;
      }
      changeQuantity(item.id, item.quantity - 1, message);
    });

    plus.addEventListener("click", () => {
      changeQuantity(item.id, item.quantity + 1, message);
    });

    qtyBox.appendChild(minus);
    qtyBox.appendChild(count);
    qtyBox.appendChild(plus);
    row.appendChild(qtyBox);

    const totalLine = document.createElement("div");
    totalLine.className = "cart-line-total";
    totalLine.textContent = formatMoney(lineTotal);
    row.appendChild(totalLine);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-btn";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => removeItem(item.id, message));
    row.appendChild(remove);

    list.appendChild(row);
  }

  if (summary && totalEl) {
    totalEl.textContent = formatMoney(grandTotal);
    summary.hidden = false;
  }
}

// Saves a new quantity, then reloads the list and totals.
async function changeQuantity(itemId, quantity, message) {
  const { error } = await supabase
    .from("cart_items")
    .update({ quantity })
    .eq("id", itemId);

  if (error) {
    showMessage(message, error.message, "error");
    return;
  }

  await loadCart();
}

// Deletes one cart row, then reloads the list and totals.
async function removeItem(itemId, message) {
  const { error } = await supabase.from("cart_items").delete().eq("id", itemId);

  if (error) {
    showMessage(message, error.message, "error");
    return;
  }

  await loadCart();
}
