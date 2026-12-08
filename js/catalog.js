// The catalog shown on index.html.
//
// Product data lives in one array at the top of this file. Filtering by
// category, searching, the live count and the detail dialog all read from it.
import { supabase } from "./supabase.js";
import { formatMoney, hideMessage, productImage, showMessage } from "./ui.js";
import { CATEGORIES, getCurrentProfile, refreshCartBadge } from "./auth.js";
import { addToCart } from "./cart.js";

// ---------------------------------------------------------------------------
// PRODUCTS
//
// To add a product, append one object to this array. Give it a new unique id,
// set category to one of "electronics", "home-living", "fashion", "books" or
// "sports", and point image at a file under images/products/ (a missing file
// falls back to a neutral placeholder showing the product name).
//
// The cart and checkout still live in Supabase, so a product has to exist in
// the products table before it can be saved to a cart; the code matches catalog
// items to that table by name.
// ---------------------------------------------------------------------------
const PRODUCTS = [
  // ---------------------------------------------------------- Electronics
  {
    id: 1,
    name: "Mechanical Keyboard",
    category: "electronics",
    price: 109.0,
    stock: 12,
    image: "images/products/1.jpg",
    description: "Compact RGB keyboard with hot-swappable switches.",
    rating: 4.6,
  },
  {
    id: 2,
    name: "USB-C Hub",
    category: "electronics",
    price: 39.5,
    stock: 40,
    image: "images/products/2.jpg",
    description: "Seven-in-one hub with HDMI, USB 3.0 and an SD card reader.",
    rating: 4.3,
  },
  {
    id: 3,
    name: "4K Webcam",
    category: "electronics",
    price: 89.0,
    stock: 0,
    image: "images/products/3.jpg",
    description: "Ultra HD webcam with auto light correction.",
    rating: 4.1,
  },
  {
    id: 4,
    name: "Power Bank 20000mAh",
    category: "electronics",
    price: 36.5,
    stock: 33,
    image: "images/products/4.jpg",
    description: "Fast-charging battery pack with two USB outputs.",
    rating: 4.2,
  },
  {
    id: 5,
    name: "Wireless Headphones",
    category: "electronics",
    price: 79.99,
    stock: 25,
    image: "images/products/5.jpg",
    description: "Over-ear Bluetooth headphones with 30-hour battery life.",
    rating: 4.4,
  },
  {
    id: 6,
    name: "Noise-Cancelling Headphones",
    category: "electronics",
    price: 149.0,
    stock: 0,
    image: "images/products/6.jpg",
    description: "Over-ear headphones with adaptive noise cancelling and a travel case.",
    rating: 4.7,
  },
  {
    id: 7,
    name: "Compact Wireless Mouse",
    category: "electronics",
    price: 24.99,
    stock: 48,
    image: "images/products/7.jpg",
    description: "Silent-click mouse with a 1600 DPI sensor and a USB receiver.",
    rating: 4.2,
  },
  {
    id: 8,
    name: "27-inch QHD Monitor",
    category: "electronics",
    price: 259.0,
    stock: 9,
    image: "images/products/8.jpg",
    description: "165 Hz gaming monitor with a slim bezel and a height-adjustable stand.",
    rating: 4.5,
  },
  {
    id: 9,
    name: "10-inch Android Tablet",
    category: "electronics",
    price: 219.0,
    stock: 14,
    image: "images/products/9.jpg",
    description: "Lightweight tablet with 128 GB storage for reading and streaming.",
    rating: 4.0,
  },
  {
    id: 10,
    name: "Bluetooth Speaker Mini",
    category: "electronics",
    price: 44.5,
    stock: 36,
    image: "images/products/10.jpg",
    description: "Pocket speaker with a rubberised shell and 10-hour playtime.",
    rating: 4.3,
  },
  {
    id: 11,
    name: "1TB Portable SSD",
    category: "electronics",
    price: 119.0,
    stock: 21,
    image: "images/products/11.jpg",
    description: "Palm-sized drive with USB-C transfers up to 1050 MB/s.",
    rating: 4.7,
  },
  {
    id: 12,
    name: "Wi-Fi 6 Router",
    category: "electronics",
    price: 94.0,
    stock: 17,
    image: "images/products/12.jpg",
    description: "Dual-band router that comfortably covers a two-bedroom flat.",
    rating: 4.1,
  },
  {
    id: 13,
    name: "USB-C Fast Charger",
    category: "electronics",
    price: 29.99,
    stock: 60,
    image: "images/products/13.jpg",
    description: "65 W charger that powers a laptop and a phone at the same time.",
    rating: 4.4,
  },
  {
    id: 14,
    name: "Full HD Streaming Webcam",
    category: "electronics",
    price: 69.0,
    stock: 23,
    image: "images/products/14.jpg",
    description: "1080p webcam with a built-in privacy shutter.",
    rating: 3.9,
  },
  {
    id: 15,
    name: "Mechanical Numpad",
    category: "electronics",
    price: 39.0,
    stock: 26,
    image: "images/products/15.jpg",
    description: "Hot-swappable number pad with tactile switches.",
    rating: 4.2,
  },
  {
    id: 16,
    name: "Smart Watch Series 5",
    category: "electronics",
    price: 179.0,
    stock: 11,
    image: "images/products/16.jpg",
    description: "Fitness tracking, a heart-rate sensor and a week of battery life.",
    rating: 4.5,
  },
  {
    id: 17,
    name: "Braided USB-C Cable",
    category: "electronics",
    price: 14.99,
    stock: 90,
    image: "images/products/17.jpg",
    description: "Two-metre braided cable rated for 100 W charging.",
    rating: 4.3,
  },

  // ---------------------------------------------------------- Home & Living
  {
    id: 18,
    name: "Electric Kettle",
    category: "home-living",
    price: 42.0,
    stock: 16,
    image: "images/products/18.jpg",
    description: "1.7-litre kettle with auto shut-off and a keep-warm base.",
    rating: 4.4,
  },
  {
    id: 19,
    name: "Pour-Over Coffee Kettle",
    category: "home-living",
    price: 58.0,
    stock: 12,
    image: "images/products/19.jpg",
    description: "Gooseneck spout and a built-in thermometer for slow pours.",
    rating: 4.6,
  },
  {
    id: 20,
    name: "Adjustable Desk Lamp",
    category: "home-living",
    price: 32.0,
    stock: 22,
    image: "images/products/20.jpg",
    description: "LED lamp with five brightness levels and a USB charging port.",
    rating: 4.3,
  },
  {
    id: 21,
    name: "Linen Bedsheet Set",
    category: "home-living",
    price: 84.0,
    stock: 0,
    image: "images/products/21.jpg",
    description: "Washed linen sheets, a duvet cover and two pillowcases in a queen size.",
    rating: 4.5,
  },
  {
    id: 22,
    name: "Storage Box Set",
    category: "home-living",
    price: 27.5,
    stock: 40,
    image: "images/products/22.jpg",
    description: "Three stackable fabric boxes with stitched handles.",
    rating: 4.1,
  },
  {
    id: 23,
    name: "Cast Iron Skillet",
    category: "home-living",
    price: 49.0,
    stock: 18,
    image: "images/products/23.jpg",
    description: "Pre-seasoned 26 cm pan that goes from the hob straight into the oven.",
    rating: 4.7,
  },
  {
    id: 24,
    name: "Stoneware Dinner Plates",
    category: "home-living",
    price: 64.0,
    stock: 15,
    image: "images/products/24.jpg",
    description: "Set of four matte-glazed plates that are dishwasher safe.",
    rating: 4.4,
  },
  {
    id: 25,
    name: "Terracotta Plant Pot",
    category: "home-living",
    price: 18.5,
    stock: 44,
    image: "images/products/25.jpg",
    description: "Hand-thrown 16 cm pot with a drainage hole and a saucer.",
    rating: 4.2,
  },
  {
    id: 26,
    name: "Minimalist Wall Clock",
    category: "home-living",
    price: 35.0,
    stock: 25,
    image: "images/products/26.jpg",
    description: "Silent quartz clock with a brushed metal face.",
    rating: 4.0,
  },
  {
    id: 27,
    name: "Velvet Cushion Cover",
    category: "home-living",
    price: 22.0,
    stock: 52,
    image: "images/products/27.jpg",
    description: "45 cm square cover with a hidden zip; inserts are sold separately.",
    rating: 4.1,
  },
  {
    id: 28,
    name: "Insulated Water Bottle",
    category: "home-living",
    price: 24.0,
    stock: 70,
    image: "images/products/28.jpg",
    description: "Stainless steel bottle that keeps drinks cold for 24 hours.",
    rating: 4.5,
  },
  {
    id: 29,
    name: "Stainless Steel Tumbler",
    category: "home-living",
    price: 19.5,
    stock: 65,
    image: "images/products/29.jpg",
    description: "Double-walled tumbler with a slide-close lid.",
    rating: 4.3,
  },
  {
    id: 30,
    name: "Bamboo Cutlery Set",
    category: "home-living",
    price: 16.0,
    stock: 38,
    image: "images/products/30.jpg",
    description: "Fork, knife, spoon and straw in a cotton travel pouch.",
    rating: 3.9,
  },

  // --------------------------------------------------------------- Fashion
  {
    id: 31,
    name: "Graphic Tee",
    category: "fashion",
    price: 21.0,
    stock: 55,
    image: "images/products/31.jpg",
    description: "100% cotton tee with a screen-printed chest graphic.",
    rating: 4.2,
  },
  {
    id: 32,
    name: "Sunglasses",
    category: "fashion",
    price: 45.0,
    stock: 26,
    image: "images/products/32.jpg",
    description: "Polarised UV400 lenses with a slim metal frame.",
    rating: 4.3,
  },
  {
    id: 33,
    name: "Backpack",
    category: "fashion",
    price: 59.99,
    stock: 18,
    image: "images/products/33.jpg",
    description: "Water-resistant backpack with a padded 15-inch laptop sleeve.",
    rating: 4.5,
  },
  {
    id: 34,
    name: "Oversized Cotton Hoodie",
    category: "fashion",
    price: 54.0,
    stock: 32,
    image: "images/products/34.jpg",
    description: "Heavyweight brushed fleece hoodie with a relaxed fit.",
    rating: 4.4,
  },
  {
    id: 35,
    name: "Slim Fit Jeans",
    category: "fashion",
    price: 69.0,
    stock: 28,
    image: "images/products/35.jpg",
    description: "Stretch denim jeans with a tapered leg.",
    rating: 4.1,
  },
  {
    id: 36,
    name: "Canvas Sneakers",
    category: "fashion",
    price: 58.0,
    stock: 24,
    image: "images/products/36.jpg",
    description: "Low-top canvas shoes with a vulcanised rubber sole.",
    rating: 4.2,
  },
  {
    id: 37,
    name: "Six-Panel Baseball Cap",
    category: "fashion",
    price: 26.0,
    stock: 60,
    image: "images/products/37.jpg",
    description: "Cotton twill cap with an adjustable brass buckle.",
    rating: 4.0,
  },
  {
    id: 38,
    name: "Leather Belt",
    category: "fashion",
    price: 34.0,
    stock: 41,
    image: "images/products/38.jpg",
    description: "Full-grain leather belt with a brushed steel buckle.",
    rating: 4.3,
  },
  {
    id: 39,
    name: "Bifold Leather Wallet",
    category: "fashion",
    price: 29.0,
    stock: 47,
    image: "images/products/39.jpg",
    description: "Slim wallet with six card slots and a note pocket.",
    rating: 4.4,
  },
  {
    id: 40,
    name: "Field Watch",
    category: "fashion",
    price: 129.0,
    stock: 9,
    image: "images/products/40.jpg",
    description: "40 mm stainless steel watch with a sapphire crystal.",
    rating: 4.6,
  },
  {
    id: 41,
    name: "Lightweight Rain Jacket",
    category: "fashion",
    price: 89.0,
    stock: 19,
    image: "images/products/41.jpg",
    description: "Packable shell with taped seams and a stowable hood.",
    rating: 4.2,
  },
  {
    id: 42,
    name: "Crew Socks Five Pack",
    category: "fashion",
    price: 18.0,
    stock: 75,
    image: "images/products/42.jpg",
    description: "Cushioned cotton-blend socks with a reinforced heel.",
    rating: 4.1,
  },
  {
    id: 43,
    name: "Corduroy Overshirt",
    category: "fashion",
    price: 74.0,
    stock: 0,
    image: "images/products/43.jpg",
    description: "Brushed corduroy shirt jacket with patch pockets.",
    rating: 4.0,
  },
  {
    id: 44,
    name: "Woven Straw Hat",
    category: "fashion",
    price: 31.0,
    stock: 22,
    image: "images/products/44.jpg",
    description: "Wide-brim straw hat with a cotton band.",
    rating: 3.7,
  },

  // ----------------------------------------------------------------- Books
  {
    id: 45,
    name: "Board Game",
    category: "books",
    price: 24.99,
    stock: 14,
    image: "images/products/45.jpg",
    description: "Family strategy game for two to six players.",
    rating: 4.4,
  },
  {
    id: 46,
    name: "Clean Code",
    category: "books",
    price: 32.0,
    stock: 20,
    image: "images/products/46.jpg",
    description: "Robert C. Martin on writing code that other people can read.",
    rating: 4.8,
  },
  {
    id: 47,
    name: "The Pragmatic Programmer",
    category: "books",
    price: 38.5,
    stock: 15,
    image: "images/products/47.jpg",
    description: "Andrew Hunt and David Thomas on the habits behind good software.",
    rating: 4.7,
  },
  {
    id: 48,
    name: "Designing Data-Intensive Applications",
    category: "books",
    price: 44.0,
    stock: 12,
    image: "images/products/48.jpg",
    description: "Martin Kleppmann on the systems behind reliable data pipelines.",
    rating: 4.9,
  },
  {
    id: 49,
    name: "Refactoring",
    category: "books",
    price: 41.0,
    stock: 10,
    image: "images/products/49.jpg",
    description: "Martin Fowler on improving the design of existing code.",
    rating: 4.6,
  },
  {
    id: 50,
    name: "The Design of Everyday Things",
    category: "books",
    price: 22.99,
    stock: 24,
    image: "images/products/50.jpg",
    description: "Don Norman on why some objects feel obvious and others do not.",
    rating: 4.5,
  },
  {
    id: 51,
    name: "Atomic Habits",
    category: "books",
    price: 19.99,
    stock: 40,
    image: "images/products/51.jpg",
    description: "James Clear on building small habits that actually last.",
    rating: 4.8,
  },
  {
    id: 52,
    name: "Deep Work",
    category: "books",
    price: 17.5,
    stock: 28,
    image: "images/products/52.jpg",
    description: "Cal Newport on focused work in a distracted world.",
    rating: 4.4,
  },
  {
    id: 53,
    name: "The Midnight Library",
    category: "books",
    price: 14.99,
    stock: 33,
    image: "images/products/53.jpg",
    description: "Matt Haig's novel about the lives you might have lived.",
    rating: 4.1,
  },
  {
    id: 54,
    name: "Project Hail Mary",
    category: "books",
    price: 16.99,
    stock: 26,
    image: "images/products/54.jpg",
    description: "Andy Weir's science fiction story of a lone astronaut.",
    rating: 4.7,
  },
  {
    id: 55,
    name: "Sapiens",
    category: "books",
    price: 21.0,
    stock: 18,
    image: "images/products/55.jpg",
    description: "Yuval Noah Harari's history of humankind.",
    rating: 4.3,
  },
  {
    id: 56,
    name: "Educated",
    category: "books",
    price: 15.5,
    stock: 22,
    image: "images/products/56.jpg",
    description: "Tara Westover's memoir of teaching herself out of isolation.",
    rating: 4.6,
  },

  // ---------------------------------------------------------------- Sports
  {
    id: 57,
    name: "Running Shoes",
    category: "sports",
    price: 94.99,
    stock: 20,
    image: "images/products/57.jpg",
    description: "Lightweight cushioned shoes built for daily road runs.",
    rating: 4.5,
  },
  {
    id: 58,
    name: "Non-Slip Yoga Mat",
    category: "sports",
    price: 34.0,
    stock: 30,
    image: "images/products/58.jpg",
    description: "6 mm mat with a textured grip and a carry strap.",
    rating: 4.5,
  },
  {
    id: 59,
    name: "Adjustable Dumbbell Pair",
    category: "sports",
    price: 89.0,
    stock: 12,
    image: "images/products/59.jpg",
    description: "Two dumbbells that switch from 2 to 10 kg with a twist.",
    rating: 4.4,
  },
  {
    id: 60,
    name: "Speed Skipping Rope",
    category: "sports",
    price: 15.0,
    stock: 55,
    image: "images/products/60.jpg",
    description: "Ball-bearing handles and an adjustable steel cable.",
    rating: 4.2,
  },
  {
    id: 61,
    name: "Match Football Size 5",
    category: "sports",
    price: 29.0,
    stock: 34,
    image: "images/products/61.jpg",
    description: "Hand-stitched ball with a water-resistant outer.",
    rating: 4.3,
  },
  {
    id: 62,
    name: "English Willow Cricket Bat",
    category: "sports",
    price: 119.0,
    stock: 8,
    image: "images/products/62.jpg",
    description: "Ready-to-play bat with a light pick-up and a full cane handle.",
    rating: 4.6,
  },
  {
    id: 63,
    name: "Insulated Sports Bottle",
    category: "sports",
    price: 21.0,
    stock: 62,
    image: "images/products/63.jpg",
    description: "Squeeze bottle with a one-way cap that keeps cold for hours.",
    rating: 4.1,
  },
  {
    id: 64,
    name: "Padded Cycling Gloves",
    category: "sports",
    price: 27.0,
    stock: 29,
    image: "images/products/64.jpg",
    description: "Half-finger gloves with gel padding and a pull-off tab.",
    rating: 4.0,
  },
  {
    id: 65,
    name: "Resistance Band Set",
    category: "sports",
    price: 24.5,
    stock: 48,
    image: "images/products/65.jpg",
    description: "Five latex bands from light to extra heavy with a door anchor.",
    rating: 4.5,
  },
  {
    id: 66,
    name: "Carbon Tennis Racket",
    category: "sports",
    price: 139.0,
    stock: 6,
    image: "images/products/66.jpg",
    description: "300 g frame with a balanced feel for club players.",
    rating: 4.7,
  },
  {
    id: 67,
    name: "Badminton Racket Set",
    category: "sports",
    price: 49.0,
    stock: 17,
    image: "images/products/67.jpg",
    description: "Two rackets, three shuttles and a carry bag.",
    rating: 4.2,
  },
  {
    id: 68,
    name: "Ankle Support Brace",
    category: "sports",
    price: 16.0,
    stock: 40,
    image: "images/products/68.jpg",
    description: "Elastic brace with an adjustable strap for sprains.",
    rating: 3.8,
  },
];

