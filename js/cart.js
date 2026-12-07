// Phase 5: checkout. (Phase 6 fills in the cart list itself.)
import { supabase } from "./supabase.js";

// Wires up the Checkout button on cart.html.
// The page already calls requireLogin(), so we know a user is signed in
// (or is about to be redirected to the login page) — no check needed here.
export function initCartPage() {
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

    // The database does all the work (applying-orders-for-you style):
    // it checks the cart, the stock, writes the order, and empties the cart.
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
