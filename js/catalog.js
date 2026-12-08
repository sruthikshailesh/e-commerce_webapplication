// The catalog shown on index.html.
//
// Loads the products from Supabase, filters them by the header search box and
// by the category strip, keeps "Showing N products" in sync, and opens a
// detail dialog with an Add to cart button.
import { supabase } from "./supabase.js";
import { formatMoney, hideMessage, productImage, showLoading, showMessage } from "./ui.js";
import { CATEGORY_LABELS, getCurrentProfile, refreshCartBadge } from "./auth.js";
import { addToCart } from "./cart.js";

// The products table has no category column yet, so each product is matched to
// one of the strip's categories by its name. This is the single place to change
// when a real category field is added to the database.
const CATEGORY_RULES = [
  ["Books", /cookbook|book|notebook|board game|game/i],
  ["Sports", /running|yoga|fitness|shoe/i],
  ["Fashion", /tee|shirt|jacket|sunglass|backpack/i],
  ["Electronics", /headphone|keyboard|hub|ssd|watch|speaker|mouse|webcam|power bank|charger|cable|laptop|phone case|kettle/i],
];

// Books = the user's "Books" strip slot; everything else falls back to homeware.
function productCategory(product) {
  const name = product.name || "";
  for (const [category, rule] of CATEGORY_RULES) {
    if (rule.test(name)) return category;
  }
  return "Home & Living";
}

