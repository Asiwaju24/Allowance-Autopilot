const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

let accessToken = localStorage.getItem("aa_access");
let refreshToken = localStorage.getItem("aa_refresh");

export function saveSession({ access, refresh, user }) {
  accessToken = access;
  refreshToken = refresh;
  if (access) localStorage.setItem("aa_access", access);
  if (refresh) localStorage.setItem("aa_refresh", refresh);
  if (user) localStorage.setItem("aa_user", JSON.stringify(user));
}

export function clearSession() {
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem("aa_access");
  localStorage.removeItem("aa_refresh");
  localStorage.removeItem("aa_user");
}

async function refreshAccessToken() {
  if (!refreshToken) return false;
  const response = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh: refreshToken }),
  });
  if (!response.ok) {
    clearSession();
    return false;
  }
  const data = await response.json();
  accessToken = data.access;
  localStorage.setItem("aa_access", accessToken);
  return true;
}

export async function api(path, options = {}, canRefresh = true) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (response.status === 401 && canRefresh && refreshToken && !path.includes("/auth/refresh")) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return api(path, options, false);
  }
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    throw {
      status: response.status,
      code: data.code || "request_error",
      message: data.message || data.detail || "Something went wrong. Please try again.",
      fields: data.fields || {},
    };
  }
  return data;
}

export const authApi = {
  register: (payload) => api("/auth/register", { method: "POST", body: JSON.stringify(payload) }, false),
  login: (payload) => api("/auth/login", { method: "POST", body: JSON.stringify(payload) }, false),
};

export const walletApi = {
  create: (payload) => api("/wallet", { method: "POST", body: JSON.stringify(payload) }),
  dashboard: () => api("/wallet/dashboard"),
  saveEnvelopes: (envelopes) => api("/wallet/envelopes", { method: "PUT", body: JSON.stringify({ envelopes }) }),
  addIncome: (payload) => api("/wallet/income", { method: "POST", body: JSON.stringify(payload) }),
  spend: (id, payload) => api(`/envelopes/${id}/spend`, {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify(payload),
  }),
  advanceDay: () => api("/dev/advance-day", { method: "POST", body: JSON.stringify({}) }),
  forecast: () => api("/wallet/forecast"),
  transactions: () => api("/transactions"),
};

export const sponsorApi = {
  invite: (payload) => api("/sponsor/link", { method: "POST", body: JSON.stringify(payload) }),
  wallets: () => api("/sponsor/wallets"),
  invitations: () => api("/sponsor/invitations"),
  sentInvitations: () => api("/sponsor/invitations/sent"),
  links: () => api("/sponsor/links"),
  accept: (code) => api(`/sponsor/invitations/${code}/accept`, { method: "POST", body: JSON.stringify({}) }),
  updatePermissions: (id, payload) => api(`/sponsor/links/${id}/permissions`, { method: "PUT", body: JSON.stringify(payload) }),
  updateRules: (walletId, envelopes) => api(`/sponsor/wallets/${walletId}/rules`, { method: "PUT", body: JSON.stringify({ envelopes }) }),
  revoke: (id) => api(`/sponsor/links/${id}`, { method: "DELETE" }),
};

export const aiApi = {
  plan: (description) => api("/ai/plan", { method: "POST", body: JSON.stringify({ description }) }),
  forecastWording: () => api("/ai/forecast-wording", { method: "POST", body: JSON.stringify({}) }),
};
