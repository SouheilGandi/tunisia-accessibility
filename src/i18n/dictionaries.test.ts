import { describe, expect, it } from "vitest";
import en from "./dictionaries/en.json";
import fr from "./dictionaries/fr.json";

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  );
}

const french = new Map(flatten(fr));
const english = new Map(flatten(en));
const placeholders = (text = "") => [...new Set(text.match(/\{\w+\}/g))].sort();

describe("dictionaries", () => {
  it("have the same texts in both languages", () => {
    expect([...french.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("fill in the same values in both languages", () => {
    const different = [...french].filter(
      ([key, text]) => placeholders(text).join() !== placeholders(english.get(key)).join(),
    );
    expect(different).toEqual([]);
  });

  it("keep French punctuation on the same line as its word", () => {
    // A no-break space (U+00A0) goes before : ; ? ! » and after «.
    expect([...french].filter(([, text]) => / [:;?!»]|« /.test(text))).toEqual([]);
  });
});
