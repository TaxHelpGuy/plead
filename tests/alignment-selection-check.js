const fs = require("fs");
const assert = require("assert");

const app = fs.readFileSync("public/app.js", "utf8");

assert(
  app.includes("lastEditorRange"),
  "Formatting buttons must remember the last valid editor selection"
);

assert(
  app.includes("getStoredActiveRange"),
  "Formatting buttons must recover the stored selection before applying alignment"
);

assert(
  app.includes("rememberActiveEditorRange"),
  "Selection changes inside editable fields must be captured before toolbar clicks"
);

console.log("Alignment toolbar uses stored editor selection.");
