// Phase 6: the product catalog shown on index.html.
import { supabase } from "./supabase.js";
import { formatMoney, productImage, showLoading, showMessage } from "./ui.js";

export async function initCatalog() {
  const list = document.getElementById("product-list");
  const message = document.getElementById("catalog-msg");
  if (!list || !message) return;

  showLoading(message, "Loading products…");

  const { data, error } = await supabase
    .from("products")
    .select("id, name, price, stock, image_url")
    .order("id");

  if (error) {
    showMessage(message, error.message, "error");
    return;
  }

  if (!data || data.length === 0) {
    showMessage(message, "No products yet.", "info");
    message.classList.add("empty-state");
    return;
  }

  message.hidden = true;
  list.textContent = "";

  for (const product of data) {
    const card = document.createElement("article");
    card.className = "product-card";

    // Image (or the placeholder box from ui.js).
    card.appendChild(productImage(product.image_url, product.name));

    const name = document.createElement("h2");
    name.className = "product-name";
    name.textContent = product.name; // text, never markup
    card.appendChild(name);

    const price = document.createElement("p");
    price.className = "price";
    price.textContent = formatMoney(product.price);
    card.appendChild(price);

    const stock = document.createElement("p");
    if (product.stock > 0) {
      stock.className = "stock";
      stock.textContent = "In stock: " + product.stock;
    } else {
      stock.className = "stock out";
      stock.textContent = "Out of stock";
    }
    card.appendChild(stock);

    // "View" goes to the detail page. encodeURIComponent keeps the id safe
    // in the query string even though ids are numbers.
    const link = document.createElement("a");
    link.className = "btn";
    link.href = "product.html?id=" + encodeURIComponent(product.id);
    link.textContent = "View";
    card.appendChild(link);

    list.appendChild(card);
  }
}
