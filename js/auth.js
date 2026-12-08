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

// Draws the nav into <div id="nav">. Builds real elements instead of an HTML
// string so nothing from the database can be injected as markup.
export async function buildNav() {
  const nav = document.getElementById("nav");
  if (!nav) return;

  const user = await getCurrentUser();
  const profile = user ? await getCurrentProfile() : null;

  nav.textContent = "";

  // A real <nav> element (not a plain div) with a label for screen readers.
  const bar = document.createElement("nav");
  bar.className = "nav";
  bar.setAttribute("aria-label", "Main navigation");

  const brand = document.createElement("a");
  brand.href = "index.html";
  brand.className = "nav-brand";
  brand.textContent = "Kartify";
  bar.appendChild(brand);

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
  }

  if (user) {
    addLink("Catalog", "index.html");
    addLink("Cart", "cart.html");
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

  nav.appendChild(bar);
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
