const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "node_helper.js"), "utf8");

function loadNodeHelper(axios) {
  const notifications = [];
  const NodeHelper = {
    create(definition) {
      definition.sendSocketNotification = (id, payload) =>
        notifications.push({ id, payload });
      return definition;
    }
  };
  const sandbox = {
    module: { exports: {} },
    console: { log() {}, error() {} },
    require(name) {
      if (name === "node_helper") return NodeHelper;
      if (name === "axios") return axios;
      throw new Error(`Unexpected require: ${name}`);
    }
  };
  vm.runInNewContext(source, sandbox, { filename: "node_helper.js" });
  return { helper: sandbox.module.exports, notifications };
}

function createAxios() {
  const calls = [];
  return {
    calls,
    async get(url, config) {
      calls.push({ url, config });
      if (url.endsWith("/api/get_access_token")) {
        return {
          data: {
            token: "access-token",
            validUntil: new Date(Date.now() + 60 * 60 * 1000).toISOString()
          }
        };
      }
      return { data: { services: [] } };
    }
  };
}

async function request(axios, payload) {
  const { helper, notifications } = loadNodeHelper(axios);
  helper.start();
  await helper.socketNotificationReceived("GetTrains", payload);
  return notifications;
}

test("passes destination to the RTT location query as filterTo", async () => {
  const axios = createAxios();
  const notifications = await request(axios, {
    token: "refresh-token",
    origin: "CHI",
    destination: "LAC"
  });

  const locationCall = axios.calls.find((call) => call.url.endsWith("/rtt/location"));
  assert.ok(locationCall);
  assert.equal(locationCall.config.params.code, "gb-nr:CHI");
  assert.equal(locationCall.config.params.filterTo, "LAC");
  assert.equal(locationCall.config.headers.Authorization, "Bearer access-token");
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].id, "GetTrainsResult");
  assert.equal(notifications[0].payload.trainData.services.length, 0);
});

test("omits filterTo when no destination is configured", async () => {
  const axios = createAxios();
  await request(axios, { token: "refresh-token", origin: "CHI" });

  const locationCall = axios.calls.find((call) => call.url.endsWith("/rtt/location"));
  assert.ok(locationCall);
  assert.equal(locationCall.config.params.code, "gb-nr:CHI");
  assert.equal("filterTo" in locationCall.config.params, false);
});