// ---------------------------------------------------------------------------
// Catalog page
// ---------------------------------------------------------------------------

// The hash is the source of truth for the category, so refresh and the back
// button both restore the last filter.
function categoryFromHash() {
  const slug = window.location.hash.replace(/^#/, "");
  return CATEGORIES.some((item) => item.slug === slug) ? slug : "all";
}

function categoryLabel(slug) {
  const found = CATEGORIES.find((item) => item.slug === slug);
  return found ? found.label : "All products";
}

export function initCatalog() {
  const list = document.getElementById("product-list");
  const message = document.getElementById("catalog-msg");
  const resultsLine = document.getElementById("results-line");
  const heading = document.getElementById("catalog-title");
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
  const modalRating = document.getElementById("modal-rating");
  const modalStock = document.getElementById("modal-stock");
  const modalDesc = document.getElementById("modal-desc");
  const modalQty = document.getElementById("modal-qty");
  const modalAdd = document.getElementById("modal-add");
  const modalMsg = document.getElementById("modal-msg");
  const closeButton = document.getElementById("modal-close");

  const params = new URLSearchParams(window.location.search);
  const state = {
    q: (params.get("q") || "").trim(),
    category: categoryFromHash(),
  };

  let current = null; // the product shown in the dialog

  message.hidden = true;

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
  function visibleProducts() {
    const query = state.q.trim().toLowerCase();

    return PRODUCTS.filter((product) => {
      if (state.category !== "all" && product.category !== state.category) return false;
      if (!query) return true;
      const haystack = (product.name + " " + product.description).toLowerCase();
      return haystack.includes(query);
    });
  }

  // The one place the grid is drawn. Every filter ends up here.
  function renderProducts(items) {
    list.textContent = "";
    if (emptyState) emptyState.hidden = items.length > 0;

    if (heading) {
      heading.textContent = state.category === "all" ? "Featured products" : categoryLabel(state.category);
    }

    if (resultsLine) {
      resultsLine.textContent =
        items.length === PRODUCTS.length
          ? "Showing " + items.length + " products"
          : "Showing " + items.length + " of " + PRODUCTS.length + " products";
    }

    if (items.length === 0) {
      const categoryEmpty =
        state.category !== "all" &&
        !PRODUCTS.some((product) => product.category === state.category);

      if (emptyTitle) {
        emptyTitle.textContent = categoryEmpty
          ? "No products in this category yet."
          : "No products match your search.";
      }
      if (emptyNote) {
        emptyNote.textContent = categoryEmpty
          ? "Try another category, or browse everything."
          : "Try another word or browse every category.";
      }
      return;
    }

    for (const product of items) list.appendChild(buildCard(product));
  }

  function applyFilters() {
    renderProducts(visibleProducts());
  }

  function syncStrip() {
    for (const link of document.querySelectorAll(".cat-strip a")) {
      const active = link.dataset.category === state.category;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  }

  function update() {
    syncStrip();
    applyFilters();
  }

  // Changing the hash re-renders through the hashchange listener, which is
  // also what makes the browser's back button restore the previous category.
  function selectCategory(slug) {
    if (window.location.hash.replace(/^#/, "") === slug) {
      state.category = slug;
      update();
      return;
    }
    window.location.hash = slug;
  }

  function updateQueryParam() {
    const next = new URLSearchParams();
    if (state.q.trim()) next.set("q", state.q.trim());
    const query = next.toString();
    const url = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
    window.history.replaceState(null, "", url);
  }

  // ----------------------------------------------------------------- cards
  function buildCard(product) {
    const card = document.createElement("article");
    card.className = "product-card";
    const inStock = product.stock > 0;
    if (!inStock) card.classList.add("is-out");

    const media = document.createElement("button");
    media.type = "button";
    media.className = "card-media";
    media.setAttribute("aria-label", "View details for " + product.name);
    media.appendChild(productImage(product.image, product.name));
    media.addEventListener("click", () => openDialog(product));
    card.appendChild(media);

    const body = document.createElement("div");
    body.className = "card-body";

    const category = document.createElement("p");
    category.className = "card-category";
    category.textContent = categoryLabel(product.category);
    body.appendChild(category);

    const cardHeading = document.createElement("h3");
    cardHeading.className = "product-name";
    const titleButton = document.createElement("button");
    titleButton.type = "button";
    titleButton.className = "card-title";
    titleButton.textContent = product.name; // text, never markup
    titleButton.addEventListener("click", () => openDialog(product));
    cardHeading.appendChild(titleButton);
    body.appendChild(cardHeading);

    const price = document.createElement("p");
    price.className = "price";
    price.textContent = formatMoney(product.price);
    body.appendChild(price);

    const rating = document.createElement("p");
    rating.className = "rating";
    rating.textContent = product.rating.toFixed(1) + " out of 5";
    body.appendChild(rating);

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
      modalMedia.appendChild(productImage(product.image, product.name));
    }
    if (modalCategory) modalCategory.textContent = categoryLabel(product.category);
    if (modalName) modalName.textContent = product.name;
    if (modalPrice) modalPrice.textContent = formatMoney(product.price);
    if (modalRating) modalRating.textContent = product.rating.toFixed(1) + " out of 5";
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

  // The cart lives in Supabase, so a catalog item is matched to its products
  // row by name before the cart write. Items that are not in the table yet
  // cannot be saved, and say so instead of failing with a database error.
  async function saveToCart(product, quantity) {
    const { data: stored, error } = await supabase
      .from("products")
      .select("id")
      .eq("name", product.name)
      .maybeSingle();

    if (error) return { ok: false, message: error.message };

    if (!stored) {
      return {
        ok: false,
        message:
          "This catalog item is not in the store database yet, so it cannot be saved to a cart. An admin can add it on the admin page.",
      };
    }

    return addToCart({ ...product, id: stored.id }, quantity);
  }

  if (closeButton) closeButton.addEventListener("click", closeDialog);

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
      const result = await saveToCart(current, quantity);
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
  // Category links: filter in place instead of jumping to another page.
  document.addEventListener("click", (event) => {
    const link = event.target.closest ? event.target.closest(".cat-strip a") : null;
    if (!link || !link.dataset.category) return;
    event.preventDefault();
    selectCategory(link.dataset.category);
  });

  // Browser back/forward, and any hash typed by hand.
  window.addEventListener("hashchange", () => {
    state.category = categoryFromHash();
    update();
  });

  // The header (and its category links) is built after an auth round trip, so
  // mark the active category once it is on screen.
  document.addEventListener("navready", () => syncStrip());

  // Header search filters as you type, alongside the active category.
  document.addEventListener("input", (event) => {
    if (event.target && event.target.id === "site-search") {
      state.q = event.target.value;
      applyFilters();
      updateQueryParam();
    }
  });

  // Submitting the header search must not reload the page here.
  document.addEventListener("submit", (event) => {
    if (event.target && event.target.classList && event.target.classList.contains("nav-search")) {
      event.preventDefault();
    }
  });

  if (clearButton) {
    clearButton.addEventListener("click", () => {
      state.q = "";
      const searchInput = document.getElementById("site-search");
      if (searchInput) searchInput.value = "";
      state.category = "all";
      if (window.location.hash !== "#all") window.location.hash = "all";
      else update();
      updateQueryParam();
    });
  }

  update();
}
