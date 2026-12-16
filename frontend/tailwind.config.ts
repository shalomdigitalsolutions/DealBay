import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./modules/**/*.{js,ts,jsx,tsx,mdx}",
    "./data/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "#07165B",
          primary: "#0879E8",
          dark: "#07165B",
          orange: "#FF6500",
          yellow: "#FFD900",
          light: "#E7F6FF",
          "light-blue": "#E7F6FF",
          "light-green": "#DFFFE5",
          "light-pink": "#FFE4F1",
          "light-purple": "#F0E3FF",
          "light-yellow": "#FFF2B8",
          bg: "#F7F9FC",
          text: "#07165B",
          muted: "#52607D",
          success: "#16A34A",
          warning: "#FF6500",
          error: "#DC2626",
        },
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "Segoe UI", "Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 4px 16px rgba(7, 22, 91, 0.06)",
        "card-hover": "0 12px 28px rgba(8, 121, 232, 0.14)",
        search: "0 3px 14px rgba(7, 22, 91, 0.08)",
        "bottom-nav": "0 -4px 20px rgba(7, 22, 91, 0.08)",
      },
    },
  },
  plugins: [],
};
export default config;
