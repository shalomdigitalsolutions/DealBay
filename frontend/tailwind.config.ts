import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./modules/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#1769AA",
          dark: "#123B63",
          light: "#EAF3FC",
          bg: "#F7F9FC",
          text: "#1F2937",
          muted: "#64748B",
          success: "#16A34A",
          warning: "#F59E0B",
          error: "#DC2626",
        },
      },
      fontFamily: {
        sans: ["Segoe UI", "Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 2px 12px rgba(18, 59, 99, 0.06)",
        "card-hover": "0 10px 28px rgba(23, 105, 170, 0.14)",
      },
    },
  },
  plugins: [],
};
export default config;
