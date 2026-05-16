const fs = require("fs");
const assert = require("assert");

const app = fs.readFileSync("public/app.js", "utf8");

assert(
  app.includes("insertBreakAtSelection"),
  "Editor must use a dedicated Enter handler that inserts <br>"
);

assert(
  app.includes('event.inputType !== "insertParagraph"') && app.includes('event.inputType !== "insertLineBreak"'),
  "Editor must intercept browser paragraph and line-break input before default contenteditable markup is inserted"
);

console.log("Editor Enter handling is wired to insert <br>.");
