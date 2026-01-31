/**
 * Tests for send utilities
 */

import { describe, it, expect } from "vitest";
import { looksLikeLarkId, normalizeLarkTarget } from "../send.js";

describe("looksLikeLarkId", () => {
  it("recognizes open_id format", () => {
    expect(looksLikeLarkId("ou_1234567890abcdef")).toBe(true);
  });

  it("recognizes chat_id format", () => {
    expect(looksLikeLarkId("oc_abcdef1234567890")).toBe(true);
  });

  it("recognizes union_id format", () => {
    expect(looksLikeLarkId("on_xyz1234567890abc")).toBe(true);
  });

  it("recognizes lark: prefix", () => {
    expect(looksLikeLarkId("lark:ou_12345")).toBe(true);
  });

  it("rejects plain email", () => {
    expect(looksLikeLarkId("user@example.com")).toBe(false);
  });

  it("rejects random strings", () => {
    expect(looksLikeLarkId("hello world")).toBe(false);
  });
});

describe("normalizeLarkTarget", () => {
  it("trims whitespace", () => {
    expect(normalizeLarkTarget("  ou_12345  ")).toBe("ou_12345");
  });

  it("removes lark: prefix", () => {
    expect(normalizeLarkTarget("lark:ou_12345")).toBe("ou_12345");
  });

  it("preserves valid IDs", () => {
    expect(normalizeLarkTarget("ou_abc123")).toBe("ou_abc123");
    expect(normalizeLarkTarget("oc_chat456")).toBe("oc_chat456");
  });
});
