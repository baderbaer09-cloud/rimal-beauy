// =====================================================
// RIMAL BEAUTY - app.js (نسخة مصححة)
// لا تبدل أسماء الـ id في index.html
// =====================================================

let products = [];
let cart = [];
let isSubmitting = false;

// ---------- أدوات مساعدة ----------
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPrice(n) {
  return `${Number(n || 0).toFixed(2)} DH`;
}

// التقاط عميل Supabase أياً كان اسمه في supabase.js
function getSupabaseClient() {
  if (typeof supabaseClient !== "undefined" && supabaseClient?.from) {
    return supabaseClient;
  }
  if (typeof supabase !== "undefined" && supabase?.from) {
    return supabase;
  }
  if (window.supabaseClient?.from) {
    return window.supabaseClient;
  }
  return null;
}

// ---------- المنتجات ----------
async function loadProducts() {
  const container = document.getElementById("products");
  if (!container) return;

  const db = getSupabaseClient();
  if (!db) {
    container.innerHTML = `<h2 class="section-title">Nos Produits</h2><p>تعذر الاتصال بقاعدة البيانات.</p>`;
    return;
  }

  container.innerHTML = `<h2 class="section-title">Nos Produits</h2><p>جاري تحميل المنتجات...</p>`;

  try {
    const { data, error } = await db
      .from("products")
      .select("*")
      .eq("active", true)
      .order("id", { ascending: true });

    if (error) throw error;

    products = data || [];
    renderProducts(products);
  } catch (err) {
    console.error("Error loading products:", err);
    container.innerHTML = `<h2 class="section-title">Nos Produits</h2><p>تعذر تحميل المنتجات، حاول مرة أخرى لاحقاً.</p>`;
  }
}

function renderProducts(list) {
  const container = document.getElementById("products");
  if (!container) return;

  container.innerHTML = `<h2 class="section-title">Nos Produits</h2>`;

  if (!list.length) {
    container.insertAdjacentHTML("beforeend", `<p>لا توجد منتجات متاحة حالياً.</p>`);
    return;
  }

  list.forEach((p) => {
    const imgUrl = p.image_url || p.image || p.img || p.photo_url || "";
    const card = document.createElement("div");
    card.className = "product";

    const imgHtml = imgUrl
      ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.name ?? "Produit")}" loading="lazy" onerror="this.remove()">`
      : "";

    card.innerHTML = `
      ${imgHtml}
      <h3>${escapeHtml(p.name ?? "Produit")}</h3>
      <p>${escapeHtml(p.description ?? "")}</p>
      <p><strong>${formatPrice(p.price)}</strong></p>
      <button type="button" data-add="${escapeHtml(p.id)}">أضف إلى السلة</button>
    `;
    container.appendChild(card);
  });
}

// ---------- السلة ----------
function addToCart(productId) {
  const product = products.find((p) => String(p.id) === String(productId));
  if (!product) return;

  const existing = cart.find((item) => String(item.id) === String(productId));
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price || 0),
      qty: 1,
    });
  }

  renderCart();
  openCart();
}

function changeQty(productId, delta) {
  const item = cart.find((i) => String(i.id) === String(productId));
  if (!item) return;

  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter((i) => String(i.id) !== String(productId));
  }
  renderCart();
}

