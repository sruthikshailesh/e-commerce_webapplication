// Phase 6: the product detail page (product.html?id=123).
import { supabase } from "./supabase.js";
import { getCurrentUser } from "./auth.js";
import { formatMoney, productImage, showLoading, showMessage } from "./ui.js";

export async function initProductPage() {
  const message = document.getElementById("product-msg");
  const detail = document.getElementById("product-detail");
  if (!message || !detail) return;

  // ---------------------------------------------------------------- find id
  const raw = new URLSearchParams(window.location.search).get("id");
  const id = Number(raw);

  // Accept only a whole positive number. "abc", "", null and "1.5" all fail.
  const valid = raw !== null && raw.trim() !== "" && Number.isInteger(id) && id > 0;
  if (!valid) {
    showMessage(message, "Product not found.", "error");
    return;
  }

  // ------------------------------------------------------------- load it
  showLoading(message, "Loading product…");

  const { data: product, error } = await supabase
    .from("products")
    .select("id, name, description, price, stock, image_url")
    .eq("id", id)
    .single();

  if (error || !product) {
    // PGRST116 means "no row found" — that is a missing product, not a bug.
    showMessage(
      message,
      error && error.code !== "PGRST116" ? error.message : "Product not found.",
      "error"
    );
    return;
  }

  // ------------------------------------------------------------ fill in
  message.hidden = true;
  detail.hidden = false;

  document.title = product.name + " — Kartify";

  document.getElementById("product-name").textContent = product.name;

  const description = document.getElementById("product-description");
  if (product.description && product.description.trim() !== "") {
    description.textContent = product.description;
  } else {
    description.textContent = "No description.";
    description.classList.add("muted");
  }

  document.getElementById("product-price").textContent = formatMoney(product.price);

  const stockLine = document.getElementById("product-stock");
  if (product.stock > 0) {
    stockLine.textContent = "In stock: " + product.stock;
  } else {
    stockLine.textContent = "Out of stock";
    stockLine.classList.add("out");
  }

  document.getElementById("product-image").appendChild(
    productImage(product.image_url, product.name)
  );

  // ------------------------------------------------------- quantity + add
  const qtyInput = document.getElementById("qty");
  const addButton = document.getElementById("add-to-cart");
  const addMessage = document.getElementById("add-msg");

  qtyInput.min = "1";
  qtyInput.max = String(Math.max(product.stock, 1));
  qtyInput.value = "1";

  if (product.stock === 0) {
    qtyInput.disabled = true;
    addButton.disabled = true;
    addButton.textContent = "Out of stock";
  }

  addButton.addEventListener("click", async () => {
    const wanted = Number.parseInt(qtyInput.value, 10);
    if (!Number.isInteger(wanted) || wanted < 1) {
      showMessage(addMessage, "Choose a quantity of 1 or more.", "error");
      return;
    }

    const user = await getCurrentUser();
    if (!user) {
      // Not logged in: remember where to come back to, then go to login.
      const here = "product.html?id=" + product.id;
      window.location.href = "login.html?next=" + encodeURIComponent(here);
      return;
    }

    addButton.disabled = true;

    // Look for this product already in the user's cart.
    const { data: existing, error: readError } = await supabase
      .from("cart_items")
      .select("id, quantity")
      .eq("user_id", user.id)
      .eq("product_id", product.id)
      .maybeSingle();

    if (readError) {
      showMessage(addMessage, readError.message, "error");
      addButton.disabled = false;
      return;
    }

    const already = existing ? existing.quantity : 0;
    const newQuantity = already + wanted;

    if (newQuantity > product.stock) {
      showMessage(
        addMessage,
        "You already have " + already + " in your cart, and only " +
          product.stock + " are in stock.",
        "error"
      );
      addButton.disabled = false;
      return;
    }

    // Update the existing row, or insert a new one for this user.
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

    addButton.disabled = false;

    if (writeError) {
      showMessage(addMessage, writeError.message, "error");
      return;
    }

    showMessage(addMessage, "Added to cart.", "success");
    qtyInput.value = "1";
  });
}
