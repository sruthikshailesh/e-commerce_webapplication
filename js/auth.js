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

// Category strip, in display order. The first one shows everything. The slug is
// what the product data and the URL hash use; the label is what people read.
// catalog.js imports this list so the strip and the filter never drift apart.
export const CATEGORIES = [
  { slug: "all", label: "All products" },
  { slug: "electronics", label: "Electronics" },
  { slug: "home-living", label: "Home & Living" },
  { slug: "fashion", label: "Fashion" },
  { slug: "books", label: "Books" },
  { slug: "sports", label: "Sports" },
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

  for (const category of CATEGORIES) {
    const link = document.createElement("a");
    // The hash is the filter, so the link also works from other pages and can
    // be refreshed or bookmarked.
    link.href = "index.html#" + category.slug;
    link.textContent = category.label;
    link.dataset.category = category.slug;
    strip.appendChild(link);
  }

  header.appendChild(topbar);
  header.appendChild(strip);
  nav.appendChild(header);

  // The badge needs one extra query; the header is already on screen.
  if (user) await fillCartBadge(user);

  // The header is built after an auth round trip, so page scripts that style
  // these links (the catalog's active category) wait for this event.
  document.dispatchEvent(new CustomEvent("navready"));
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
    return "Email or password is incorrect.";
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

// ---------------------------------------------------------------------------
// Login page: tabs, inline validation, password toggle, and the two forms
// ---------------------------------------------------------------------------

// A deliberately simple address check: one @, a dot, no spaces. The browser's
// type="email" gives the same answer, but we run it ourselves because the forms
// are novalidate (we want our own messages, not the browser bubbles).
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

// The red banner above a form. Its icon is drawn by CSS (::before).
function showBanner(element, text, kind) {
  if (!element) return;
  element.textContent = text;
  element.className = "auth-banner " + (kind || "error");
  element.hidden = false;
}

function hideBanner(element) {
  if (!element) return;
  element.hidden = true;
  element.textContent = "";
}

// Paints one field's error, or clears it. Returns false when it is invalid.
function setFieldError(input, message) {
  if (!input) return true;
  const error = document.getElementById(input.id + "-error");

  if (!message) {
    input.removeAttribute("aria-invalid");
    if (error) {
      error.textContent = "";
      error.hidden = true;
    }
    return true;
  }

  input.setAttribute("aria-invalid", "true");
  if (error) {
    error.textContent = message;
    error.hidden = false;
  }
  return false;
}

// The rules for a single field. Called on blur and on submit only, so nothing
// turns red while somebody is still typing.
function validateField(input) {
  if (!input) return true;
  const value = input.value.trim();

  if (input.name === "fullname") {
    return setFieldError(input, value ? "" : "Enter your full name.");
  }

  if (input.name === "email") {
    if (!value) return setFieldError(input, "Enter your email address.");
    if (!EMAIL_PATTERN.test(value)) {
      return setFieldError(input, "Enter a valid email address.");
    }
    return setFieldError(input, "");
  }

  if (input.name === "confirm") {
    const password = input.form ? input.form.elements.password.value : "";
    if (!value) return setFieldError(input, "Re-enter your password.");
    if (value !== password) return setFieldError(input, "Passwords do not match.");
    return setFieldError(input, "");
  }

  // Password.
  if (!value) return setFieldError(input, "Enter your password.");
  // The length rule only applies to new accounts: an existing password may
  // predate the current policy.
  if (input.form && input.form.id === "signup-form" && value.length < MIN_PASSWORD) {
    return setFieldError(input, "Use at least " + MIN_PASSWORD + " characters.");
  }
  return setFieldError(input, "");
}

function validateForm(fields) {
  let valid = true;
  for (const input of fields) {
    if (!validateField(input)) valid = false;
  }
  return valid;
}

// Wires up the Login and Sign up forms on login.html.
export function initLoginPage() {
  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  if (!loginForm || !signupForm) return;

  const loginMsg = document.getElementById("login-msg");
  const signupMsg = document.getElementById("signup-msg");
  const signinPanel = document.getElementById("panel-signin");
  const signupPanel = document.getElementById("panel-signup");
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));

  // --- Tabs: click, plus arrow / Home / End keys --------------------------
  function selectTab(index) {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    if (signinPanel) signinPanel.hidden = index !== 0;
    if (signupPanel) signupPanel.hidden = index !== 1;
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectTab(index));
    tab.addEventListener("keydown", (event) => {
      let next = null;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      selectTab(next);
      tabs[next].focus();
    });
  });

  // --- Show / hide password ----------------------------------------------
  for (const button of document.querySelectorAll(".pw-toggle")) {
    button.addEventListener("click", () => {
      const target = document.getElementById(button.dataset.target);
      if (!target) return;

      const show = target.type === "password";
      target.type = show ? "text" : "password";
      button.setAttribute("aria-pressed", String(show));
      button.setAttribute("aria-label", show ? "Hide password" : "Show password");
      button.classList.toggle("is-on", show);

      // Two icons in the markup; only one is visible at a time.
      const eye = button.querySelector(".icon-eye");
      const eyeOff = button.querySelector(".icon-eye-off");
      if (eye) eye.hidden = show;
      if (eyeOff) eyeOff.hidden = !show;
    });
  }

  // --- Validation timing: on blur, and on submit --------------------------
  for (const form of [loginForm, signupForm]) {
    const banner = form === loginForm ? loginMsg : signupMsg;

    form.addEventListener(
      "blur",
      (event) => {
        const input = event.target;
        if (input && input.tagName === "INPUT") validateField(input);
      },
      true
    );

    // Typing only ever clears a banner; it never starts new validation.
    form.addEventListener("input", () => hideBanner(banner));
  }

  function setBusy(button, busy) {
    if (!button) return;
    button.disabled = busy;
    button.classList.toggle("is-loading", busy);
    if (busy) button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
  }

  // --- Login -------------------------------------------------------------
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideBanner(loginMsg);

    const emailInput = loginForm.elements.email;
    const passwordInput = loginForm.elements.password;
    if (!validateForm([emailInput, passwordInput])) {
      (emailInput.getAttribute("aria-invalid") ? emailInput : passwordInput).focus();
      return;
    }

    const button = loginForm.querySelector("button[type=submit]");
    setBusy(button, true);

    const { error } = await supabase.auth.signInWithPassword({
      email: emailInput.value.trim(),
      password: passwordInput.value,
    });

    setBusy(button, false);

    if (error) {
      showBanner(loginMsg, friendlyError(error.message));
      return;
    }

    showBanner(loginMsg, "Signed in. Redirecting…", "success");

    // Role comes from public.profiles.role (filled by the handle_new_user
    // trigger, defaulting to "user"). Admins land on the admin page; everyone
    // else goes back to the page that asked for a login, or to the catalog.
    const profile = await getCurrentProfile();
    const isAdmin = Boolean(profile && profile.role === "admin");
    const next = safeNextPage();
    window.location.replace(isAdmin ? "admin.html" : next || "index.html");
  });

  // --- Sign up -----------------------------------------------------------
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideBanner(signupMsg);

    const nameInput = signupForm.elements.fullname;
    const emailInput = signupForm.elements.email;
    const passwordInput = signupForm.elements.password;
    const confirmInput = signupForm.elements.confirm;

    if (!validateForm([nameInput, emailInput, passwordInput, confirmInput])) {
      const firstInvalid = [nameInput, emailInput, passwordInput, confirmInput].find(
        (input) => input.getAttribute("aria-invalid")
      );
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const button = signupForm.querySelector("button[type=submit]");
    setBusy(button, true);

    const { data, error } = await supabase.auth.signUp({
      email: emailInput.value.trim(),
      password: passwordInput.value,
      // options.data goes into auth.users.raw_user_meta_data; the
      // handle_new_user() trigger reads it to fill profiles.full_name.
      options: { data: { full_name: nameInput.value.trim() } },
    });

    setBusy(button, false);

    if (error) {
      showBanner(signupMsg, friendlyError(error.message));
      return;
    }

    // If email confirmation is switched on in Supabase, signUp returns a
    // user but no session yet, so there is nothing to redirect into.
    if (!data.session) {
      showBanner(
        signupMsg,
        "Account created. Check your email to confirm it, then sign in.",
        "success"
      );
      signupForm.reset();
      return;
    }

    showBanner(signupMsg, "Account created. Redirecting…", "success");
    window.location.replace("index.html");
  });
}
