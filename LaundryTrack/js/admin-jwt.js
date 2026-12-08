/* =========================================================
   LAUNDRYTRACK - ADMIN PORTAL (FINAL JWT + FILE UPLOAD)
========================================================= */

const REQUIRE_ADMIN_LOGIN = true;
const ADMIN_SESSION_KEY = "laundrytrack_admin_session";

let adminLoggedIn = false;
let ordersCache = [];
let ordersLoading = false;
let ordersError = null;

/* =====================================================
   1. FUNGSI DASAR & UTILITY
===================================================== */

function getOrders() {
  return Array.isArray(ordersCache) ? ordersCache : [];
}

function money(value) {
  return "Rp " + Number(value || 0).toLocaleString("id-ID");
}

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getStatusInfo(status) {
  const fallback = {
    menunggu: { label: "Menunggu Penjemputan", badge: "badge-jemput" },
    ditugaskan_jemput: {
      label: "Kurir Ditugaskan - Jemput",
      badge: "badge-assigned",
    },
    dijemput: { label: "Sudah Dijemput", badge: "badge-assigned" },
    dicuci: { label: "Sedang Dicuci", badge: "badge-cuci" },
    disetrika: { label: "Sedang Disetrika", badge: "badge-cuci" },
    siap: { label: "Siap Diantar", badge: "badge-antar" },
    ditugaskan_antar: {
      label: "Kurir Ditugaskan - Antar",
      badge: "badge-assigned",
    },
    selesai: { label: "Selesai", badge: "badge-selesai" },
  };
  return fallback[status] || { label: status, badge: "badge-assigned" };
}

function tambahLog(order, status, keterangan) {
  if (!Array.isArray(order.log)) order.log = [];
  order.log.push({ waktu: Date.now(), status, keterangan });
}

function tutupModal() {
  document.getElementById("modalRoot").innerHTML = "";
}

/* =====================================================
   2. FUNGSI LOGIN & LOGOUT (JWT)
===================================================== */

function checkAdminSession() {
  if (!REQUIRE_ADMIN_LOGIN) return true;
  if (localStorage.getItem(ADMIN_SESSION_KEY)) {
    document.getElementById("adminLoginOverlay").classList.add("hidden");
    return true;
  }
  document.getElementById("adminLoginOverlay").classList.remove("hidden");
  return false;
}

async function adminLogin() {
  const email = document.getElementById("adminUserInput")?.value.trim();
  const password = document.getElementById("adminPinInput")?.value.trim();
  const err = document.getElementById("adminLoginError");

  if (!email || !password) {
    if (err) err.textContent = "Email dan Password wajib diisi.";
    return;
  }

  if (err) {
    err.style.color = "#0284c7";
    err.textContent = "Menghubungi server...";
  }

  try {
    const response = await fetch("http://127.0.0.1:8000/api/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ email: email, password: password }),
    });

    const data = await response.json();

    if (response.ok) {
      localStorage.setItem("jwt_token", data.access_token);
      localStorage.setItem(ADMIN_SESSION_KEY, "true");

      if (err) err.textContent = "";
      document.getElementById("adminLoginOverlay").classList.add("hidden");

      alert("Login Berhasil!");
      await loadOrdersFromAPI();
    } else {
      if (err) {
        err.style.color = "#dc2626";
        err.textContent = data.message || "Email atau Password salah.";
      }
    }
  } catch (error) {
    if (err) {
      err.style.color = "#dc2626";
      err.textContent = "Gagal terhubung ke server. (Pastikan Laravel menyala)";
    }
  }
}

function adminLogout() {
  localStorage.removeItem(ADMIN_SESSION_KEY);
  localStorage.removeItem("jwt_token");
  location.reload();
}

/* =====================================================
   3. FUNGSI CRUD PESANAN (ORDERS)
===================================================== */

