import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { describe, expect, it } from "vitest";
import { AddedItemsStore } from "../../packages/server/src/config/AddedItemsStore";
import { configDir } from "../../packages/server/src/config/configDir";
import { tempAddedItems } from "../fakes/addedItems";

describe("AddedItemsStore", () => {
  it("remembers what Claude added, per store, across restarts", () => {
    const { file, store } = tempAddedItems();
    store.add("starmarket", "111");
    store.add("shaws", "222");
    const reopened = new AddedItemsStore(file, () => {});
    expect(reopened.has("starmarket", "111")).toBe(true);
    expect(reopened.has("shaws", "111")).toBe(false);
    expect(reopened.has("shaws", "222")).toBe(true);
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ starmarket: ["111"], shaws: ["222"] });
  });

  it("keeps the file private to the user", () => {
    const { dir, file, store } = tempAddedItems();
    store.add("starmarket", "111");
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(statSync(dir).mode & 0o777).toBe(0o700);
  });

  it("forgets removed items and items no longer in that store's cart", () => {
    const { store } = tempAddedItems();
    store.add("starmarket", "111");
    store.add("starmarket", "222");
    store.add("shaws", "333");
    store.remove("starmarket", "111");
    store.keepOnly("starmarket", ["999"]);
    expect(store.has("starmarket", "111")).toBe(false);
    expect(store.has("starmarket", "222")).toBe(false);
    expect(store.has("shaws", "333")).toBe(true);
  });

  it("starts empty from a broken file, says so once, and writes a good one next time", () => {
    const { dir, file, logs, store } = tempAddedItems();
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, "not json");
    expect(store.has("starmarket", "111")).toBe(false);
    expect(store.has("starmarket", "111")).toBe(false);
    expect(logs).toHaveLength(1);
    store.add("starmarket", "111");
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ starmarket: ["111"] });
  });

  it("starts empty when there is no file yet, without complaint", () => {
    const { logs, store } = tempAddedItems();
    expect(store.has("starmarket", "1")).toBe(false);
    expect(logs).toEqual([]);
  });

  it("logs instead of throwing when it can't write", () => {
    const { dir, logs } = tempAddedItems();
    mkdirSync(dir, { recursive: true });
    const store = new AddedItemsStore(dir, (line) => logs.push(line));
    expect(() => store.add("starmarket", "1")).not.toThrow();
    expect(logs.length).toBeGreaterThan(0);
  });
});

describe("configDir", () => {
  it("uses XDG_CONFIG_HOME when set", () => {
    expect(configDir({ XDG_CONFIG_HOME: "/x" }, "/home/u")).toBe("/x/star-market-shaws-mcp");
  });

  it("falls back to ~/.config", () => {
    expect(configDir({}, "/home/u")).toBe("/home/u/.config/star-market-shaws-mcp");
  });
});

describe("AddedItemsStore with other keys in the file", () => {
  it("writes unknown store keys back unchanged", () => {
    const { file } = tempAddedItems();
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ starmarket: ["1"], shaws: ["2"], safeway: "junk" }));
    const store = new AddedItemsStore(file, () => {});
    expect(store.has("starmarket", "1")).toBe(true);
    store.add("starmarket", "3");
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({
      starmarket: ["1", "3"],
      shaws: ["2"],
      safeway: "junk",
    });
  });

  it("counts a known key with a bad value as empty for that store only", () => {
    const { file } = tempAddedItems();
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ starmarket: 5, shaws: ["2"] }));
    const store = new AddedItemsStore(file, () => {});
    expect(store.has("starmarket", "5")).toBe(false);
    expect(store.has("shaws", "2")).toBe(true);
    store.add("starmarket", "9");
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ starmarket: ["9"], shaws: ["2"] });
  });
});
