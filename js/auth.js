// Phase 3: session helpers, role checks, nav bar, and the login page forms.
//
// Every page imports from here, so the auth logic lives in one place instead
// of being copied into each .html file.
import { supabase } from "./supabase.js";

// ---------------------------------------------------------------------------
// Session helpers
// ---------------------------------------------------------------------------

// Returns the logged-in user, or null when nobody is signed in.
// supabase.auth.getUser() checks with the server, so this is trustworthy
// (unlike reading localStorage, which a user could edit).
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    // "Auth session missing!" is normal for guests — not worth logging.
    if (error.name !== "AuthSessionMissingError") console.error(error);
    return null;
  }
  return data.user ?? null;
}

// Returns { role, full_name } for the logged-in user, or null.
// The role is what decides whether the admin UI is shown.
export async function getCurrentProfile() {
  const user = await getCurrentUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Could not load profile:", error.message);
    return null;
  }
  return data;
}

// Use on pages that need a logged-in user. Sends guests to the login page
// and returns null, so the caller can stop working.
export async function requireLogin() {
  const user = await getCurrentUser();
  if (!user) {
    window.location.replace("login.html");
    return null;
  }
  return user;
}

// Use on admin-only pages. Guests go to the login page; signed-in users
// without the admin role go back to the catalog with a warning.
export async function requireAdmin() {
  const user = await requireLogin();
  if (!user) return null;

  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") {
    alert("Access denied. This page is for admins only.");
    window.location.replace("index.html");
    return null;
  }
  return { user, profile };
}

// Sign out, then go to the login page.
export async function logout() {
  await supabase.auth.signOut();
  window.location.replace("login.html");
}

// ---------------------------------------------------------------------------
// Nav bar
// ---------------------------------------------------------------------------

// Category strip labels, in display order. The first one shows everything.
// catalog.js imports this list so the strip and the filter never drift apart.
export const CATEGORY_LABELS = [
  "All products",
  "Electronics",
  "Home & Living",
  "Fashion",
  "Books",
  "Sports",
];

// Fills the small count beside the Cart link. Does nothing when the visitor is
// logged out or the cart cannot be read.
async function fillCartBadge(user) {
  const badge = document.getElementById("cart-badge");
  if (!badge || !user) return;

  const { data, error } = await supabase
    .from("cart_items")
    .select("quantity")
    .eq("user_id", user.id);

  if (error || !data) return;

  const count = data.reduce((total, row) => total + (Number(row.quantity) || 0), 0);
  badge.textContent = count > 99 ? "99+" : String(count);
  badge.hidden = count === 0;
}

// Used after adding to the cart so the badge updates without a reload.
export async function refreshCartBadge() {
  const user = await getCurrentUser();
  if (user) {
    await fillCartBadge(user);
    return;
  }
  const badge = document.getElementById("cart-badge");
  if (badge) badge.hidden = true;
}