async function loadOrdersFromAPI() {
  if (ordersLoading) return getOrders();
  if (typeof getOrdersAPI !== "function") return getOrders();

  ordersLoading = true;
  try {
    const data = await getOrdersAPI();
    ordersCache = Array.isArray(data) ? data : [];
    ordersError = null;
    renderOrders();
    if (typeof tampilkanOrdersAPI === "function") tampilkanOrdersAPI();
    return ordersCache;
  } catch (error) {
    ordersError = error.message || "Tidak dapat terhubung ke server.";
    if (!ordersCache.length) renderOrders();
    return getOrders();
  } finally {
    ordersLoading = false;
  }
}

function updateDashboard() {
  const orders = getOrders();
  if (document.getElementById("statMasuk"))
    document.getElementById("statMasuk").textContent = orders.length;
  if (document.getElementById("statJemput"))
    document.getElementById("statJemput").textContent = orders.filter(
      (o) => o.status === "menunggu" || o.status === "ditugaskan_jemput",
    ).length;
  if (document.getElementById("statProses"))
    document.getElementById("statProses").textContent = orders.filter((o) =>
      ["dijemput", "dicuci", "disetrika"].includes(o.status),
    ).length;
  if (document.getElementById("statUang"))
    document.getElementById("statUang").textContent = money(
      orders
        .filter((o) => o.status === "selesai")
        .reduce((sum, o) => sum + Number(o.total || 0), 0),
    );
}

