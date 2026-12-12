import assert from "node:assert/strict";
import test from "node:test";
import * as emailIdentity from "../lib/oauth-identity";

const verified = true;

test("a verified provider changing its email revokes the old email verification", () => {
  assert.equal(typeof emailIdentity.decideEmailVerificationUpdate, "function");
  assert.deepEqual(emailIdentity.decideEmailVerificationUpdate("admin@example.test", verified, "new@example.test"),
    { kind: "revoke" });
});

test("an unverified provider email revokes email-based admin eligibility", () => {
  assert.equal(typeof emailIdentity.decideEmailVerificationUpdate, "function");
  assert.deepEqual(emailIdentity.decideEmailVerificationUpdate("admin@example.test", verified, null),
    { kind: "revoke" });
});

test("a linked provider can confirm the existing email again", () => {
  assert.equal(typeof emailIdentity.decideEmailVerificationUpdate, "function");
  assert.deepEqual(emailIdentity.decideEmailVerificationUpdate("admin@example.test", false, " ADMIN@example.test "),
    { kind: "verify-existing" });
});

test("an unverified address cannot replace an existing account email", () => {
  assert.equal(typeof emailIdentity.decideEmailVerificationUpdate, "function");
  assert.equal(emailIdentity.decideEmailVerificationUpdate("admin@example.test", false, "new@example.test"), null);
});

test("a verified address fills an email-less legacy account", () => {
  assert.equal(typeof emailIdentity.decideEmailVerificationUpdate, "function");
  assert.deepEqual(emailIdentity.decideEmailVerificationUpdate(null, false, "admin@example.test"),
    { kind: "set-initial", email: "admin@example.test" });
});
