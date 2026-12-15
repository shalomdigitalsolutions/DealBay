import { describe, expect, it } from "vitest";
import { formatINR, formatSalaryLPA, resolveMediaUrl } from "@/lib/utilities";

describe("DealBay frontend utilities", () => {
  it("formats Indian Rupee amounts accurately", () => {
    expect(formatINR(12999)).toBe("₹12,999");
    expect(formatINR(0)).toBe("Free");
    expect(formatINR("2499.50")).toContain("2,499.5");
  });

  it("formats Indian CTC salary ranges in LPA", () => {
    expect(formatSalaryLPA(800000, 1400000)).toBe("₹8L – ₹14L / yr");
  });

  it("resolves local and media URLs safely", () => {
    expect(resolveMediaUrl("/images/shopping/smartphone.png")).toBe("/images/shopping/smartphone.png");
    expect(resolveMediaUrl("/media/uploads/item.png")).toBe("http://127.0.0.1:8000/media/uploads/item.png");
    expect(resolveMediaUrl(null, "/images/placeholders/shopping.png")).toBe("/images/placeholders/shopping.png");
  });
});