function renderOrders() {
  const tbody = document.getElementById("orderBody");
  if (!tbody) return;

  if (ordersLoading) {
    tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><strong>Memuat data...</strong></div></td></tr>`;
    return;
  }
  if (ordersError) {
    tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state" style="color:#dc2626"><strong>Gagal memuat</strong><p>${escapeHTML(ordersError)}</p></div></td></tr>`;
    return;
  }

  let orders = getOrders();
  const search = (document.getElementById("searchOrder")?.value || "")
    .toLowerCase()
    .trim();
  const filter = document.getElementById("filterStatus")?.value || "semua";

  if (search)
    orders = orders.filter(
      (o) =>
        String(o.id).toLowerCase().includes(search) ||
        String(o.nama).toLowerCase().includes(search),
    );
  if (filter !== "semua") orders = orders.filter((o) => o.status === filter);

  if (!orders.length) {
    tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><strong>Tidak ada pesanan</strong></div></td></tr>`;
    updateDashboard();
    return;
  }

  tbody.innerHTML = orders.map(renderOrderRow).join("");
  updateDashboard();
}

function renderOrderRow(order) {
  const status = getStatusInfo(order.status);
  let kj = order.kurirJemput;
  if (typeof kj === "string") {
    try {
      kj = JSON.parse(kj);
    } catch (e) {}
  }
  let ka = order.kurirAntar;
  if (typeof ka === "string") {
    try {
      ka = JSON.parse(ka);
    } catch (e) {}
  }

  const weight = order.berat ? `${order.berat} kg` : "-";
  const total = order.total ? money(order.total) : "Belum ditimbang";
  const pickupCourier = kj?.nama || order.kurir?.nama || "-";
  const deliveryCourier = ka?.nama || "-";
  let courierText = pickupCourier !== "-" ? pickupCourier : deliveryCourier;

  let actions = `<button class="btn btn-info" onclick="bukaDetail('${order.id}')">Detail</button>`;
  if (order.status === "menunggu")
    actions += `<button class="btn btn-primary" onclick="bukaAssign('${order.id}', 'jemput')">Tugaskan</button>`;
  if (order.status === "dijemput")
    actions += order.berat
      ? `<button class="btn btn-success" onclick="lanjutStatus('${order.id}')">Lanjut</button>`
      : `<button class="btn btn-warning" onclick="timbangOrder('${order.id}')">Timbang</button>`;
  if (order.status === "dicuci" || order.status === "disetrika")
    actions += `<button class="btn btn-success" onclick="lanjutStatus('${order.id}')">Lanjut</button>`;
  if (order.status === "siap")
    actions += `<button class="btn btn-primary" onclick="bukaAssign('${order.id}', 'antar')">Antar</button>`;

  return `<tr>
    <td><span class="order-id">${escapeHTML(order.id)}</span></td>
    <td><strong>${escapeHTML(order.nama || "-")}</strong><br><small>${escapeHTML(order.hp || "-")}</small></td>
    <td>${escapeHTML(order.paket || "-")}</td>
    <td>${escapeHTML(order.layanan || "-")}</td>
    <td>${weight}</td>
    <td><strong>${total}</strong></td>
    <td><span class="badge ${status.badge}">${escapeHTML(status.label)}</span></td>
    <td>${escapeHTML(courierText)}</td>
    <td><div class="action-buttons">${actions}</div></td>
  </tr>`;
}

function bukaFormOrder() {
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-overlay"><div class="modal"><div class="modal-header"><h3>Buat Order Baru</h3><button class="close-modal" onclick="tutupModal()"><i class="fa-solid fa-xmark"></i></button></div>
    <form onsubmit="simpanOrderBaru(event)">
      <div class="form-group"><label>Nama Pelanggan</label><input id="orderNama" type="text" required /></div>
      <div class="form-group"><label>Nomor HP</label><input id="orderHp" type="text" required /></div>
      <div class="form-group"><label>Alamat</label><textarea id="orderAlamat" required></textarea></div>
      <div class="form-group"><label>Paket</label><select id="orderPaket" required><option value="">Pilih</option><option value="Kilat">Kilat</option><option value="Express">Express</option><option value="Regular">Regular</option></select></div>
      <div class="form-group"><label>Layanan</label><select id="orderLayanan" required><option value="">Pilih</option><option value="Komplit">Komplit</option><option value="Biasa">Biasa</option><option value="Setrika">Setrika</option></select></div>
      <div class="form-actions"><button type="button" class="btn btn-secondary" onclick="tutupModal()">Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
    </form></div></div>`;
}

async function simpanOrderBaru(e) {
  e.preventDefault();
  const nama = document.getElementById("orderNama").value.trim(),
    hp = document.getElementById("orderHp").value.trim(),
    alamat = document.getElementById("orderAlamat").value.trim(),
    paket = document.getElementById("orderPaket").value,
    layanan = document.getElementById("orderLayanan").value;
  const orders = getOrders();
  const id =
    typeof buatIdNota === "function"
      ? buatIdNota()
      : "INV-" + String(orders.length + 1).padStart(4, "0");
  const order = {
    id,
    nama,
    hp,
    alamat,
    paket,
    layanan,
    berat: null,
    hargaPerKg: null,
    total: null,
    antarJemput: true,
    status: "menunggu",
    kurirJemput: null,
    kurirAntar: null,
    kurir: null,
    log: [
      {
        waktu: Date.now(),
        status: "menunggu",
        keterangan: "Order dibuat Admin",
      },
    ],
    dibuat: Date.now(),
  };
  try {
    await createOrderAPI(order);
    tutupModal();
    loadOrdersFromAPI();
  } catch (error) {
    alert("Gagal membuat order.");
  }
}

function bukaAssign(orderId, tipe) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  const daftar =
    typeof DAFTAR_KURIR !== "undefined"
      ? DAFTAR_KURIR
      : [
          { id: "KR-01", nama: "Budi" },
          { id: "KR-02", nama: "Andi" },
        ];
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-overlay"><div class="modal"><div class="modal-header"><h3>Tugaskan Kurir</h3><button class="close-modal" onclick="tutupModal()"><i class="fa-solid fa-xmark"></i></button></div>
    <div style="background:#f8fafc;padding:14px;border-radius:10px;margin-bottom:16px"><strong>${escapeHTML(order.id)}</strong><p style="font-size:12px">${escapeHTML(order.nama)}</p></div>
    <div class="form-group"><label>Pilih Kurir</label><select id="selectedCourier">${daftar.map((k) => `<option value="${k.id}">${escapeHTML(k.nama)} (${k.id})</option>`).join("")}</select></div>
    <div class="form-actions"><button class="btn btn-secondary" onclick="tutupModal()">Batal</button><button class="btn btn-primary" onclick="tugaskanKurir('${orderId}', '${tipe}')">Tugaskan</button></div></div></div>`;
}

async function tugaskanKurir(orderId, tipe) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  const courierId = document.getElementById("selectedCourier").value;
  const daftar =
    typeof DAFTAR_KURIR !== "undefined"
      ? DAFTAR_KURIR
      : [
          { id: "KR-01", nama: "Budi" },
          { id: "KR-02", nama: "Andi" },
        ];
  const courier = daftar.find((k) => k.id === courierId);
  if (!courier) return;
  const update = { ...order };
  if (tipe === "jemput") {
    update.kurirJemput = courier;
    update.kurir = courier;
    update.status = "ditugaskan_jemput";
    tambahLog(update, "ditugaskan_jemput", "Kurir ditugaskan jemput");
  } else {
    update.kurirAntar = courier;
    update.status = "ditugaskan_antar";
    tambahLog(update, "ditugaskan_antar", "Kurir ditugaskan antar");
  }
  try {
    await updateOrderAPI(orderId, update);
    tutupModal();
    loadOrdersFromAPI();
    alert("Kurir berhasil ditugaskan.");
  } catch (e) {
    alert("Gagal menugaskan kurir.");
  }
}

function timbangOrder(orderId) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-overlay"><div class="modal"><div class="modal-header"><h3>Timbang Pakaian</h3><button class="close-modal" onclick="tutupModal()"><i class="fa-solid fa-xmark"></i></button></div>
    <div class="form-group"><label>Berat (kg)</label><input id="inputBerat" type="number" min="0.1" step="0.1" required /></div>
    <div class="form-actions"><button class="btn btn-secondary" onclick="tutupModal()">Batal</button><button class="btn btn-success" onclick="simpanTimbangan('${orderId}')">Simpan</button></div></div></div>`;
}

