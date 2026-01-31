/**
 * Tests for message deduplication logic
 */

import { describe, it, expect, beforeEach } from "vitest";

// Replicate the deduplication logic for testing
const processedMessages = new Map<string, number>();
const MESSAGE_DEDUPE_TTL_MS = 5 * 60 * 1000;

function shouldProcessMessage(messageId: string, now = Date.now()): boolean {
  // Clean up old entries
  for (const [id, timestamp] of processedMessages) {
    if (now - timestamp > MESSAGE_DEDUPE_TTL_MS) {
      processedMessages.delete(id);
    }
  }
  
  // Check if already processed
  if (processedMessages.has(messageId)) {
    return false;
  }
  
  // Mark as processed
  processedMessages.set(messageId, now);
  return true;
}

function clearDedupeCache() {
  processedMessages.clear();
}

describe("Message Deduplication", () => {
  beforeEach(() => {
    clearDedupeCache();
  });

  it("should process new messages", () => {
    expect(shouldProcessMessage("msg_001")).toBe(true);
    expect(shouldProcessMessage("msg_002")).toBe(true);
  });

  it("should reject duplicate messages", () => {
    expect(shouldProcessMessage("msg_001")).toBe(true);
    expect(shouldProcessMessage("msg_001")).toBe(false);
    expect(shouldProcessMessage("msg_001")).toBe(false);
  });

  it("should allow same message after TTL expires", () => {
    const now = Date.now();
    
    expect(shouldProcessMessage("msg_001", now)).toBe(true);
    expect(shouldProcessMessage("msg_001", now + 1000)).toBe(false);
    
    // After TTL expires
    const afterTTL = now + MESSAGE_DEDUPE_TTL_MS + 1000;
    expect(shouldProcessMessage("msg_001", afterTTL)).toBe(true);
  });

  it("should handle multiple different messages", () => {
    expect(shouldProcessMessage("msg_001")).toBe(true);
    expect(shouldProcessMessage("msg_002")).toBe(true);
    expect(shouldProcessMessage("msg_003")).toBe(true);
    
    // Duplicates should be rejected
    expect(shouldProcessMessage("msg_001")).toBe(false);
    expect(shouldProcessMessage("msg_002")).toBe(false);
  });

  it("should clean up expired entries", () => {
    const now = Date.now();
    
    shouldProcessMessage("msg_old", now);
    shouldProcessMessage("msg_new", now + MESSAGE_DEDUPE_TTL_MS + 1000);
    
    // Old message should be cleaned up, so it can be processed again
    expect(shouldProcessMessage("msg_old", now + MESSAGE_DEDUPE_TTL_MS + 2000)).toBe(true);
  });
});
