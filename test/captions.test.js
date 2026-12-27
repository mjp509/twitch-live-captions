import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { ClosedCaptions, wrap } from "../js/closed-captions.js";
import { authentication } from "../js/obs.js";
import { DEFAULTS, lookOf, parseSettings, splitList } from "../js/settings.js";
import { HIDDEN, wordHider } from "../js/words.js";

test("wraps at 32 characters without cutting words", () => {
  const rows = wrap("so we are going to try this boss again and see if it goes any better");
  assert.deepEqual(rows, ["so we are going to try this boss", "again and see if it goes any", "better"]);
  assert.deepEqual(wrap("a".repeat(70)).map((r) => r.length), [32, 32, 6]);
  assert.deepEqual(wrap("  "), []);
});

test("closed captions show the last three rows and follow corrections", () => {
  const cc = new ClosedCaptions();
  assert.equal(cc.update({ id: "1", text: "Hello chat." }), "Hello chat.");
  assert.equal(cc.update({ id: "2", text: "Today we are" }), "Hello chat. Today we are");
  assert.equal(cc.update({ id: "2", text: "Today we’re live." }), "Hello chat. Today we're live.");
  const shown = cc.update({ id: "3", text: "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen" });
  assert.equal(shown.split("\n").length, 3);
  assert.ok(shown.endsWith("sixteen"));
});

test("a cleared line can't come back", () => {
  const cc = new ClosedCaptions();
  cc.update({ id: "1", text: "Bye" });
  cc.clear();
  assert.equal(cc.update({ id: "1", text: "Bye now" }), null);
  assert.equal(cc.update({ id: "2", text: "Back" }), "Back");
});

test("closed captions stay within what OBS accepts", () => {
  const cc = new ClosedCaptions();
  for (let i = 0; i < 300; i++) {
    const shown = cc.update({ id: String(i), text: "é".repeat(20) + " and some more words here." });
    assert.ok(Buffer.byteLength(shown) <= 128, shown);
    assert.ok(shown.endsWith("here."));
  }
});

test("hides whole words only", () => {
  const hide = wordHider(["heck", "my street"]);
  assert.equal(hide("What the heck, HECK!"), `What the ${HIDDEN}, ${HIDDEN}!`);
  assert.equal(hide("I live on My  Street."), `I live on ${HIDDEN}.`);
  assert.equal(hide("Checkpoint, heckler, retardant, Niger, snigger"), "Checkpoint, heckler, retardant, Niger, snigger");
  assert.equal(wordHider()("ergneq".replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97))), HIDDEN);
});

test("special characters in hidden words are taken literally", () => {
  assert.equal(wordHider(["c++", "a.b"])("c++ and a.b but not axb"), `${HIDDEN} and ${HIDDEN} but not axb`);
});

test("signs in the way OBS expects", async () => {
  const hash = (text) => createHash("sha256").update(text).digest("base64");
  const expected = hash(hash("supersecretpassword" + "salt=") + "challenge=");
  assert.equal(await authentication("supersecretpassword", { salt: "salt=", challenge: "challenge=" }), expected);
});

test("settings survive damaged or old saves", () => {
  assert.deepEqual(parseSettings(null), DEFAULTS);
  assert.deepEqual(parseSettings("{oops"), DEFAULTS);
  const settings = parseSettings(JSON.stringify({ size: 8, lines: "lots", gone: true }));
  assert.equal(settings.size, 8);
  assert.equal(settings.lines, DEFAULTS.lines);
  assert.ok(!("gone" in settings));
  assert.ok(!("password" in lookOf(settings)));
  assert.deepEqual(splitList(" itsmotch, , OSRS "), ["itsmotch", "OSRS"]);
});