function renderCart() {
  const countEl = document.getElementById("cart-count");
  const itemsEl = document.getElementById("cart-items");
  const totalEl = document.getElementById("cart-total");

  const totalQty = cart.reduce((sum, i) => sum + i.qty, 0);
  const totalPrice = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  if (countEl) countEl.textContent = totalQty;
  if (totalEl) totalEl.textContent = `المجموع: ${formatPrice(totalPrice)}`;

  if (!itemsEl) return;

  if (!cart.length) {
    itemsEl.innerHTML = "السلة فارغة حالياً";
    return;
  }

  itemsEl.innerHTML = cart
    .map(
      (i) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #eee;">
        <div>
          <strong>${escapeHtml(i.name)}</strong><br>
          <small>${formatPrice(i.price * i.qty)}</small>
        </div>
        <div style="display:flex;gap:5px;align-items:center;">
          <button type="button" data-qty="-1" data-id="${escapeHtml(i.id)}" style="padding:4px 9px;">-</button>
          <span>${i.qty}</span>
          <button type="button" data-qty="1" data-id="${escapeHtml(i.id)}" style="padding:4px 9px;">+</button>
        </div>
      </div>
    `
    )
    .join("");
}

// فتح وإغلاق درج السلة
function openCart() {
  const modal = document.getElementById("cart-modal");
  if (!modal) return;
  modal.style.display = "block";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closeCart() {
  const modal = document.getElementById("cart-modal");
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  setTimeout(() => {
    if (!modal.classList.contains("open")) {
      modal.style.display = "none";
    }
  }, 300);
}

// ---------- إرسال الطلب ----------
async function submitOrder() {
  if (isSubmitting) return;

  const statusEl = document.getElementById("order-status");
  const btn = document.getElementById("submit-order-btn");
  const setStatus = (msg) => {
    if (statusEl) statusEl.textContent = msg;
  };

  const db = getSupabaseClient();
  if (!db) {
    setStatus("تعذر الاتصال بقاعدة البيانات.");
    return;
  }

  const customer_name = document.getElementById("cust-name")?.value.trim();
  const phone = document.getElementById("cust-phone")?.value.trim();
  const city = document.getElementById("cust-city")?.value.trim();
  const address = document.getElementById("address")?.value.trim();

  if (!cart.length) {
    setStatus("السلة فارغة.");
    return;
  }

  if (!customer_name || !phone || !city) {
    setStatus("المرجو ملء الاسم والهاتف والمدينة.");
    return;
  }

  if (!/^[0-9+\s]{8,15}$/.test(phone)) {
    setStatus("رقم الهاتف غير صحيح.");
    return;
  }

  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  isSubmitting = true;
  if (btn) btn.disabled = true;
  setStatus("جاري إرسال الطلب...");

  try {
    const { data: order, error: orderError } = await db
      .from("orders")
      .insert([
        {
          customer_name,
          phone,
          city,
          address: address || city,
          total,
        },
      ])
      .select()
      .single();

    if (orderError || !order) {
      console.error("Order error:", orderError);
      setStatus("وقع خطأ أثناء تسجيل الطلب، حاول مرة أخرى.");
      return;
    }

    const itemsPayload = cart.map((i) => ({
      order_id: order.id,
      product_id: i.id,
      quantity: i.qty,
      unit_price: i.price,
    }));

    const { error: itemsError } = await db
      .from("order_items")
      .insert(itemsPayload);

    if (itemsError) {
      console.error("Order items error:", itemsError);
      setStatus("وقع خطأ أثناء حفظ تفاصيل الطلب، المرجو الاتصال بنا.");
      return;
    }

    cart = [];
    renderCart();
    ["cust-name", "cust-phone", "cust-city", "address"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    setStatus(`تم تأكيد طلبك بنجاح! (#${order.id})`);
  } catch (err) {
    console.error("Unexpected error:", err);
    setStatus("وقع خطأ غير متوقع، تحقق من الاتصال بالإنترنت.");
  } finally {
    isSubmitting = false;
    if (btn) btn.disabled = false;
  }
}

// ---------- تشغيل أولي ----------
document.addEventListener("DOMContentLoaded", () => {
  // زر "أضف إلى السلة"
  const productsEl = document.getElementById("products");
  if (productsEl) {
    productsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-add]");
      if (btn) addToCart(btn.dataset.add);
    });
  }

  // أزرار + و - داخل السلة
  const cartItemsEl = document.getElementById("cart-items");
  if (cartItemsEl) {
    cartItemsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-qty]");
      if (btn) changeQty(btn.dataset.id, Number(btn.dataset.qty));
    });
  }

  // البحث
  const searchInput = document.getElementById("search");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      const q = e.target.value.trim().toLowerCase();
      const filtered = products.filter(
        (p) =>
          (p.name || "").toLowerCase().includes(q) ||
          (p.description || "").toLowerCase().includes(q)
      );
      renderProducts(filtered);
    });
  }

  renderCart();
  loadProducts();
});