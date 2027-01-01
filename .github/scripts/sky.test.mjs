import test from "node:test";
import assert from "node:assert/strict";
import { codeFromSymbol, condition, mix, skyNow, sun } from "./lib/sky.mjs";

const at = (t) => new Date(`${t}+04:00`);

test("the sun rises and sets when it does in Dubai", () => {
  // 1 January: about 07:04 and 17:40. 21 June: about 05:29 and 19:12.
  for (const [t, up] of [["2027-01-01T06:55", false], ["2027-01-01T07:12", true], ["2027-01-01T17:30", true], ["2027-01-01T17:50", false], ["2027-06-21T05:38", true], ["2027-06-21T19:22", false]]) {
    assert.equal(sun(at(t)).up, up, t);
  }
  assert.ok(Math.abs(sun(at("2027-06-21T12:21")).elevation - 88.2) < 0.5);
});

test("night is dark, noon is light, and progress runs 0 to 1", () => {
  assert.equal(skyNow(at("2027-01-01T20:59")).night, 1);
  assert.equal(skyNow(at("2027-01-01T12:20")).night, 0);
  for (let h = 0; h < 24; h++) {
    const { progress } = sun(at(`2027-03-10T${String(h).padStart(2, "0")}:00`));
    assert.ok(progress >= 0 && progress <= 1);
  }
});

test("weather codes become conditions", () => {
  const c = (code, dust = 0) => condition({ code, dust });
  assert.deepEqual([c(0), c(2), c(3), c(45), c(51), c(63), c(81), c(95), c(0, 300), c(63, 300)], ["clear", "partly", "cloudy", "fog", "drizzle", "rain", "rain", "storm", "dust", "rain"]);
  assert.equal(condition(null), "clear");
  assert.equal(skyNow(at("2027-01-01T12:00")).temp, null);
  assert.equal(mix("#000000", "#ffffff", 0.5), "#808080");
});

test("MET Norway symbols become weather codes", () => {
  assert.deepEqual(["clearsky_night", "fair_day", "partlycloudy_night", "cloudy", "fog", "lightrainshowers_day", "rain", "heavyrainandthunder"].map(codeFromSymbol), [0, 1, 2, 3, 45, 51, 63, 95]);
});
