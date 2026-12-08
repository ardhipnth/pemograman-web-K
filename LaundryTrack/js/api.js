/* =========================================================
   LAUNDRYTRACK - API BRIDGE (JWT PROTECTED)
========================================================= */

const BACKEND_MODE = "php";
const API_CONFIG = {
  php: {
    baseUrl: "http://127.0.0.1:8000/api",
    buildUrl: (endpoint, id) => {
      const base = `${API_CONFIG.php.baseUrl}/${endpoint}`;
      return id ? `${base}/${id}` : base;
    },
  },
};

function apiUrl(endpoint, id) {
  return API_CONFIG[BACKEND_MODE].buildUrl(endpoint, id);
}

// FUNGSI BARU: Mengambil Token JWT dari localStorage
function getHeaders() {
  const token = localStorage.getItem("jwt_token");
  const headers = { Accept: "application/json" };
  if (token) {
    headers["Authorization"] = "Bearer " + token;
  }
  return headers;
}

async function getOrdersAPI() {
  const response = await fetch(apiUrl("orders"), {
    method: "GET",
    headers: getHeaders(),
  });
  if (!response.ok) throw new Error(`GET gagal: ${response.status}`);
  const result = await response.json();
  return Array.isArray(result.data) ? result.data : [];
}

async function createOrderAPI(order) {
  const headers = getHeaders();
  headers["Content-Type"] = "application/json";

  const response = await fetch(apiUrl("orders"), {
    method: "POST",
    headers: headers,
    body: JSON.stringify(order),
  });
  if (!response.ok) throw new Error(`POST gagal: ${response.status}`);
  const result = await response.json();
  return result.data;
}

async function updateOrderAPI(id, data) {
  const headers = getHeaders();
  headers["Content-Type"] = "application/json";

  const response = await fetch(apiUrl("orders", id), {
    method: "PUT",
    headers: headers,
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error(`PUT gagal: ${response.status}`);
  const result = await response.json();
  return result.data;
}

async function deleteOrderAPI(id) {
  const response = await fetch(apiUrl("orders", id), {
    method: "DELETE",
    headers: getHeaders(),
  });
  if (!response.ok) throw new Error(`DELETE gagal: ${response.status}`);
  const result = await response.json();
  return result.data;
}

// Sisa fungsi lain biarkan sama seperti sebelumnya...
async function tampilkanOrdersAPI() {
  const container = document.getElementById("api-orders");
  if (!container) return;
  try {
    const orders = await getOrdersAPI();
    if (!orders.length) {
      container.innerHTML = `<div style="padding:20px;text-align:center;color:#94a3b8">Belum ada data order dari API.</div>`;
      return;
    }
    container.innerHTML = orders
      .map(
        (order) => `
      <div style="border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:12px;background:white;">
        <strong>${order.id}</strong><div>${order.nama}</div><div>Status: ${order.status}</div>
      </div>`,
      )
      .join("");
  } catch (error) {
    container.innerHTML = `<div style="color:#dc2626">Gagal mengambil data API.</div>`;
  }
}
