import "./all_content_scripts.js";
import * as allCommands from "../background_scripts/all_commands.js";

// The ordering we show key bindings is alphanumerical, except that special keys sort to the end.
function compareKeys(a, b) {
  a = a.replace("<", "~");
  b = b.replace("<", "~");
  if (a < b) {
    return -1;
  } else if (b < a) {
    return 1;
  } else {
    return 0;
  }
}

function replaceBackticksWithCodeTags(str) {
  let count = 0;
  return str.replace(/`/g, (_match) => {
    count++;
    return count % 2 === 1 ? "<code>" : "</code>";
  });
}

async function populatePage() {
  const h2s = document.querySelectorAll("h2");
  const byGroup = Object.groupBy(allCommands.list, (el) => el.group);
  const commandToOptionsToKeys =
    (await chrome.storage.session.get("commandToOptionsToKeys")).commandToOptionsToKeys;

  const commandTemplate = document.querySelector("template#command").content;
  const keysTemplate = document.querySelector("template#keys").content;

  for (const h2 of Array.from(h2s)) {
    const group = h2.dataset["group"];
    const groupEl = h2.parentElement.querySelector(".group");
    let commands = byGroup[group];
    // Display them in alphabetical order.
    commands = commands.sort((a, b) => a.name.localeCompare(b.name));
    for (const command of commands) {
      // Here, we're going to list all of the keys bound to this command, and for now, we're not
      // going to visually distinguish versions of the command with options and versions without.
      const keys = Object.values(commandToOptionsToKeys[command.name] || {})
        .flat(1);
      const el = commandTemplate.cloneNode(true);
      // Used for linking to commands using the URL fragment, and by the tests.
      el.querySelector(".command").id = command.name;
      el.querySelector(".name").textContent = command.name;

      const keysEl = el.querySelector(".key-bindings");
      for (const key of keys.sort(compareKeys)) {
        const node = keysTemplate.cloneNode(true);
        node.querySelector(".key").textContent = key;
        keysEl.appendChild(node);
      }

      el.querySelector(".desc").textContent = command.desc;
      if (command.details) {
        el.querySelector(".details").textContent = command.details;
      }

      if (command.options) {
        const ul = el.querySelector(".options ul");
        for (const [name, desc] of Object.entries(command.options)) {
          const li = document.createElement("li");
          li.innerHTML = `<code>${name}</code>: ` + replaceBackticksWithCodeTags(desc);
          ul.appendChild(li);
        }
      } else {
        el.querySelector(".options").remove();
      }
      groupEl.appendChild(el);
    }
  }
}

// Shows only the commands which contain every word of the query, in their names, descriptions or keys.
function filterCommands(query) {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word);
  for (const section of document.querySelectorAll("main section")) {
    const commands = Array.from(section.querySelectorAll(".command"));
    for (const el of commands) {
      const keys = Array.from(el.querySelectorAll(".key")).map((key) => key.textContent);
      const text = [".desc", ".name", ".details"].map((s) => el.querySelector(s).textContent)
        .join(" ").toLowerCase();
      el.hidden = !words.every((word) =>
        text.includes(word) || keys.some((key) => key.toLowerCase() == word)
      );
    }
    section.hidden = commands.every((el) => el.hidden);
  }
  document.querySelector("#no-results").hidden =
    document.querySelector("main section:not([hidden])") != null;
}

// Marks the section which is being read in the sidebar.
function updateCurrentSection() {
  const headings = Array.from(document.querySelectorAll("main section:not([hidden]) h2"));
  const isAtEnd = globalThis.innerHeight + globalThis.scrollY >= document.body.scrollHeight - 2;
  const read = headings.filter((el) => el.getBoundingClientRect().top < 160);
  const current = (isAtEnd ? headings.at(-1) : read.at(-1)) ?? headings[0];
  for (const link of document.querySelectorAll("#sidebar a[href^='#']")) {
    link.toggleAttribute("aria-current", link.hash == `#${current?.id}`);
  }
}

const testEnv = globalThis.window == null;
if (!testEnv) {
  document.addEventListener("DOMContentLoaded", async () => {
    await Settings.onLoaded();
    DomUtils.injectThemeVariables();
    DomUtils.injectUserCss();
    await populatePage();
    document.querySelector("#filter").addEventListener("input", (event) => {
      filterCommands(event.target.value);
      updateCurrentSection();
    });
    document.addEventListener("scroll", updateCurrentSection, { passive: true });
    updateCurrentSection();
    // The browser couldn't scroll to a command before it existed.
    if (location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  });
}

export { filterCommands, populatePage };
