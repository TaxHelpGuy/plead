const fs = require("fs");
const assert = require("assert");

const css = fs.readFileSync("public/styles.css", "utf8");

function declarationsFor(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "m"));
  assert(match, `Missing CSS rule for ${selector}`);
  return Object.fromEntries(
    match[1]
      .split(";")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const index = line.indexOf(":");
        return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
      })
  );
}

function toLineUnits(value, label) {
  const lineCalc = value.match(/^calc\(var\(--line-height\) \* ([0-9.]+)\)$/);
  if (lineCalc) {
    return Number(lineCalc[1]);
  }

  const inches = value.match(/^([0-9.]+)in$/);
  if (inches) {
    return Number(inches[1]) * 3;
  }

  assert.fail(`${label} must be expressed as whole pleading line units, got ${value}`);
}

const captionTop = declarationsFor(".caption-top");
const courtTitle = declarationsFor(".court-title");
const captionGrid = declarationsFor(".caption-grid");
const caseTitle = declarationsFor(".case-title");
const bodyText = declarationsFor(".body-text");
const bodyPageText = declarationsFor(".body-page .body-text");
const alignFull = declarationsFor(".align-full");

let firstBodyStartLine;
if (bodyText.position === "absolute") {
  firstBodyStartLine = toLineUnits(bodyText.top, ".body-text top");
  assert.strictEqual(
    bodyText["margin-top"],
    "0",
    "Absolutely positioned body text must not add margin drift"
  );
} else {
  firstBodyStartLine =
    toLineUnits(captionTop.height, ".caption-top height") +
    toLineUnits(courtTitle["min-height"], ".court-title min-height") +
    toLineUnits(captionGrid["margin-top"], ".caption-grid margin-top") +
    toLineUnits(caseTitle["min-height"], ".case-title min-height") +
    toLineUnits(bodyText["margin-top"], ".body-text margin-top");
}

assert(
  Number.isInteger(firstBodyStartLine),
  `First-page body starts at ${firstBodyStartLine} line units; it must start exactly on a numbered pleading line`
);

assert.strictEqual(
  bodyText["line-height"],
  "var(--line-height)",
  "Body text line-height must use the same line height as the pleading numbers"
);

assert.strictEqual(
  bodyText["white-space"],
  "break-spaces",
  "Body text must render typed spaces as layout-significant whitespace"
);

assert.strictEqual(
  alignFull["text-align-last"],
  "justify",
  "Full justification must visibly justify the selected block, including the final line"
);

assert.strictEqual(
  bodyPageText.top,
  "0",
  "Continuation body pages must start on line 1 of the pleading grid"
);

console.log(`Body starts on pleading line grid after ${firstBodyStartLine} line units.`);
