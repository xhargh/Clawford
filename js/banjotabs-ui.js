import { exerciseSource, practiceLink } from "./banjotabs.js";

const storageKey = "clawford.banjotabs.url";

export function mountBanjoTabs(document, onLaunch) {
  const button = document.querySelector("#practice-banjotabs");
  const dialog = document.querySelector("#banjotabs-dialog");
  const target = dialog.querySelector("#banjotabs-url");
  const status = dialog.querySelector("#banjotabs-status");
  const summary = dialog.querySelector("#banjotabs-summary");
  const open = dialog.querySelector("#banjotabs-open");
  const file = dialog.querySelector("#banjotabs-file");
  let selection;
  let source;
  target.value = new URL("../banjotabs/banjotabs.html", document.baseURI).href;
  try { target.value = localStorage.getItem(storageKey) || target.value; } catch { /* Storage is optional. */ }

  function updateLink() {
    open.hidden = true;
    open.removeAttribute("href");
    if (!source) return;
    try {
      const link = practiceLink(target.value, source);
      if (!link) {
        status.textContent = "This link is too long. Download the file and open it in BanjoTabs.";
        return;
      }
      open.href = link;
      open.hidden = false;
      status.textContent = "The new tab can read this exercise. For offline practice, download the file.";
    } catch (error) {
      status.textContent = error.message;
    }
  }

  button.addEventListener("click", () => {
    try {
      const exercise = selection();
      source = exerciseSource(exercise);
      summary.textContent = exercise.title + " · " + exercise.bpm + " BPM";
      file.href = URL.createObjectURL(new Blob([source], { type: "text/plain;charset=utf-8" }));
      file.hidden = false;
      target.parentElement.hidden = false;
      updateLink();
    } catch (error) {
      summary.textContent = "";
      target.parentElement.hidden = true;
      status.textContent = error.message;
    }
    dialog.showModal();
  });
  target.addEventListener("input", updateLink);
  open.addEventListener("click", () => {
    try { localStorage.setItem(storageKey, target.value); } catch { /* Storage is optional. */ }
    onLaunch();
  });
  dialog.addEventListener("close", () => {
    if (file.hasAttribute("href")) URL.revokeObjectURL(file.href);
    file.removeAttribute("href");
    file.hidden = true;
    source = null;
    updateLink();
  });
  return (view, readSelection) => {
    button.hidden = !["notation", "fretboard", "play-along"].includes(view);
    selection = readSelection;
  };
}