async function simpanTimbangan(orderId) {
  const berat = Number(document.getElementById("inputBerat").value);
  if (!berat || berat <= 0) {
    alert("Berat tidak valid.");
    return;
  }
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  let harga =
    typeof hargaLayanan === "function"
      ? hargaLayanan(order.paket, order.layanan)
      : 0;
  const update = {
    ...order,
    berat,
    hargaPerKg: harga,
    total: Math.round(berat * harga),
  };
  tambahLog(
    update,
    "ditimbang",
    `Pakaian ditimbang ${berat} kg, total ${money(update.total)}`,
  );
  try {
    await updateOrderAPI(orderId, update);
    tutupModal();
    loadOrdersFromAPI();
  } catch (e) {
    alert("Gagal menyimpan.");
  }
}

async function lanjutStatus(orderId) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  let nextStatus = null;
  if (order.status === "dijemput")
    nextStatus = order.layanan === "Setrika" ? "disetrika" : "dicuci";
  else if (order.status === "dicuci")
    nextStatus = order.layanan === "Komplit" ? "disetrika" : "siap";
  else if (order.status === "disetrika") nextStatus = "siap";
  if (!nextStatus) return;
  const update = { ...order, status: nextStatus };
  tambahLog(update, nextStatus, getStatusInfo(nextStatus).label);
  try {
    await updateOrderAPI(orderId, update);
    loadOrdersFromAPI();
  } catch (e) {
    alert("Gagal update status.");
  }
}