// Draws the nav into <div id="nav">. Builds real elements instead of an HTML
// string so nothing from the database can be injected as markup.
export async function buildNav() {
  const nav = document.getElementById("nav");
  if (!nav) return;

  const user = await getCurrentUser();
  const profile = user ? await getCurrentProfile() : null;

  nav.textContent = "";

  // The whole site header: dark top bar, then the category strip. Built as a
  // <header> so every page gets a semantic banner without editing six files.
  const header = document.createElement("header");
  header.className = "site-header";

  const topbar = document.createElement("div");
  topbar.className = "topbar";

  const brand = document.createElement("a");
  brand.href = "index.html";
  brand.className = "nav-brand";
  brand.textContent = "Kartify";
  topbar.appendChild(brand);

  // Search is visual only, to be wired later.
  // Submitting reloads the catalog with ?q= in the URL; nothing reads it.
  const search = document.createElement("form");
  search.className = "nav-search";
  search.setAttribute("role", "search");
  search.setAttribute("aria-label", "Search products");
  search.action = "index.html";
  search.method = "get";

  const searchLabel = document.createElement("label");
  searchLabel.className = "visually-hidden";
  searchLabel.setAttribute("for", "site-search");
  searchLabel.textContent = "Search products";
  search.appendChild(searchLabel);

  const searchInput = document.createElement("input");
  searchInput.id = "site-search";
  searchInput.className = "nav-search-input";
  searchInput.type = "search";
  searchInput.name = "q";
  searchInput.placeholder = "Search Kartify";
  searchInput.autocomplete = "off";
  // Keep ?q= in the box when a search was submitted from another page.
  const startQuery = new URLSearchParams(window.location.search).get("q");
  if (startQuery) searchInput.value = startQuery;
  search.appendChild(searchInput);

  const searchButton = document.createElement("button");
  searchButton.type = "submit";
  searchButton.className = "nav-search-btn";
  searchButton.setAttribute("aria-label", "Search");

  // Magnifying glass, drawn with inline SVG (no icon library).
  const svgNs = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(svgNs, "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("width", "18");
  icon.setAttribute("height", "18");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "2.2");
  icon.setAttribute("stroke-linecap", "round");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("focusable", "false");

  const lens = document.createElementNS(svgNs, "circle");
  lens.setAttribute("cx", "11");
  lens.setAttribute("cy", "11");
  lens.setAttribute("r", "7");
  icon.appendChild(lens);

  const handle = document.createElementNS(svgNs, "path");
  handle.setAttribute("d", "M16.5 16.5 21 21");
  icon.appendChild(handle);

  searchButton.appendChild(icon);
  search.appendChild(searchButton);
  topbar.appendChild(search);

  // Right-hand side: the menu button (small screens) and the nav links.
  const actions = document.createElement("div");
  actions.className = "topbar-actions";

  const menuButton = document.createElement("button");
  menuButton.type = "button";
  menuButton.className = "nav-toggle";
  menuButton.setAttribute("aria-label", "Menu");
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-controls", "main-nav");
  for (let i = 0; i < 3; i += 1) {
    const line = document.createElement("span");
    line.className = "nav-toggle-bar";
    menuButton.appendChild(line);
  }
  actions.appendChild(menuButton);

  // A real <nav> element (not a plain div) with a label for screen readers.
  const bar = document.createElement("nav");
  bar.className = "nav";
  bar.id = "main-nav";
  bar.setAttribute("aria-label", "Main navigation");
  actions.appendChild(bar);
  topbar.appendChild(actions);

  menuButton.addEventListener("click", () => {
    const open = bar.classList.toggle("is-open");
    menuButton.setAttribute("aria-expanded", String(open));
  });

  // Which page is open? Used only to highlight the matching link.
  const currentPage = window.location.pathname.split("/").pop() || "index.html";

  function addLink(label, href, extraClass) {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = label;
    if (extraClass) a.classList.add(extraClass);
    if (href === currentPage) {
      a.classList.add("active");
      a.setAttribute("aria-current", "page");
    }
    bar.appendChild(a);
    return a;
  }

  if (user) {
    // "Catalog" is not repeated here: the category strip's first chip
    // ("All products") is the catalog. The cart link carries the item count.
    const cartLink = addLink("Cart", "cart.html");
    const cartBadge = document.createElement("span");
    cartBadge.className = "cart-badge";
    cartBadge.id = "cart-badge";
    cartBadge.hidden = true;
    cartLink.appendChild(cartBadge);

    addLink("My Orders", "orders.html");

    // Admin link only for admins. Hiding it is a convenience, not security —
    // the real protection is RLS (Phase 4) plus requireAdmin() above.
    if (profile && profile.role === "admin") addLink("Admin", "admin.html", "nav-admin");

    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.className = "nav-logout";
    logoutButton.textContent = "Logout";
    logoutButton.addEventListener("click", logout);
    bar.appendChild(logoutButton);
  } else {
    addLink("Login", "login.html");
  }

  // Category strip: every link really filters the catalog. On index.html
  // catalog.js intercepts the click and filters in place; on the other pages
  // the link opens the catalog with that category already selected.
  const strip = document.createElement("nav");
  strip.className = "cat-strip";
  strip.setAttribute("aria-label", "Product categories");

  for (const label of CATEGORY_LABELS) {
    const link = document.createElement("a");
    link.href = "index.html?category=" + encodeURIComponent(label);
    link.textContent = label;
    link.dataset.category = label;
    strip.appendChild(link);
  }

  header.appendChild(topbar);
  header.appendChild(strip);
  nav.appendChild(header);

  // The badge needs one extra query; the header is already on screen.
  if (user) await fillCartBadge(user);
}

