// Runs the unit tests. Usage, from the project's root: npm test
import * as shoulda from "./vendor/shoulda.js";

const projectDir = new URL("..", import.meta.url).pathname;
// The tests read the extension's files relative to the working directory.
Deno.chdir(projectDir + "extension");

const files = Array.from(Deno.readDirSync(projectDir + "tests/unit_tests")).map((f) => f.name).sort();
for (const f of files.filter((f) => f.endsWith("_test.js"))) {
  await import(`./unit_tests/${f}`);
}
Deno.exit(await shoulda.run() ? 0 : 1);
