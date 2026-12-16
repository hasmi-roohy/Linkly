import test from "node:test";
import assert from "node:assert/strict";
import { validateWorkflowGraph } from "../src/lib/workflow-validation";
import { validateOutboundUrl } from "../src/lib/outbound-url";
import { validStripeSignature } from "../src/lib/stripe-signature";
import { createHmac } from "node:crypto";

const a = { id: "a", type: "MANUAL_TRIGGER", position: { x: 0, y: 0 }, data: {} };
const b = { id: "b", type: "HTTP_REQUEST", position: { x: 100, y: 0 }, data: {} };
const edge = { source: "a", target: "b" };

test("valid connected graph is accepted", () => {
  assert.equal(validateWorkflowGraph([a, b], [edge]), null);
});

test("disconnected graph is accepted", () => {
  assert.equal(validateWorkflowGraph([a, b], []), null);
});

test("duplicate node IDs are rejected", () => {
  assert.match(validateWorkflowGraph([a, a], []) ?? "", /unique/);
});

test("dangling edge is rejected", () => {
  assert.match(validateWorkflowGraph([a], [edge]) ?? "", /reference/);
});

test("cyclic graph is rejected", () => {
  assert.match(validateWorkflowGraph([a, b], [edge, { source: "b", target: "a" }]) ?? "", /cycle/);
});

test("invalid positions are rejected", () => {
  assert.match(validateWorkflowGraph([{ ...a, position: { x: NaN, y: 1 } }], []) ?? "", /position/);
});

test("HTTP validator blocks localhost and metadata IPs", async () => {
  for (const url of ["http://localhost:3000/", "http://127.0.0.1/", "http://169.254.169.254/latest/meta-data/", "http://10.0.0.1/"]) {
    await assert.rejects(validateOutboundUrl(url));
  }
});

test("HTTP validator allows well-formed public IPv4 destinations in development", async () => {
  if (process.env.NODE_ENV === "production") return;
  assert.equal(await validateOutboundUrl("https://8.8.8.8/example"), "https://8.8.8.8/example");
});

test("Stripe signature verification accepts genuine payloads and rejects tampering", () => {
  const secret = "whsec_example_test";
  const body = JSON.stringify({ id: "evt_123", type: "payment_intent.succeeded" });
  const timestamp = Math.floor(Date.now() / 1000);
  const hash = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  const header = `t=${timestamp},v1=${hash}`;
  assert.equal(validStripeSignature(body, header, secret), true);
  assert.equal(validStripeSignature(body + " ", header, secret), false);
  assert.equal(validStripeSignature(body, header, "wrong_secret"), false);
  assert.equal(validStripeSignature(body, null, secret), false);
  const staleTime = timestamp - 601;
  const staleHash = createHmac("sha256", secret).update(`${staleTime}.${body}`).digest("hex");
  assert.equal(validStripeSignature(body, `t=${staleTime},v1=${staleHash}`, secret), false);
});
