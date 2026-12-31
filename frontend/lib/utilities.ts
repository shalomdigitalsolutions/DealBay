export function formatINR(amount: string | number | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") return "₹0";
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (Number.isNaN(num)) return "₹0";
  if (num === 0) return "Free";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatSalaryLPA(minInr: number, maxInr: number): string {
  const minL = (minInr / 100000).toFixed(1).replace(/\.0$/, "");
  const maxL = (maxInr / 100000).toFixed(1).replace(/\.0$/, "");
  return `₹${minL}L – ₹${maxL}L / yr`;
}

export function resolveMediaUrl(url: string | null | undefined, fallback = "/images/placeholders/shopping.png"): string {
  if (!url) return fallback;
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("/images/") ||
    url.startsWith("data:") ||
    url.startsWith("blob:")
  ) {
    return url;
  }
  const base =
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL ||
    (process.env.NODE_ENV === "production" ? "https://api.dealbay.in" : "http://127.0.0.1:3001");
  return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function extractErrorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object") {
    const obj = err as Record<string, unknown>;
    if (typeof obj.detail === "string") return obj.detail;
    const firstKey = Object.keys(obj)[0];
    if (firstKey) {
      const val = obj[firstKey];
      if (Array.isArray(val) && val.length > 0) return `${firstKey}: ${String(val[0])}`;
      if (typeof val === "string") return val;
    }
  }
  return fallback;
}

export const INDIAN_CITIES = [
  "Hyderabad",
  "Secunderabad",
  "Bengaluru",
  "Chennai",
  "Vijayawada",
  "Visakhapatnam",
  "Warangal",
  "Karimnagar",
  "Guntur",
  "Mumbai",
  "Pune",
  "Delhi",
  "Ahmedabad",
  "Jaipur",
  "Kochi",
];

export const INDIAN_STATES = [
  "Telangana",
  "Andhra Pradesh",
  "Karnataka",
  "Tamil Nadu",
  "Maharashtra",
  "Delhi",
  "Gujarat",
  "Rajasthan",
  "Kerala",
  "West Bengal",
  "Uttar Pradesh",
];
