/**
 * Tests for Lark target normalization
 */

import { describe, it, expect } from "vitest";

// Replicate normalization logic for testing
function normalizeLarkTarget(target: string): string {
  const trimmed = target.trim();
  
  // Remove lark: prefix if present
  if (trimmed.toLowerCase().startsWith("lark:")) {
    return trimmed.slice(5).trim();
  }
  
  return trimmed;
}

function looksLikeLarkId(target: string): boolean {
  const normalized = normalizeLarkTarget(target);
  
  // Open ID format: ou_xxxx
  if (/^ou_[a-f0-9]{32}$/i.test(normalized)) return true;
  
  // Chat ID format: oc_xxxx
  if (/^oc_[a-f0-9]{32}$/i.test(normalized)) return true;
  
  // User ID format: on_xxxx (union ID)
  if (/^on_[a-f0-9]{32}$/i.test(normalized)) return true;
  
  // Email format
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return true;
  
  return false;
}

describe("Target Normalization", () => {
  it("should normalize targets with lark: prefix", () => {
    expect(normalizeLarkTarget("lark:ou_abc123")).toBe("ou_abc123");
    expect(normalizeLarkTarget("LARK:ou_abc123")).toBe("ou_abc123");
    expect(normalizeLarkTarget("Lark:ou_abc123")).toBe("ou_abc123");
  });

  it("should handle targets without prefix", () => {
    expect(normalizeLarkTarget("ou_abc123")).toBe("ou_abc123");
    expect(normalizeLarkTarget("oc_abc123")).toBe("oc_abc123");
  });

  it("should trim whitespace", () => {
    expect(normalizeLarkTarget("  ou_abc123  ")).toBe("ou_abc123");
    expect(normalizeLarkTarget("lark:  ou_abc123  ")).toBe("ou_abc123");
  });
});

describe("ID Detection", () => {
  it("should recognize open IDs", () => {
    expect(looksLikeLarkId("ou_a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4")).toBe(true);
    expect(looksLikeLarkId("lark:ou_a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4")).toBe(true);
  });

  it("should recognize chat IDs", () => {
    expect(looksLikeLarkId("oc_7a706d10a42f84a3df1ac9c67e786f13")).toBe(true);
  });

  it("should recognize union IDs", () => {
    expect(looksLikeLarkId("on_7a706d10a42f84a3df1ac9c67e786f13")).toBe(true);
  });

  it("should recognize email addresses", () => {
    expect(looksLikeLarkId("user@example.com")).toBe(true);
    expect(looksLikeLarkId("test.user@company.co")).toBe(true);
  });

  it("should reject invalid formats", () => {
    expect(looksLikeLarkId("random_string")).toBe(false);
    expect(looksLikeLarkId("ou_short")).toBe(false);
    expect(looksLikeLarkId("123456789")).toBe(false);
  });
});