export async function initCatalog() {
  const list = document.getElementById("product-list");
  const message = document.getElementById("catalog-msg");
  const resultsLine = document.getElementById("results-line");
  const emptyState = document.getElementById("empty-state");
  const emptyTitle = document.getElementById("empty-title");
  const emptyNote = document.getElementById("empty-note");
  const clearButton = document.getElementById("clear-filters");
  const dialog = document.getElementById("product-modal");
  if (!list || !message || !dialog) return;

  const modalMedia = document.getElementById("modal-media");
  const modalCategory = document.getElementById("modal-category");
  const modalName = document.getElementById("modal-name");
  const modalPrice = document.getElementById("modal-price");
  const modalStock = document.getElementById("modal-stock");
  const modalDesc = document.getElementById("modal-desc");
  const modalQty = document.getElementById("modal-qty");
  const modalAdd = document.getElementById("modal-add");
  const modalMsg = document.getElementById("modal-msg");
  const closeButton = document.getElementById("modal-close");

  // ---------------------------------------------------------------- state
  const params = new URLSearchParams(window.location.search);
  const requestedCategory = params.get("category");
  const state = {
    q: (params.get("q") || "").trim(),
    category: CATEGORY_LABELS.includes(requestedCategory)
      ? requestedCategory
      : CATEGORY_LABELS[0],
  };

  let products = [];
  let current = null; // the product shown in the dialog

  // ------------------------------------------------------------ load data
  showLoading(message, "Loading products…");

  const { data, error } = await supabase
    .from("products")
    .select("id, name, description, price, stock, image_url")
    .order("id");

  if (error) {
    showMessage(message, error.message, "error");
    if (resultsLine) resultsLine.textContent = "Products unavailable";
    return;
  }

  products = data || [];
  message.hidden = true;

  applyFilters();
  syncStrip();

  // Admin-only "Add product" shortcut in the catalog header.
  getCurrentProfile()
    .then((profile) => {
      const adminBar = document.getElementById("admin-bar");
      if (adminBar && profile && profile.role === "admin") adminBar.hidden = false;
    })
    .catch(() => {
      /* guests have no profile: the control simply stays hidden */
    });

  // ------------------------------------------------------------- filtering
  function applyFilters() {
    const query = state.q.trim().toLowerCase();

    const visible = products.filter((product) => {
      if (state.category !== CATEGORY_LABELS[0] && productCategory(product) !== state.category) {
        return false;
      }
      if (!query) return true;
      const haystack = (product.name + " " + (product.description || "")).toLowerCase();
      return haystack.includes(query);
    });

    render(visible);
    updateResults(visible.length, products.length);
    updateUrl();
  }

  function updateResults(shown, total) {
    if (!resultsLine) return;
    if (shown === total) {
      resultsLine.textContent = "Showing " + shown + " product" + (shown === 1 ? "" : "s");
    } else {
      resultsLine.textContent = "Showing " + shown + " of " + total + " products";
    }
  }

  function updateUrl() {
    const next = new URLSearchParams();
    if (state.q.trim()) next.set("q", state.q.trim());
    if (state.category !== CATEGORY_LABELS[0]) next.set("category", state.category);
    const query = next.toString();
    const url = window.location.pathname + (query ? "?" + query : "");
    window.history.replaceState(null, "", url);
  }

  function syncStrip() {
    for (const link of document.querySelectorAll(".cat-strip a")) {
      const active = link.dataset.category === state.category;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  }

  // --------------------------------------------------------------- render
  function render(items) {
    list.textContent = "";
    if (emptyState) emptyState.hidden = items.length > 0;

    if (items.length === 0) {
      if (emptyTitle) {
        emptyTitle.textContent = products.length === 0
          ? "No products yet."
          : "No products match your search.";
      }
      if (emptyNote) {
        emptyNote.textContent = products.length === 0
          ? "Products you add in the admin page appear here."
          : "Try another word or browse every category.";
      }
      return;
    }

    for (const product of items) list.appendChild(buildCard(product));
  }

  function buildCard(product) {
    const card = document.createElement("article");
    card.className = "product-card";
    const inStock = product.stock > 0;
    if (!inStock) card.classList.add("is-out");

    // 4:3 image button — opens the detail dialog.
    const media = document.createElement("button");
    media.type = "button";
    media.className = "card-media";
    media.setAttribute("aria-label", "View details for " + product.name);
    media.appendChild(productImage(product.image_url, product.name));
    media.addEventListener("click", () => openDialog(product));
    card.appendChild(media);

    const body = document.createElement("div");
    body.className = "card-body";

    const category = document.createElement("p");
    category.className = "card-category";
    category.textContent = productCategory(product);
    body.appendChild(category);

    const heading = document.createElement("h3");
    heading.className = "product-name";
    const titleButton = document.createElement("button");
    titleButton.type = "button";
    titleButton.className = "card-title";
    titleButton.textContent = product.name; // text, never markup
    titleButton.addEventListener("click", () => openDialog(product));
    heading.appendChild(titleButton);
    body.appendChild(heading);

    const price = document.createElement("p");
    price.className = "price";
    price.textContent = formatMoney(product.price);
    body.appendChild(price);

    const stock = document.createElement("p");
    stock.className = inStock ? "stock" : "stock out";
    stock.textContent = inStock ? "In stock" : "Out of stock";
    body.appendChild(stock);

    card.appendChild(body);

    const actions = document.createElement("div");
    actions.className = "card-actions";
    const cta = document.createElement("button");
    cta.type = "button";
    cta.className = "btn";

    if (inStock) {
      cta.textContent = "View details";
      cta.addEventListener("click", () => openDialog(product));
    } else {
      // Out of stock: the action is disabled and says why.
      cta.textContent = "Out of stock";
      cta.disabled = true;
    }

    actions.appendChild(cta);
    card.appendChild(actions);
    return card;
  }

  // ---------------------------------------------------------------- dialog
  function openDialog(product) {
    current = product;
    const inStock = product.stock > 0;

    if (modalMedia) {
      modalMedia.textContent = "";
      modalMedia.appendChild(productImage(product.image_url, product.name));
    }
    if (modalCategory) modalCategory.textContent = productCategory(product);
    if (modalName) modalName.textContent = product.name;
    if (modalPrice) modalPrice.textContent = formatMoney(product.price);
    if (modalStock) {
      modalStock.className = inStock ? "stock" : "stock out";
      modalStock.textContent = inStock ? "In stock" : "Out of stock";
    }
    if (modalDesc) {
      const hasDescription = product.description && product.description.trim() !== "";
      modalDesc.textContent = hasDescription ? product.description : "No description yet.";
      modalDesc.classList.toggle("muted", !hasDescription);
    }
    if (modalQty) {
      modalQty.value = "1";
      modalQty.max = String(Math.max(product.stock, 1));
      modalQty.disabled = !inStock;
    }
    if (modalAdd) {
      modalAdd.disabled = !inStock;
      modalAdd.textContent = inStock ? "Add to cart" : "Out of stock";
    }
    hideMessage(modalMsg);

    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function closeDialog() {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  if (closeButton) closeButton.addEventListener("click", closeDialog);

  // Clicking the dark backdrop (the dialog element itself) closes it.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog();
  });

  if (modalAdd) {
    modalAdd.addEventListener("click", async () => {
      if (!current) return;

      const quantity = Number.parseInt(modalQty ? modalQty.value : "1", 10);
      if (!Number.isInteger(quantity) || quantity < 1) {
        showMessage(modalMsg, "Choose a quantity of 1 or more.", "error");
        return;
      }

      modalAdd.disabled = true;
      const result = await addToCart(current, quantity);
      modalAdd.disabled = false;

      if (result.login) {
        window.location.href = "login.html?next=" + encodeURIComponent("index.html");
        return;
      }

      showMessage(modalMsg, result.message, result.ok ? "success" : "error");
      if (result.ok) {
        if (modalQty) modalQty.value = "1";
        refreshCartBadge().catch(() => {});
      }
    });
  }

  // ---------------------------------------------------------------- events
  // Header search: filters as you type on the catalog page.
  document.addEventListener("input", (event) => {
    if (event.target && event.target.id === "site-search") {
      state.q = event.target.value;
      applyFilters();
    }
  });

  // Submitting the header search must not reload the page here.
  document.addEventListener("submit", (event) => {
    if (event.target && event.target.classList && event.target.classList.contains("nav-search")) {
      event.preventDefault();
    }
  });

  // Category strip: stays on the page and filters instead of navigating.
  document.addEventListener("click", (event) => {
    const link = event.target.closest ? event.target.closest(".cat-strip a") : null;
    if (!link || !link.dataset.category) return;
    event.preventDefault();
    state.category = link.dataset.category;
    syncStrip();
    applyFilters();
  });

  if (clearButton) {
    clearButton.addEventListener("click", () => {
      state.q = "";
      state.category = CATEGORY_LABELS[0];
      const searchInput = document.getElementById("site-search");
      if (searchInput) searchInput.value = "";
      syncStrip();
      applyFilters();
    });
  }
}
