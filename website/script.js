const calm = matchMedia("(prefers-reduced-motion: reduce)");
const night = matchMedia("(prefers-color-scheme: dark)");

// Point the download buttons to the latest release's zip file. Until this works, they lead to its page.
async function findLatestRelease() {
  const response = await fetch("https://api.github.com/repos/appxiomatic/vimpala/releases/latest");
  if (!response.ok) return;
  const release = await response.json();
  const file = release.assets.find((asset) => asset.name.endsWith(".zip"));
  if (!file) return;
  for (const button of document.querySelectorAll("[data-download]")) {
    button.href = file.browser_download_url;
  }
  const megabytes = Math.max(1, Math.round(file.size / 1e6));
  document.querySelector("[data-version]").textContent = `Version ${release.tag_name.replace(/^v/, "")}, ${megabytes} MB. `;
}
findLatestRelease().catch(() => {});

// The videos have a version for the day and one for the night. They only play while they're on the screen.
const icons = {
  pause: '<path d="M4.5 3v10M11.5 3v10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  play: '<path d="M5 3.2v9.6L12.8 8z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
};
const labels = {
  links: "Labels appear on a page's links. Typing one opens an article about leopards, and H goes back.",
  scroll: "A page scrolls down and up, to its end, and back to its start.",
  vomnibar: "A search bar opens and lists the recent tabs. Typing \"jour\", then pressing tab and return, switches to a trip journal.",
  find: "Typing \"impala\" in the find bar highlights it on the page. n and N move between the matches.",
};
const playing = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    target.isOnScreen = isIntersecting;
    target.update();
  }
}, { threshold: 0.35 });

for (const container of document.querySelectorAll(".video")) {
  const name = container.dataset.video;
  const video = document.createElement("video");
  Object.assign(video, { muted: true, loop: true, playsInline: true, preload: "none", width: 1440, height: 900 });
  video.setAttribute("aria-label", labels[name]);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "glass";
  container.append(video, button);

  let isPaused = calm.matches;
  container.update = () => {
    if (container.isOnScreen && !isPaused) {
      video.play().catch(() => {}); // Low Power Mode can refuse. The button still works.
    } else {
      video.pause();
    }
    container.classList.toggle("paused", isPaused);
    button.setAttribute("aria-label", isPaused ? "Play the video" : "Pause the video");
    button.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">${icons[isPaused ? "play" : "pause"]}</svg>`;
  };
  button.addEventListener("click", () => {
    isPaused = !isPaused;
    container.update();
  });
  calm.addEventListener("change", () => {
    isPaused = calm.matches;
    container.update();
  });
  const load = () => {
    const mode = night.matches ? "dark" : "light";
    video.poster = `videos/${name}-${mode}.jpg`;
    video.src = `videos/${name}-${mode}.mp4`;
    container.update();
  };
  night.addEventListener("change", load);
  load();
  playing.observe(container);
}

const revealing = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) {
      target.classList.remove("waiting");
      revealing.unobserve(target);
    }
  }
}, { rootMargin: "0px 0px -8%" });
for (const card of document.querySelectorAll(".reveal")) {
  card.classList.add("waiting");
  revealing.observe(card);
}

const stars = document.querySelector("#stars");
for (let i = 0; i < 70; i++) {
  const star = document.createElement("i");
  star.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() ** 1.4 * 100}%;scale:${0.4 + Math.random() * 0.7};` +
    `animation-delay:${-Math.random() * 8}s`;
  stars.append(star);
}

// Each impala has its own pace, so they don't leap in step.
const herd = document.querySelector("#herd");
for (let i = 0; i < 3; i++) herd.append(herd.firstElementChild.cloneNode(true));

// The impala grazes now and then. A click scares its bird away for a while. The bird
// also goes for a calm flight at the start.
const impala = document.querySelector("#impala");
let grazing;

function graze() {
  clearTimeout(grazing);
  impala.classList.add("grazing");
  grazing = setTimeout(() => {
    impala.classList.add("chewing");
    grazing = setTimeout(lookUp, 4000);
  }, 1100);
}

function lookUp() {
  impala.classList.remove("grazing", "chewing");
  clearTimeout(grazing);
  if (!calm.matches) grazing = setTimeout(graze, 5000);
}

function fly() {
  impala.classList.remove("startled");
  if (calm.matches || impala.classList.contains("flying")) return;
  lookUp();
  impala.classList.add("flying");
}

function startle() {
  if (impala.matches(".startled, .flying")) return;
  lookUp();
  impala.classList.add("startled", "scared");
  setTimeout(fly, 500);
}

impala.addEventListener("click", startle);
impala.addEventListener("animationend", (event) => {
  if (event.animationName == "fly-across") impala.classList.remove("flying", "scared");
});
calm.addEventListener("change", () => {
  impala.classList.remove("flying", "scared");
  lookUp();
});
setTimeout(() => impala.matches(".startled") || fly(), 1800);

// A taste of it. If the visitor has Vimpala already, it handles these keys before the page does.
document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const distance = { j: 120, k: -120 }[event.key];
  if (distance) scrollBy({ top: distance, behavior: calm.matches ? "instant" : "smooth" });
});