function bukaDetail(orderId) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  const status = getStatusInfo(order.status);
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-overlay"><div class="modal"><div class="modal-header"><h3>Detail ${escapeHTML(order.id)}</h3><button class="close-modal" onclick="tutupModal()"><i class="fa-solid fa-xmark"></i></button></div>
    <div class="info-grid">
      <div class="info-card"><h3>Pelanggan</h3><p>Nama: ${escapeHTML(order.nama)}</p><p>HP: ${escapeHTML(order.hp)}</p><p>Alamat: ${escapeHTML(order.alamat)}</p></div>
      <div class="info-card"><h3>Layanan</h3><p>Paket: ${escapeHTML(order.paket)}</p><p>Layanan: ${escapeHTML(order.layanan)}</p><p>Status: ${escapeHTML(status.label)}</p></div>
      <div class="info-card"><h3>Timbangan</h3><p>Berat: ${order.berat ? order.berat + " kg" : "-"}</p><p>Total: ${order.total ? money(order.total) : "-"}</p></div>
    </div>
    <div class="form-actions"><button class="btn btn-secondary" onclick="tutupModal()">Tutup</button></div></div></div>`;
}

async function resetData() {
  if (!confirm("Yakin hapus SEMUA data?")) return;
  try {
    await deleteOrderAPI("");
    loadOrdersFromAPI();
    alert("Data direset.");
  } catch (e) {
    alert("Gagal reset.");
  }
}

/* =====================================================
   4. FUNGSI CRUD LAYANAN (SERVICES) + FILE UPLOAD
===================================================== */

async function renderLayananPage() {
  const dynamic = document.getElementById("dynamicPage");
  // TASK 04: Tambahkan kolom Gambar di header tabel
  dynamic.innerHTML = `
    <section class="content-card">
      <div class="section-header">
        <div><h2>Daftar Layanan</h2><p>Data dari database Laravel.</p></div>
        <button class="btn btn-primary" onclick="bukaFormLayanan()">+ Tambah Layanan</button>
      </div>
      <div class="table-container">
        <table>
          <thead><tr><th>No</th><th>Gambar</th><th>Nama</th><th>Deskripsi</th><th>Harga/Kg</th><th>Aksi</th></tr></thead>
          <tbody id="serviceBody"><tr><td colspan="6">Memuat data...</td></tr></tbody>
        </table>
      </div>
    </section>
  `;
  loadServices();
}

async function loadServices() {
  try {
    const token = localStorage.getItem("jwt_token");
    const res = await fetch("http://127.0.0.1:8000/api/services", {
      method: "GET",
      headers: { Accept: "application/json", Authorization: "Bearer " + token },
    });

    if (!res.ok) throw new Error("Gagal memuat data");

    const result = await res.json();
    const data = result.data || [];
    const tbody = document.getElementById("serviceBody");
    if (!tbody) return;

    if (!data.length) {
      tbody.innerHTML =
        '<tr><td colspan="6" style="text-align:center;">Belum ada layanan</td></tr>';
      return;
    }

    // TASK 04: Tampilkan Gambar
    tbody.innerHTML = data
      .map((s, i) => {
        // Buat URL gambar. Jika kosong, tampilkan strip '-'
        const imageUrl = s.image
          ? `http://127.0.0.1:8000/storage/${s.image}`
          : null;
        const imageHtml = imageUrl
          ? `<img src="${imageUrl}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px;" alt="Gambar">`
          : "-";

        return `
      <tr>
        <td>${i + 1}</td>
        <td>${imageHtml}</td>
        <td><strong>${s.nama}</strong></td>
        <td>${s.deskripsi || "-"}</td>
        <td>Rp ${Number(s.harga_per_kg).toLocaleString("id-ID")}</td>
        <td>
          <button class="btn btn-warning" onclick="bukaEditLayanan(${s.id})">Edit</button>
          <button class="btn btn-danger" onclick="hapusLayanan(${s.id})">Hapus</button>
        </td>
      </tr>
    `;
      })
      .join("");
  } catch (err) {
    const tbody = document.getElementById("serviceBody");
    if (tbody)
      tbody.innerHTML =
        '<tr><td colspan="6" style="color:red;">Gagal memuat data. (Cek Token/CORS)</td></tr>';
  }
}