// ---------------------------------------------------------------------------
// Login page forms (used only by login.html)
// ---------------------------------------------------------------------------

// Reads the ?next= page that sent the visitor to the login page, so they can
// be returned there after logging in. Only a page inside this app is allowed
// (no "https://…", no "//elsewhere.com"), which stops the link from being used
// to bounce someone to another site.
function safeNextPage() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next) return null;
  return /^[a-z]+\.html(\?[^#]*)?$/i.test(next) ? next : null;
}

// Turns Supabase's error text into something a person can act on.
function friendlyError(message) {
  const text = (message || "").toLowerCase();

  if (text.includes("invalid login credentials")) {
    return "Wrong email or password.";
  }
  if (text.includes("already registered") || text.includes("already been registered")) {
    return "That email is already registered. Try logging in instead.";
  }
  if (text.includes("email not confirmed")) {
    return "Please confirm your email first — check your inbox for the link.";
  }
  if (text.includes("password")) {
    return "Password problem: " + message;
  }
  return message || "Something went wrong. Please try again.";
}

function showMessage(element, text, kind) {
  element.textContent = text;
  element.className = "msg " + kind;
  element.hidden = false; // the <p> starts hidden in the HTML
}

// Wires up the Login and Sign up forms on login.html.
export function initLoginPage() {
  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  if (!loginForm || !signupForm) return;

  const loginMsg = document.getElementById("login-msg");
  const signupMsg = document.getElementById("signup-msg");

  // --- Login -------------------------------------------------------------
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = loginForm.querySelector("button[type=submit]");
    button.disabled = true;
    showMessage(loginMsg, "Logging in…", "info");

    const { error } = await supabase.auth.signInWithPassword({
      email: loginForm.email.value.trim(),
      password: loginForm.password.value,
    });

    button.disabled = false;

    if (error) {
      showMessage(loginMsg, friendlyError(error.message), "error");
      return;
    }

    showMessage(loginMsg, "Logged in. Redirecting…", "success");
    // Go back to the page that asked for the login (e.g. a product), or home.
    window.location.replace(safeNextPage() || "index.html");
  });

  // --- Sign up -----------------------------------------------------------
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = signupForm.querySelector("button[type=submit]");
    button.disabled = true;
    showMessage(signupMsg, "Creating account…", "info");

    const fullName = signupForm.fullname.value.trim();

    const { data, error } = await supabase.auth.signUp({
      email: signupForm.email.value.trim(),
      password: signupForm.password.value,
      // options.data goes into auth.users.raw_user_meta_data; the
      // handle_new_user() trigger reads it to fill profiles.full_name.
      options: { data: { full_name: fullName } },
    });

    button.disabled = false;

    if (error) {
      showMessage(signupMsg, friendlyError(error.message), "error");
      return;
    }

    // If email confirmation is switched on in Supabase, signUp returns a
    // user but no session yet, so there is nothing to redirect into.
    if (!data.session) {
      showMessage(
        signupMsg,
        "Account created. Check your email to confirm it, then log in.",
        "success"
      );
      signupForm.reset();
      return;
    }

    showMessage(signupMsg, "Account created. Redirecting…", "success");
    window.location.replace("index.html");
  });
}
