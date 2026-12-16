const BASE = (import.meta.env.VITE_API_URL || "http://localhost:8001") + "/api";
export const token = () => localStorage.getItem("token");

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token() && { Authorization: `Bearer ${token()}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token()) { localStorage.removeItem("token"); location.reload(); }
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Please try again.");
  return data;
}

export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const today = () => new Date().toLocaleDateString("sv"); // local YYYY-MM-DD
export const daysLeft = (d) => Math.round((new Date(d) - new Date(today())) / 864e5);
export const dueLabel = (l) => {
  if (l.status === "paid") return "Paid";
  const n = daysLeft(l.due_date);
  return n < 0 ? `${-n} day${n === -1 ? "" : "s"} overdue` : n === 0 ? "Due today" : `${n} day${n === 1 ? "" : "s"} left`;
};
export const tone = (l) => (l.status === "paid" ? "ok" : daysLeft(l.due_date) < 0 ? "bad" : daysLeft(l.due_date) <= 7 ? "warn" : "calm");
export const niceDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
