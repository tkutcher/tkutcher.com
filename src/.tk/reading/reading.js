/*
 * .tk / reading — status of the public reading list.
 * Reads the same JSON the public page renders; writes nothing.
 */
(() => {
  const SRC = "../../reading/reading-list.json";
  const LABEL = {
    "currently-reading": ["reading", "info"],
    read: ["read", "ok"],
  };
  const COMMANDS = [
    "# refresh from the vault (no network calls)",
    "python3 scripts/build_reading_list.py --vault \"$TK_READING_VAULT\"",
    "",
    "# also look up missing covers on Open Library and cache them locally",
    "python3 scripts/build_reading_list.py --vault \"$TK_READING_VAULT\" \\",
    "  --lookup-covers --cache-covers",
  ].join("\n");

  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    for (const kid of kids) n.append(kid);
    return n;
  };
  const pill = (text, tone) => el("span", { class: `tk-pill tk-pill--${tone}` }, text);

  const stat = (value, label) =>
    el("div", { class: "tk-stat" }, el("b", {}, String(value)), el("span", { class: "tk-label" }, label));

  document.getElementById("rl-cmd").textContent = COMMANDS;
  document.getElementById("rl-copy").addEventListener("click", async () => {
    const note = document.getElementById("rl-copied");
    try {
      await navigator.clipboard.writeText(COMMANDS);
      note.textContent = "copied";
    } catch {
      note.textContent = "copy blocked — select the text instead";
    }
  });

  fetch(SRC, { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
      return r.json();
    })
    .then(({ books = [] }) => {
      const reading = books.filter((b) => b.status === "currently-reading");
      const noCover = books.filter((b) => !b.coverUrl);
      const remote = books.filter((b) => /^https?:/i.test(b.coverUrl || ""));

      document.getElementById("rl-stats").append(
        stat(books.length, "books"),
        stat(reading.length, "reading now"),
        stat(books.length - reading.length, "read"),
        stat(noCover.length, "no cover"),
        stat(remote.length, "remote cover"),
      );

      const rows = document.getElementById("rl-rows");
      for (const b of books) {
        const [label, tone] = LABEL[b.status] || [b.status || "unknown", "warn"];
        const checks = el("div", { class: "tk-checks" });
        if (!b.coverUrl) checks.append(pill("no cover", "warn"));
        else if (/^https?:/i.test(b.coverUrl)) checks.append(pill("remote cover", "warn"));
        if (!b.author) checks.append(pill("no author", "bad"));
        if (!checks.childElementCount) checks.append(pill("ok", "ok"));

        const cover = b.coverUrl
          ? el("img", { class: "tk-cover", src: new URL(b.coverUrl, new URL(SRC, location.href)).href, alt: "", loading: "lazy" })
          : el("div", { class: "tk-cover" });

        rows.append(
          el("tr", {},
            el("td", {}, cover),
            el("td", {}, el("b", {}, b.title || "(untitled)"), el("br"), el("span", { class: "tk-muted" }, b.author || "")),
            el("td", {}, pill(label, tone)),
            el("td", {}, checks)),
        );
      }
    })
    .catch((err) => {
      document.getElementById("rl-stats").append(
        el("p", { class: "tk-muted" }, `Could not load ${SRC}: ${err.message}`));
    });
})();