function bukaFormLayanan() {
  // TASK 02: Tambahkan input file
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-overlay"><div class="modal"><div class="modal-header"><h3>Tambah Layanan</h3><button class="close-modal" onclick="tutupModal()"><i class="fa-solid fa-xmark"></i></button></div>
    <form onsubmit="simpanLayanan(event)">
      <div class="form-group"><label>Nama Layanan</label><input id="layananNama" type="text" required /></div>
      <div class="form-group"><label>Deskripsi</label><textarea id="layananDeskripsi" required></textarea></div>
      <div class="form-group"><label>Harga per Kg</label><input id="layananHarga" type="number" required /></div>
      <div class="form-group"><label>Gambar Layanan (Opsional)</label><input id="layananGambar" type="file" accept="image/*" /></div>
      <div class="form-actions"><button type="button" class="btn btn-secondary" onclick="tutupModal()">Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
    </form></div></div>
  `;
}

async function simpanLayanan(e) {
  e.preventDefault();
  const token = localStorage.getItem("jwt_token");

  // TASK 02: Gunakan FormData untuk mengirim File
  const formData = new FormData();
  formData.append("nama", document.getElementById("layananNama").value);
  formData.append(
    "deskripsi",
    document.getElementById("layananDeskripsi").value,
  );
  formData.append(
    "harga_per_kg",
    document.getElementById("layananHarga").value,
  );

  const fileInput = document.getElementById("layananGambar");
  if (fileInput.files[0]) {
    formData.append("image", fileInput.files[0]);
  }

  try {
    const res = await fetch("http://127.0.0.1:8000/api/services", {
      method: "POST",
      // PERHATIAN: HAPUS "Content-Type": "application/json" jika pakai FormData!
      headers: { Accept: "application/json", Authorization: "Bearer " + token },
      body: formData,
    });

    if (res.status === 422) {
      const errData = await res.json();
      const errorMsg = Object.values(errData.errors).flat().join("\n");
      alert("Validasi Gagal:\n" + errorMsg);
      return;
    }

    if (!res.ok) {
      alert("Sesi habis. Silakan login ulang.");
      return;
    }

    tutupModal();
    loadServices();
    alert("Layanan berhasil ditambahkan!");
  } catch (err) {
    alert("Gagal menghubungi server.");
  }
}

async function bukaEditLayanan(id) {
  try {
    const token = localStorage.getItem("jwt_token");
    const res = await fetch(`http://127.0.0.1:8000/api/services/${id}`, {
      headers: { Accept: "application/json", Authorization: "Bearer " + token },
    });
    const result = await res.json();
    const s = result.data;

    // Tambahkan input file di form edit
    document.getElementById("modalRoot").innerHTML = `
      <div class="modal-overlay"><div class="modal"><div class="modal-header"><h3>Edit Layanan</h3><button class="close-modal" onclick="tutupModal()"><i class="fa-solid fa-xmark"></i></button></div>
      <form onsubmit="simpanEditLayanan(event, ${s.id})">
        <div class="form-group"><label>Nama Layanan</label><input id="editLayananNama" type="text" value="${s.nama}" required /></div>
        <div class="form-group"><label>Deskripsi</label><textarea id="editLayananDeskripsi" required>${s.deskripsi}</textarea></div>
        <div class="form-group"><label>Harga per Kg</label><input id="editLayananHarga" type="number" value="${s.harga_per_kg}" required /></div>
        <div class="form-group"><label>Ganti Gambar (Opsional)</label><input id="editLayananGambar" type="file" accept="image/*" /></div>
        <div class="form-actions"><button type="button" class="btn btn-secondary" onclick="tutupModal()">Batal</button><button type="submit" class="btn btn-primary">Update</button></div>
      </form></div></div>
    `;
  } catch (err) {
    alert("Gagal mengambil data layanan.");
  }
}

