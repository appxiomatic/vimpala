// The tutorial, which is the page behind "How to Use Vimpala" in the toolbar's popup. The extension runs in this
// page too (see all_content_scripts.js), so its keys really work. This only marks what the user has tried.

const keyDelay = 1000; // How soon the second "g" of "gg" must come.

export class Tutorial {
  constructor(root) {
    this.root = root;
    this.steps = Array.from(root.querySelectorAll("[data-step]"));
    this.position = 0;
    this.lastG = -Infinity;
    this.update();
  }

  // Handles a key, and returns the names of the keys it stands for on this page. E.g. the second "g" in a row is
  // "gg".
  press(key, time) {
    let name = key;
    if (key == "g") {
      const isSecond = time - this.lastG < keyDelay;
      this.lastG = isSecond ? -Infinity : time;
      name = isSecond ? "gg" : null;
    } else {
      this.lastG = -Infinity;
    }
    if (name == null) {
      return null;
    }
    for (const el of this.root.querySelectorAll(".keys [data-key]")) {
      if (el.dataset.key == name) {
        el.classList.add("pressed");
      }
    }
    if (name == "h" || name == "l") {
      this.walk(name == "h" ? -1 : 1);
    }
    this.update();
    return name;
  }

  walk(direction) {
    this.position = Math.max(-5, Math.min(5, this.position + direction));
    const walker = this.root.querySelector("#walker");
    walker.style.setProperty("--x", `${this.position * 44}px`);
    walker.style.setProperty("--facing", direction);
  }

  arrive(place) {
    const el = this.root.querySelector("#arrival");
    el.textContent = `You've landed at ${place.replace(/^The/, "the")}.`;
    el.hidden = false;
    this.hasArrived = true;
    this.update();
  }

  update() {
    for (const step of this.steps) {
      const isDone = Array.from(step.querySelectorAll(".keys kbd"))
        .every((el) => el.classList.contains("pressed"));
      // Pressing "f" only shows the labels.
      step.classList.toggle("done", isDone && (step.dataset.step != "link" || this.hasArrived == true));
    }
    const count = this.steps.filter((step) => step.classList.contains("done")).length;
    const isFinished = count == this.steps.length;
    this.root.querySelector("#progress").style.setProperty("--progress", count / this.steps.length);
    this.root.querySelector("#count").textContent = isFinished
      ? "You made it!"
      : `${count} of ${this.steps.length}`;
  }
}

function init() {
  const tutorial = new Tutorial(document);

  // While the labels of links are shown, letters belong to those.
  const isChoosingLink = () => document.querySelector("#vimium-hint-marker-container") != null;

  globalThis.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || isChoosingLink()) {
      return;
    }
    const name = tutorial.press(event.key, event.timeStamp);
    for (const el of document.querySelectorAll("[data-key]")) {
      if (el.dataset.key == name) {
        el.classList.add("down");
        // The key can come up in the Vomnibar or the help instead, so don't wait for that.
        setTimeout(() => el.classList.remove("down"), 140);
      }
    }
  }, true);

  for (const link of document.querySelectorAll(".places a")) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      tutorial.arrive(link.textContent);
    });
  }
}

const testEnv = globalThis.window == null;
if (!testEnv) {
  init();
}
