/* eslint-disable */
const NodeHelper = require("node_helper");
const axios = require("axios");

const BASE_URL = "https://data.rtt.io";
const REFRESH_MARGIN_MS = 60 * 1000;

module.exports = NodeHelper.create({
  start() {
    this.cache = {}; // refresh token -> { token, expires }
  },

  async getAccessToken(refreshToken, force = false) {
    const c = this.cache[refreshToken];
    if (!force && c && c.expires - REFRESH_MARGIN_MS > Date.now()) return c.token;

    const res = await axios.get(`${BASE_URL}/api/get_access_token`, {
      headers: { Authorization: `Bearer ${refreshToken}` }
    });
    const { token, validUntil } = res.data;
    if (!token) throw new Error("No token in get_access_token response");

    this.cache[refreshToken] = {
      token,
      expires: Date.parse(validUntil) || Date.now() + 5 * 60 * 1000
    };
    return token;
  },

  async fetchLocation(refreshToken, origin, destination, force = false) {
    const accessToken = await this.getAccessToken(refreshToken, force);
    const params = { code: `gb-nr:${origin}` };
    if (destination) params.filterTo = destination;
    return axios.get(`${BASE_URL}/rtt/location`, {
      params,
      headers: { Authorization: `Bearer ${accessToken}` }
    });
  },

  async socketNotificationReceived(notification, payload) {
    if (notification !== "GetTrains") return;

    const data = {};
    const refreshToken = String(payload.token || "").trim().replace(/^["']|["']$/g, "");
    const destination = String(payload.destination || "").trim();
    console.log(
      `[trains] token length=${refreshToken.length}, origin=${payload.origin}, destination=${destination || "(any)"}`
    );

    try {
      let res;
      try {
        res = await this.fetchLocation(refreshToken, payload.origin, destination);
      } catch (e) {
        const status = e.response && e.response.status;
        // Only retry if a minted token was rejected, not if the exchange itself failed
        if ([401, 403].includes(status) && !e.config.url.includes("get_access_token")) {
          delete this.cache[refreshToken];
          res = await this.fetchLocation(refreshToken, payload.origin, destination, true);
        } else {
          throw e;
        }
      }
      data.trainData = res.data;
      console.log(res.data);
    } catch (e) {
      console.log(
        "[trains] failed:",
        e.config && e.config.url,
        e.response && e.response.status,
        JSON.stringify(e.response && e.response.data)
      );
      data.error = e;
    }

    this.sendSocketNotification("GetTrainsResult", data);
  }
});
