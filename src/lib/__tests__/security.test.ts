import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { hasEnterprisePermission, ENTERPRISE_ROLE_PERMISSIONS } from "../auth/rbac.ts";
import { checkRateLimit } from "../security/rate-limit.ts";

function verifyRazorpayHmac(payload: string, secret: string, signatureHex: string): boolean {
  if (!/^[a-f\d]{64}$/i.test(signatureHex)) return false;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const suppliedBuf = Buffer.from(signatureHex, "hex");
  const expectedBuf = Buffer.from(expected, "hex");
  return suppliedBuf.length === expectedBuf.length && crypto.timingSafeEqual(suppliedBuf, expectedBuf);
}

describe("Enterprise RBAC permissions", () => {
  it("grants super_admin full permissions including settings:write and roles:write", () => {
    assert.equal(hasEnterprisePermission("super_admin", "settings:write"), true);
    assert.equal(hasEnterprisePermission("super_admin", "roles:write"), true);
    assert.equal(hasEnterprisePermission("super_admin", "audit:read"), true);
  });

  it("restricts customer to support ticket read/write only", () => {
    assert.equal(hasEnterprisePermission("customer", "tickets:read"), true);
    assert.equal(hasEnterprisePermission("customer", "tickets:write"), true);
    assert.equal(hasEnterprisePermission("customer", "enterprise:read"), false);
    assert.equal(hasEnterprisePermission("customer", "users:write"), false);
    assert.equal(hasEnterprisePermission("customer", "audit:read"), false);
  });

  it("keeps read_only strictly read-only", () => {
    const perms = ENTERPRISE_ROLE_PERMISSIONS.read_only;
    assert.equal(perms.some((p) => p.endsWith(":write")), false);
    assert.equal(hasEnterprisePermission("read_only", "enterprise:read"), true);
  });
});

describe("Rate limiter", () => {
  it("allows requests up to maxRequests and blocks subsequent requests", () => {
    const key = `test-rl-${Date.now()}`;
    const first = checkRateLimit(key, 2, 60_000);
    const second = checkRateLimit(key, 2, 60_000);
    const third = checkRateLimit(key, 2, 60_000);

    assert.equal(first.allowed, true);
    assert.equal(first.remaining, 1);
    assert.equal(second.allowed, true);
    assert.equal(second.remaining, 0);
    assert.equal(third.allowed, false);
    assert.equal(third.remaining, 0);
  });
});

describe("Razorpay HMAC signature verification", () => {
  it("accepts a valid SHA-256 HMAC signature and rejects tampered payloads or invalid hex", () => {
    const secret = "test_webhook_secret_123";
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { amount: 590000, currency: "INR" } } } });
    const validSig = crypto.createHmac("sha256", secret).update(body).digest("hex");

    assert.equal(verifyRazorpayHmac(body, secret, validSig), true);
    assert.equal(verifyRazorpayHmac(`${body} `, secret, validSig), false);
    assert.equal(verifyRazorpayHmac(body, secret, "invalid-signature"), false);
  });
});
