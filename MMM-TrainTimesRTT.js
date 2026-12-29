/* eslint-disable */

const CALL_TYPES = ["CALL", "STARTS", "TERMINATES", "CANCELLED"];
const BUS_MODES = ["BUS", "SCHEDULED_BUS", "REPLACEMENT_BUS"];

Module.register("MMM-TrainTimesRTT", {
  defaults: {
    origin: "LDS",
    destination: "",
    token: undefined,
    amount: 5,
    refreshTime: 5,
    boardType: "arrivals" // "arrivals" or "departures"
  },

  __getData() {
    this.sendSocketNotification("GetTrains", {
      origin: this.config.origin,
      destination: this.config.destination,
      token: this.config.token
    });
  },

  start() {
    setTimeout(() => {
      setInterval(() => {
        this.__getData();
      }, this.config.refreshTime * 60000);
      this.__getData();
    }, 1000);
  },

  socketNotificationReceived(id, payload) {
    if (id === "GetTrainsResult") {
      this.payload = payload;
      this.updateDom(300);
    }
  },

  formatTime(iso) {
    return iso ? moment(iso).format("HH:mm") : "";
  },

  getStatus(booked, real, isBus, cancelled) {
    if (cancelled) return { text: "Cancelled", class: "darkred" };
    if (isBus) return { text: "BUS", class: "darkred" };
    if (!real) return { text: "Scheduled", class: "" };

    const diff = moment(real).diff(moment(booked), "minutes");
    if (diff > 0) {
      return { text: "Late", class: diff < 10 ? "orange" : "red" };
    } else if (diff < 0) {
      return { text: "Early", class: "lightblue" };
    }
    return { text: "On Time", class: "green" };
  },

  buildTrains(services) {
    const preferArrival = this.config.boardType !== "departures";

    return (services || [])
      .map((s) => {
        const t = s.temporalData || {};
        const meta = s.scheduleMetadata || {};

        // Pick arrival or departure, falling back to the other if this
        // service has no advertised time of the preferred kind
        const first = preferArrival ? t.arrival : t.departure;
        const second = preferArrival ? t.departure : t.arrival;
        const time = first && first.scheduleAdvertised ? first : second;

        if (!time || !time.scheduleAdvertised) return null; // no advertised time
        if (meta.inPassengerService === false) return null; // not a passenger service
        if (!CALL_TYPES.includes(t.displayAs)) return null; // passes / diverted / null

        const isBus = BUS_MODES.includes(meta.modeType);
        const cancelled = t.displayAs === "CANCELLED" || !!time.isCancelled;
        const real =
          time.realtimeActual || time.realtimeForecast || time.realtimeEstimate;
        const dest = s.destination && s.destination[0] && s.destination[0].location;

        return {
          destination: dest ? dest.description : "",
          booked: this.formatTime(time.scheduleAdvertised),
          // Original behaviour: realtime time only shown for non-cancelled trains
          real: !isBus && !cancelled ? this.formatTime(real) : "",
          status: this.getStatus(time.scheduleAdvertised, real, isBus, cancelled)
        };
      })
      .filter(Boolean) // filter first...
      .slice(0, this.config.amount); // ...then cap
  },

  getTemplateData() {
    const p = this.payload;
    if (!p) return { loaded: false, config: this.config };

    if (p.error) {
      return {
        loaded: true,
        error: p.error.message || "Unable to load train data",
        config: this.config
      };
    }

    // trainData is "" on a 204 (no services found)
    const td = p.trainData || {};
    const loc = (td.query && td.query.location) || {};

    return {
      loaded: true,
      station: loc.description || this.config.origin,
      crs: (loc.shortCodes && loc.shortCodes[0]) || this.config.origin,
      trains: this.buildTrains(td.services),
      config: this.config
    };
  },

  getScripts() {
    return ["moment.js"];
  },

  getTemplate() {
    return "TrainInfo.njk";
  },

  getStyles() {
    return ["trains.css"];
  }
});
