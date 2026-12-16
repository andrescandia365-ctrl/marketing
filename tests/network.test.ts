import assert from "node:assert/strict";
import { test } from "node:test";
import { fromThisComputer, lanAllowed, mayUseApi } from "../server/network.ts";

test("the API answers this computer only, unless ALLOW_LAN is on", () => {
  for (const a of ["127.0.0.1", "::1", "::ffff:127.0.0.1", "127.0.1.1"]) assert.equal(fromThisComputer(a), true, a);
  for (const a of ["192.168.1.20", "10.0.0.5", "::ffff:192.168.0.3", "fe80::1", ""]) assert.equal(mayUseApi(a, {}), false, a);
  assert.equal(mayUseApi("192.168.1.20", { ALLOW_LAN: "1" }), true);
  assert.equal(lanAllowed({ ALLOW_LAN: "sí" }), true);
  assert.equal(lanAllowed({ ALLOW_LAN: "0" }), false);
  assert.equal(lanAllowed({}), false);
});
