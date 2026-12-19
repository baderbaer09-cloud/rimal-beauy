let products = [];
let cart = [];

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

// تحميل المنتجات من Supabase
async function loadProducts() {
  const container = document.getElementById("products");
  const db = getSupabaseClient();
  if (!container || !db) return;

  const { data, error } = await db
    .from("products")
    .select("*")
    .eq("active", true);

  if (error) {
    console.error("Error loading products:", error);
    return;
  }

  products = data || [];
  renderProducts(products);
}

// عرض المنتجات مع الصورة
function renderProducts(list) {
  const container = document.getElementById("products");
  if (!container) return;

  container.innerHTML = `<h2>Nos Produits</h2>`;

  if (!list.length) {
    container.innerHTML += `<p>لا توجد منتجات متاحة حالياً.</p>`;
    return;
  }

  list.forEach((p) => {
    const imgUrl = p.image_url || p.image || p.img || p.photo_url || "";
    const card = document.createElement("div");
    card.className = "product";

    const imgHtml = imgUrl
      ? `<img src="${imgUrl}" alt="${p.name ?? "Produit"}" style="width:100%;height:180px;object-fit:cover;border-radius:8px;margin-bottom:10px;" onerror="this.remove()">`
      : "";

    card.innerHTML = `
      ${imgHtml}
      <h3>${p.name ?? "Produit"}</h3>
      <p>${p.description ?? ""}</p>
      <p><strong>${Number(p.price || 0).toFixed(2)} DH</strong></p>
      <button type="button" onclick="addToCart('${p.id}')">أضف إلى السلة</button>
    `;
    container.appendChild(card);
  });
}

// البحث في المنتجات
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

// إضافة منتج للسلة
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

// تغيير الكمية أو الحذف
function changeQty(productId, delta) {
  const item = cart.find((i) => String(i.id) === String(productId));
  if (!item) return;

  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter((i) => String(i.id) !== String(productId));
  }
  renderCart();
}

// عرض محتوى السلة
function renderCart() {
  const countEl = document.getElementById("cart-count");
  const itemsEl = document.getElementById("cart-items");
  const totalEl = document.getElementById("cart-total");

  const totalQty = cart.reduce((sum, i) => sum + i.qty, 0);
  const totalPrice = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  if (countEl) countEl.textContent = totalQty;
  if (totalEl) totalEl.textContent = `المجموع: ${totalPrice.toFixed(2)} DH`;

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
          <strong>${i.name}</strong><br>
          <small>${(i.price * i.qty).toFixed(2)} DH</small>
        </div>
        <div style="display:flex;gap:5px;align-items:center;">
          <button type="button" onclick="changeQty('${i.id}', -1)" style="padding:4px 9px;">-</button>
          <span>${i.qty}</span>
          <button type="button" onclick="changeQty('${i.id}', 1)" style="padding:4px 9px;">+</button>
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

// إرسال الطلب إلى Supabase
async function submitOrder() {
  const statusEl = document.getElementById("order-status");
  const btn = document.getElementById("submit-order-btn");
  const db = getSupabaseClient();

  if (!db) {
    if (statusEl) statusEl.textContent = "تعذر الاتصال بقاعدة البيانات.";
    return;
  }

  const customer_name = document.getElementById("cust-name")?.value.trim();
  const phone = document.getElementById("cust-phone")?.value.trim();
  const city = document.getElementById("cust-city")?.value.trim();
  const address = document.getElementById("address")?.value.trim();

  if (!cart.length) {
    if (statusEl) statusEl.textContent = "السلة فارغة.";
    return;
  }

  if (!customer_name || !phone || !city) {
    if (statusEl) statusEl.textContent = "المرجو ملء الاسم والهاتف والمدينة.";
    return;
  }

  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  if (btn) btn.disabled = true;
  if (statusEl) statusEl.textContent = "جاري إرسال الطلب...";

  const { data: order, error: orderError } = await db
    .from("orders")
    .insert([
      {
        customer_name,
        phone,
        city,
        address: address || null,
        total,
        status: "pending",
      },
    ])
    .select()
    .single();

  if (orderError || !order) {
    console.error("Order error:", orderError);
    if (statusEl) {
      statusEl.textContent = `وقع خطأ أثناء تسجيل الطلب: ${orderError?.message || ""}`;
    }
    if (btn) btn.disabled = false;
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
    if (statusEl) {
      statusEl.textContent = `تم إنشاء الطلب لكن وقع خطأ في التفاصيل: ${itemsError.message}`;
    }
    if (btn) btn.disabled = false;
    return;
  }

  cart = [];
  renderCart();
  if (statusEl) statusEl.textContent = "تم تأكيد طلبك بنجاح!";
  if (btn) btn.disabled = false;
}

// تشغيل أولي
document.addEventListener("DOMContentLoaded", () => {
  renderCart();
  loadProducts();
});