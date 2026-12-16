import { validateHttpFields } from "../src/features/executions/components/discord/validate-http-fields";
import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { developmentTunnel } from "../src/lib/tunnel";
import { generateGoogleFormScript } from "../src/features/triggers/components/google-form-trigger/utils";

const origin = "https://test.ngrok-free.dev";
const webhook = origin + "/api/webhooks/google-form?workflowId=example";

test("only use the configured HTTPS tunnel in development", () => {
  assert.equal(developmentTunnel("development", origin + "/"), origin);
  assert.equal(developmentTunnel("production", origin), undefined);
  for (const value of [undefined, "bad url", "http://example.com", "https://*.example.com",
    "https://user:pass@example.com", origin + "?secret=x", origin + "/path"]) {
    assert.equal(developmentTunnel("development", value), undefined);
  }
});

function submit(event: unknown, status = 200, response = '{"success":true}') {
  let payload: { responses: Record<string, unknown> } | undefined;
  const code = generateGoogleFormScript(webhook);
  runInNewContext(code + "\nonFormSubmit(event);", {
    event,
    Logger: { log() {} },
    UrlFetchApp: {
      fetch(url: string, options: { method: string; payload: string }) {
        assert.equal(url, webhook);
        assert.equal(options.method, "post");
        payload = JSON.parse(options.payload);
        return { getResponseCode: () => status, getContentText: () => response };
      },
    },
  });
  return payload;
}

test("form submits question names and values to the workflow URL", () => {
  const item = { getItem: () => ({ getTitle: () => "Name" }), getResponse: () => "Sample" };
  const payload = submit({
    response: {
      getItemResponses: () => [item],
      getId: () => "submission",
      getTimestamp: () => "2026-01-01",
      getRespondentEmail: () => null,
    },
  });
  assert.deepEqual(payload?.responses, { Name: "Sample" });
});

test("sheet submissions flatten single answers and retain multiple answers", () => {
  const payload = submit({ namedValues: { Name: ["Sample"], Tags: ["A", "B"] } });
  assert.deepEqual(payload?.responses, { Name: "Sample", Tags: ["A", "B"] });
});

test("manual run sends nothing and webhook errors fail the execution", () => {
  assert.equal(submit(undefined), undefined);
  const event = { namedValues: {} };
  assert.throws(() => submit(event, 502), /HTTP 502/);
  assert.throws(() => submit(event, 200, '{"success":false}'), /did not confirm/);
  assert.throws(() => submit(event, 200, "<html>"));
});


test("Discord detects missing HTTP variables before sending a blank message", () => {
  const context = { userData: { httpResponse: { data: { name: "Sample", count: 0 } } } };
  validateHttpFields("{{userData.httpResponse.data.name}} {{userData.httpResponse.data.count}}", context);
  assert.throws(() => validateHttpFields("{{userdata.httpResponse.data.name}}", context), /Available HTTP variables are userData/);
  assert.throws(() => validateHttpFields("{{userData.httpResponse.data.name}}", {}), /No HTTP output/);
  assert.throws(() => validateHttpFields("{{userData.httpResponse.data.name}}", {
    userData: { httpResponse: { data: [{ name: "Sample" }] } },
  }), /data.name/);
  validateHttpFields("{{#if userData.httpResponse.data.email}}{{userData.httpResponse.data.email}}{{/if}}", context);
});
