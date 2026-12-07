// Phase 6: admin tools on admin.html.
//
// Everything below is a convenience, not a security check. The database
// refuses these writes for anyone who is not an admin: the Phase 4 policies
// "Admins can insert/update/delete products" and "Admins update order status"
// are tested on every statement, using is_admin() against the real login. If a
// normal user deleted requireAdmin() or edited this file, their INSERT/UPDATE/
// DELETE would still fail with a row-level security error.
import { supabase } from "./supabase.js";
import { formatMoney, showLoading, showMessage } from "./ui.js";

const STATUSES = ["pending", "paid", "shipped", "delivered", "cancelled"];

let editingId = null; // product id being edited; null means "adding a new one"
let fillFormForEdit = null; // set by setupProductForm(), used by the table's Edit buttons

export async function initAdminPage() {
  setupProductForm();
  await Promise.all([loadProducts(), loadOrders()]);
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
function setupProductForm() {
  const form = document.getElementById("product-form");
  const submit = document.getElementById("product-submit");
  const cancel = document.getElementById("product-cancel");
  const message = document.getElementById("product-form-msg");
  const mode = document.getElementById("product-form-mode");
  if (!form || !submit) return;

  // form.elements.<name> is the input with that name (plain form.name would
  // return the form's own name attribute instead).
  const fields = form.elements;

  function resetForm() {
    form.reset();
    editingId = null;
    submit.textContent = "Add product";
    if (mode) mode.textContent = "Adding a new product";
    if (cancel) cancel.hidden = true;
  }

  if (cancel) {
    cancel.addEventListener("click", () => {
      resetForm();
      message.hidden = true;
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const values = {
      name: fields.name.value.trim(),
      description: fields.description.value.trim() || null,
      price: Number(fields.price.value),
      stock: Number.parseInt(fields.stock.value, 10),
      image_url: fields.image_url.value.trim() || null,
    };

    if (!values.name) {
      showMessage(message, "A product name is required.", "error");
      return;
    }
    if (!Number.isFinite(values.price) || values.price < 0) {
      showMessage(message, "Price must be 0 or more.", "error");
      return;
    }
    if (!Number.isInteger(values.stock) || values.stock < 0) {
      showMessage(message, "Stock must be a whole number, 0 or more.", "error");
      return;
    }

    submit.disabled = true;

    const { error } =
      editingId === null
        ? await supabase.from("products").insert(values)
        : await supabase.from("products").update(values).eq("id", editingId);

    submit.disabled = false;

    if (error) {
      showMessage(message, error.message, "error");
      return;
    }

    showMessage(
      message,
      editingId === null ? "Product added." : "Product updated.",
      "success"
    );
    resetForm();
    await loadProducts();
  });

  // The table's Edit button calls this to load a product into the form.
  fillFormForEdit = (product) => {
    editingId = product.id;
    fields.name.value = product.name || "";
    fields.description.value = product.description || "";
    fields.price.value = product.price;
    fields.stock.value = product.stock;
    fields.image_url.value = product.image_url || "";
    submit.textContent = "Save changes";
    if (mode) mode.textContent = "Editing product #" + product.id;
    if (cancel) cancel.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  };
}

async function loadProducts() {
  const body = document.getElementById("products-body");
  const message = document.getElementById("products-msg");
  if (!body || !message) return;

  showLoading(message, "Loading products…");

  const { data, error } = await supabase
    .from("products")
    .select("id, name, description, price, stock, image_url")
    .order("id");

  if (error) {
    showMessage(message, error.message, "error");
    return;
  }

  body.textContent = "";

  if (!data || data.length === 0) {
    showMessage(message, "No products yet.", "info");
    return;
  }

  message.hidden = true;

  const actionMessage = document.getElementById("product-form-msg");

  for (const product of data) {
    const row = document.createElement("tr");

    const nameCell = document.createElement("td");
    nameCell.textContent = product.name;
    row.appendChild(nameCell);

    const priceCell = document.createElement("td");
    priceCell.textContent = formatMoney(product.price);
    row.appendChild(priceCell);

    const stockCell = document.createElement("td");
    stockCell.textContent = String(product.stock);
    row.appendChild(stockCell);

    const actions = document.createElement("td");
    actions.className = "row-actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "link-btn";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => {
      if (fillFormForEdit) fillFormForEdit(product);
    });
    actions.appendChild(edit);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-btn";
    remove.textContent = "Delete";
    remove.addEventListener("click", async () => {
      const ok = confirm("Delete “" + product.name + "”? This cannot be undone.");
      if (!ok) return;

      const { error: deleteError } = await supabase
        .from("products")
        .delete()
        .eq("id", product.id);

      if (deleteError) {
        showMessage(message, deleteError.message, "error");
        return;
      }

      showMessage(actionMessage, "Product deleted.", "success");
      await loadProducts();
    });
    actions.appendChild(remove);

    row.appendChild(actions);
    body.appendChild(row);
  }
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------
async function loadOrders() {
  const body = document.getElementById("orders-body");
  const message = document.getElementById("orders-msg");
  if (!body || !message) return;

  showLoading(message, "Loading orders…");

  // Again no user filter: the admin policy on orders lets an admin read all.
  const { data, error } = await supabase
    .from("orders")
    .select("id, user_id, status, total, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    showMessage(message, error.message, "error");
    return;
  }

  body.textContent = "";

  if (!data || data.length === 0) {
    showMessage(message, "No orders yet.", "info");
    return;
  }

  message.hidden = true;

  for (const order of data) {
    const row = document.createElement("tr");

    const idCell = document.createElement("td");
    idCell.textContent = "#" + order.id;
    row.appendChild(idCell);

    const userCell = document.createElement("td");
    userCell.className = "mono";
    userCell.textContent = order.user_id;
    row.appendChild(userCell);

    const dateCell = document.createElement("td");
    dateCell.textContent = new Date(order.created_at).toLocaleString();
    row.appendChild(dateCell);

    const totalCell = document.createElement("td");
    totalCell.textContent = formatMoney(order.total);
    row.appendChild(totalCell);

    const statusCell = document.createElement("td");
    const select = document.createElement("select");
    select.className = "status-select";

    for (const status of STATUSES) {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status;
      if (status === order.status) option.selected = true;
      select.appendChild(option);
    }

    // If the save fails, put the dropdown back where it was.
    select.addEventListener("change", async () => {
      const previous = order.status;
      const wanted = select.value;

      select.disabled = true;
      const { error: updateError } = await supabase
        .from("orders")
        .update({ status: wanted })
        .eq("id", order.id);
      select.disabled = false;

      if (updateError) {
        select.value = previous;
        showMessage(message, updateError.message, "error");
        return;
      }

      order.status = wanted;
      showMessage(message, "Order #" + order.id + " is now " + wanted + ".", "success");
    });

    statusCell.appendChild(select);
    row.appendChild(statusCell);

    body.appendChild(row);
  }
}
