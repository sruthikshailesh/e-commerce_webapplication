// Phase 6: small helpers shared by the page scripts.

// Formats a number as US dollars, e.g. 12.5 -> "$12.50".
export function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(value) || 0);
}

// Shows a message in an element like <p class="msg" hidden></p>.
// We only ever set textContent, so database text is never treated as HTML.
export function showMessage(element, text, kind) {
  if (!element) return;
  element.textContent = text;
  element.className = "msg " + kind;
  element.hidden = false;
}

// Phase 8: the same info message, plus a CSS pulse used for "Loading…" text.
export function showLoading(element, text) {
  showMessage(element, text, "info");
  if (element) element.classList.add("loading");
}

export function hideMessage(element) {
  if (!element) return;
  element.hidden = true;
  element.textContent = "";
}

// A grey box shown when a product has no image, or the image URL is broken.
// The product name goes in it so the card still says what it is selling.
function imagePlaceholder(label) {
  const div = document.createElement("div");
  div.className = "product-image placeholder";
  div.textContent = label || "No image";
  return div;
}

// Builds the product picture. If there is no URL, or the file fails to load,
// we show the placeholder instead of a broken image icon.
export function productImage(url, altText) {
  if (!url) return imagePlaceholder(altText);

  const img = document.createElement("img");
  img.className = "product-image";
  img.alt = altText || "Product image";
  img.loading = "lazy";

  // The listener goes on before the URL, so a cached failure cannot beat it.
  img.addEventListener(
    "error",
    () => {
      img.replaceWith(imagePlaceholder(altText));
    },
    { once: true }
  );

  img.src = url; // set as a property, never inside an HTML string
  return img;
}
