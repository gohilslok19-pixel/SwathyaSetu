import assert from "node:assert/strict";
import test from "node:test";
import {
  canAccessPath,
  getDefaultRouteForRole,
  hasPermission,
} from "../src/features/auth/permissions";
import { signSessionToken, verifySessionToken } from "../src/lib/session";
import { MOCK_DEMO_USERS } from "../src/services/mock/authFixtures";
import { mockAuthService } from "../src/services/mock/mockAuthService";

test("RBAC permissions isolate Doctor and Supervisor scopes and fail closed", () => {
  assert.equal(hasPermission("DOCTOR", "doctor:triage:read"), true);
  assert.equal(hasPermission("DOCTOR", "supervisor:village:read"), false);
  assert.equal(hasPermission("SUPERVISOR", "supervisor:village:read"), true);
  assert.equal(hasPermission("SUPERVISOR", "doctor:triage:read"), false);
  assert.equal(hasPermission(null, "doctor:overview:read"), false);
  assert.equal(hasPermission(undefined, "notifications:read"), false);
});

test("Route path guard enforces strict role boundaries", () => {
  assert.equal(canAccessPath("DOCTOR", "/doctor"), true);
  assert.equal(canAccessPath("DOCTOR", "/doctor/profile"), true);
  assert.equal(canAccessPath("DOCTOR", "/supervisor"), false);
  assert.equal(canAccessPath("SUPERVISOR", "/supervisor"), true);
  assert.equal(canAccessPath("SUPERVISOR", "/supervisor/notifications"), true);
  assert.equal(canAccessPath("SUPERVISOR", "/doctor"), false);
  assert.equal(canAccessPath(null, "/doctor"), false);
  assert.equal(getDefaultRouteForRole("DOCTOR"), "/doctor");
  assert.equal(getDefaultRouteForRole("SUPERVISOR"), "/supervisor");
});

test("MockAuthService authenticates valid demo credentials and rejects invalid ones", async () => {
  const doctorResult = await mockAuthService.login({
    identifier: "doctor@swasthsetu.demo",
    password: "DemoDoctor#2026",
  });
  assert.equal(doctorResult.ok, true);
  if (doctorResult.ok) {
    assert.equal(doctorResult.user.role, "DOCTOR");
    assert.equal(doctorResult.redirectTo, "/doctor");
  }

  const supervisorResult = await mockAuthService.login({
    identifier: "sup.rajesh",
    password: "DemoSupervisor#2026",
  });
  assert.equal(supervisorResult.ok, true);
  if (supervisorResult.ok) {
    assert.equal(supervisorResult.user.role, "SUPERVISOR");
    assert.equal(supervisorResult.redirectTo, "/supervisor");
  }

  const badPassword = await mockAuthService.login({
    identifier: "doctor@swasthsetu.demo",
    password: "wrong-password",
  });
  assert.equal(badPassword.ok, false);
  if (!badPassword.ok) {
    assert.equal(badPassword.code, "INVALID_CREDENTIALS");
  }

  const emptyInput = await mockAuthService.login({
    identifier: "   ",
    password: "",
  });
  assert.equal(emptyInput.ok, false);
  if (!emptyInput.ok) {
    assert.equal(emptyInput.code, "VALIDATION_ERROR");
  }
});

test("Session tokens verify integrity and reject tampered or expired tokens", async () => {
  const doctorUser = MOCK_DEMO_USERS[0]?.user;
  assert.ok(doctorUser);

  const now = 1_700_000_000_000;
  const token = await signSessionToken(doctorUser, now);

  const verified = await verifySessionToken(token, now + 1000);
  assert.ok(verified);
  assert.equal(verified.user.role, "DOCTOR");
  assert.equal(verified.user.id, doctorUser.id);

  // Tamper payload (replace role DOCTOR -> SUPERVISOR without re-signing)
  const [payloadB64, sigB64] = token.split(".");
  assert.ok(payloadB64 && sigB64);
  const tamperedPayload = Buffer.from(
    JSON.stringify({
      user: { ...doctorUser, role: "SUPERVISOR" },
      issuedAt: now,
      expiresAt: now + 60_000,
    })
  ).toString("base64url");
  const tamperedResult = await verifySessionToken(`${tamperedPayload}.${sigB64}`, now + 1000);
  assert.equal(tamperedResult, null);

  // Expired token
  const expiredResult = await verifySessionToken(token, now + 1000 * 60 * 60 * 9);
  assert.equal(expiredResult, null);
});