async function simpanEditLayanan(e, id) {
  e.preventDefault();
  const token = localStorage.getItem("jwt_token");

  // TASK 02: Gunakan FormData
  const formData = new FormData();
  formData.append("nama", document.getElementById("editLayananNama").value);
  formData.append(
    "deskripsi",
    document.getElementById("editLayananDeskripsi").value,
  );
  formData.append(
    "harga_per_kg",
    document.getElementById("editLayananHarga").value,
  );
  formData.append("_method", "PUT"); // Wajib untuk upload file via method PUT di Laravel

  const fileInput = document.getElementById("editLayananGambar");
  if (fileInput.files[0]) {
    formData.append("image", fileInput.files[0]);
  }

  try {
    const res = await fetch(`http://127.0.0.1:8000/api/services/${id}`, {
      method: "POST", // Wajib menggunakan POST, karena method PUT tidak bisa baca file
      headers: { Accept: "application/json", Authorization: "Bearer " + token },
      body: formData,
    });

    if (res.status === 422) {
      const errData = await res.json();
      const errorMsg = Object.values(errData.errors).flat().join("\n");
      alert("Validasi Gagal:\n" + errorMsg);
      return;
    }

    if (!res.ok) {
      alert("Sesi habis. Silakan login ulang.");
      return;
    }

    tutupModal();
    loadServices();
    alert("Layanan berhasil diperbarui!");
  } catch (err) {
    alert("Gagal menghubungi server.");
  }
}

async function hapusLayanan(id) {
  if (!confirm("Yakin hapus layanan ini?")) return;
  const token = localStorage.getItem("jwt_token");
  try {
    const res = await fetch(`http://127.0.0.1:8000/api/services/${id}`, {
      method: "DELETE",
      headers: { Accept: "application/json", Authorization: "Bearer " + token },
    });
    if (!res.ok) {
      alert("Sesi habis. Silakan login ulang.");
      return;
    }
    loadServices();
  } catch (err) {
    alert("Gagal menghapus layanan.");
  }
}

/* =====================================================
   5. NAVIGASI & INITIALIZATION
===================================================== */

function setupNavigation() {
  document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      document
        .querySelectorAll(".nav-link")
        .forEach((l) => l.classList.remove("active"));
      this.classList.add("active");
      tampilkanHalaman(this.dataset.page);
    });
  });
}

function tampilkanHalaman(page) {
  const dash = document.getElementById("dashboardPage"),
    dyn = document.getElementById("dynamicPage"),
    title = document.getElementById("pageTitle"),
    desc = document.getElementById("pageDescription");
  if (!dash || !dyn) return;

  if (page === "dashboard") {
    dash.style.display = "block";
    dyn.style.display = "none";
    title.textContent = "Dashboard";
    desc.textContent = "Pantau operasional.";
    renderOrders();
    return;
  }

  dash.style.display = "none";
  dyn.style.display = "block";
  title.textContent = page.toUpperCase();
  desc.textContent = "";

  if (page === "pesanan") {
    dyn.innerHTML = `<section class="content-card"><table><thead><tr><th>ID</th><th>Pelanggan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${getOrders().map(renderOrderRow).join("")}</tbody></table></section>`;
  } else if (page === "paket") {
    title.textContent = "Kelola Layanan";
    desc.textContent = "CRUD Layanan (Laravel)";
    renderLayananPage();
  } else {
    dyn.innerHTML = `<section class="content-card"><p>Halaman ${page}.</p></section>`;
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  setupNavigation();
  const loggedIn = checkAdminSession();
  document
    .getElementById("adminLoginBtn")
    ?.addEventListener("click", adminLogin);
  document
    .getElementById("searchOrder")
    ?.addEventListener("input", renderOrders);
  document
    .getElementById("filterStatus")
    ?.addEventListener("change", renderOrders);
  if (loggedIn) await loadOrdersFromAPI();
});

window.addEventListener("laundrytrack:orders-updated", function () {
  if (adminLoggedIn) renderOrders();
});
