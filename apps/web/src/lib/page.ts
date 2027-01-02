// What every page needs in the browser: the chart tooltip, the More menu and the Ctrl K search.
const tip = document.getElementById("tip")!;

function place(event: PointerEvent) {
  const target = (event.target as Element | null)?.closest?.("[data-tip]");
  if (!target) return void (tip.hidden = true);
  tip.textContent = target.getAttribute("data-tip");
  tip.hidden = false;
  const { width, height } = tip.getBoundingClientRect();
  const left = event.clientX + 14 + width > innerWidth ? event.clientX - width - 14 : event.clientX + 14;
  const top = event.clientY + 14 + height > innerHeight ? event.clientY - height - 14 : event.clientY + 14;
  tip.style.left = `${Math.max(4, left)}px`;
  tip.style.top = `${Math.max(4, top)}px`;
}
document.addEventListener("pointermove", place, { passive: true });
document.addEventListener("pointerdown", place, { passive: true });
document.addEventListener("scroll", () => (tip.hidden = true), { passive: true, capture: true });

// The header menu closes like any menu: Escape, or a press or focus somewhere else.
const menu = document.getElementById("menu") as HTMLDetailsElement;
document.addEventListener("pointerdown", (event) => {
  if (!menu.contains(event.target as Node)) menu.open = false;
});
menu.addEventListener("focusout", (event) => {
  if (event.relatedTarget && !menu.contains(event.relatedTarget as Node)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !menu.open) return;
  menu.open = false;
  menu.querySelector("summary")!.focus();
});

type Entry = [label: string, href: string, kind: string, words?: string];
const entries: Entry[] = JSON.parse(document.getElementById("search-index")!.textContent!);
const palette = document.getElementById("palette") as HTMLDialogElement;
const input = palette.querySelector("input")!;
const list = palette.querySelector("ul")!;
let matches: Entry[] = [];
let active = 0;
// People are looked up on demand, so their names are not in every page.
let people: Entry[] = [];
let asked = "";
let timer = 0;

async function lookup() {
  const text = input.value.trim();
  if (text.length < 2) return void (people = []);
  if (text === asked) return;
  asked = text;
  const response = await fetch(`/api/people?q=${encodeURIComponent(text)}`).catch(() => null);
  if (!response?.ok || input.value.trim() !== text) return;
  const found: { slug: string; name: string; handle: string }[] = await response.json();
  people = found.map((p) => [p.name, `/people/${p.slug}`, `Person · @${p.handle}`]);
  show();
}

function show() {
  const text = input.value.trim().toLowerCase();
  const starts = entries.filter(([label]) => label.toLowerCase().startsWith(text));
  const holds = entries.filter(([label, , , words]) => {
    if (label.toLowerCase().startsWith(text)) return false;
    return label.toLowerCase().includes(text) || (text.length >= 3 && !!words?.toLowerCase().includes(text));
  });
  const typed = input.value.trim();
  const found = asked === typed ? people : [];
  matches = [...starts, ...found, ...holds].slice(0, 13);
  // Whatever was typed can also be looked for among the ships.
  if (typed) matches.push([`Search ships for “${typed}”`, `/ships?q=${encodeURIComponent(typed)}`, "Ships"]);
  list.replaceChildren(
    ...matches.map(([label, href, kind], i) => {
      const item = document.createElement("li");
      item.role = "option";
      item.id = `palette-option-${i}`;
      item.ariaSelected = String(i === active);
      const link = document.createElement("a");
      link.href = href;
      link.className = `flex justify-between gap-3 rounded-md px-3 py-2 hover:bg-accent ${i === active ? "bg-accent" : ""}`;
      const name = document.createElement("span");
      name.className = "min-w-0 truncate";
      name.textContent = label;
      const about = document.createElement("span");
      about.className = "shrink-0 text-muted-foreground";
      about.textContent = kind;
      link.append(name, about);
      item.append(link);
      return item;
    }),
  );
  if (matches.length) input.setAttribute("aria-activedescendant", `palette-option-${active}`);
  else input.removeAttribute("aria-activedescendant");
  list.children[active]?.scrollIntoView({ block: "nearest" });
}

function open() {
  if (palette.open) return;
  input.value = "";
  active = 0;
  people = [];
  asked = "";
  show();
  palette.showModal();
}

for (const button of document.querySelectorAll("[data-open-search]")) button.addEventListener("click", open);
input.addEventListener("input", () => {
  active = 0;
  show();
  clearTimeout(timer);
  timer = window.setTimeout(lookup, 120);
});
input.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    active = matches.length ? (active + step + matches.length) % matches.length : 0;
    show();
  } else if (event.key === "Enter" && matches[active]) {
    event.preventDefault();
    location.href = matches[active]![1];
  }
});
// A click on the backdrop closes it.
palette.addEventListener("click", (event) => {
  if (event.target === palette) palette.close();
});

const mac = /Mac|iPhone|iPad/.test(navigator.userAgent);
if (mac) for (const key of document.querySelectorAll("[data-search-key]")) key.textContent = "⌘K";
document.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() !== "k" || !(mac ? event.metaKey : event.ctrlKey)) return;
  event.preventDefault();
  open();
});
