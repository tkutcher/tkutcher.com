/*
 * .tk / pages — reads each public page's <head> and mocks its share card.
 * Same-origin fetches only; nothing is sent anywhere else.
 */
(() => {
  const ROOT = new URL("../../", location.href);
  // Public pages. Add new ones here when they ship.
  const PAGES = [
    "",
    "sports/",
    "design/",
    "reading/",
    "work/jc-volleyball/",
    "work/tkutcher-v1/",
    "work/wedding/",
  ];
  const DESC_MAX = 160;
  const SITEMAP = new Set();

  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    for (const kid of kids) n.append(kid);
    return n;
  };
  const pill = (text, tone) => el("span", { class: `tk-pill tk-pill--${tone}` }, text);
  const stat = (value, label) =>
    el("div", { class: "tk-stat" }, el("b", {}, String(value)), el("span", { class: "tk-label" }, label));

  const meta = (doc, sel) => doc.querySelector(sel)?.getAttribute("content")?.trim() || "";

  async function inspect(path) {
    const url = new URL(path, ROOT);
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return { path, url, error: `${res.status}` };
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    const info = {
      path,
      url,
      title: doc.querySelector("title")?.textContent.trim() || "",
      description: meta(doc, 'meta[name="description"]'),
      ogTitle: meta(doc, 'meta[property="og:title"]'),
      ogDescription: meta(doc, 'meta[property="og:description"]'),
      ogImage: meta(doc, 'meta[property="og:image"]'),
      twitterCard: meta(doc, 'meta[name="twitter:card"]'),
      canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute("href") || "",
      noindex: /noindex/i.test(meta(doc, 'meta[name="robots"]')),
      todos: doc.querySelectorAll("[data-todo]").length,
      keywords: meta(doc, 'meta[name="keywords"]'),
      inSitemap: SITEMAP.has(new URL(path, "https://tkutcher.com/").href),
    };
    if (info.ogImage) {
      const img = new URL(info.ogImage, url);
      const here = img.origin === "https://tkutcher.com" ? new URL(img.pathname, location.origin) : img;
      info.ogImageUrl = here.href;
      info.ogImageAbsolute = /^https?:/i.test(info.ogImage);
      try {
        // Absolute links point at production; check the same path on this host.
        if (here.origin !== location.origin) throw new Error("cross-origin");
        const r = await fetch(here, { method: "HEAD", cache: "no-store" });
        info.ogImageOk = r.ok;
      } catch {
        info.ogImageOk = img.origin !== location.origin ? null : false;
      }
    }
    return info;
  }

  function checks(p) {
    const out = [];
    if (p.error) return [["missing (" + p.error + ")", "bad"]];
    out.push(p.title ? ["title", "ok"] : ["no title", "bad"]);
    if (!p.description) out.push(["no description", "bad"]);
    else if (p.description.length > DESC_MAX) out.push([`description ${p.description.length} chars`, "warn"]);
    else out.push(["description", "ok"]);
    if (!p.ogImage) out.push(["no og:image", "warn"]);
    else if (p.ogImageOk === false) out.push(["og:image 404", "bad"]);
    else if (!p.ogImageAbsolute) out.push(["og:image not absolute", "warn"]);
    else out.push(["og:image", "ok"]);
    if (!p.ogTitle) out.push(["no og:title", "warn"]);
    if (!p.canonical) out.push(["no canonical", "info"]);
    if (!p.keywords) out.push(["no keywords", "info"]);
    out.push(p.inSitemap ? ["in sitemap", "ok"] : ["not in sitemap", p.noindex ? "info" : "warn"]);
    if (p.noindex) out.push(["noindex", "warn"]);
    if (p.todos) out.push([`${p.todos} pending copy`, "bad"]);
    return out;
  }

  function card(p) {
    const title = p.ogTitle || p.title || "(no title)";
    const desc = p.ogDescription || p.description || "";
    const img = p.ogImageUrl
      ? el("div", { class: "tk-share-img" }, el("img", { src: p.ogImageUrl, alt: "", loading: "lazy" }))
      : el("div", { class: "tk-share-img" }, "no og:image");
    const host = "tkutcher.com";
    const list = el("div", { class: "tk-checks" }, ...checks(p).map(([t, tone]) => pill(t, tone)));
    return el("article", { class: "tk-card" },
      el("a", { class: "tk-label", href: p.url.href }, "/" + p.path),
      el("div", { class: "tk-share" }, img,
        el("div", { class: "tk-share-body" },
          el("span", { class: "tk-label" }, host),
          el("b", {}, title),
          el("span", {}, desc))),
      list);
  }

  fetch(new URL("sitemap.xml", ROOT), { cache: "no-store" })
    .then((r) => (r.ok ? r.text() : ""))
    .then((xml) => {
      for (const loc of new DOMParser().parseFromString(xml, "application/xml").querySelectorAll("loc")) {
        SITEMAP.add(loc.textContent.trim());
      }
    })
    .catch(() => {})
    .then(() => Promise.all(PAGES.map((p) => inspect(p).catch((e) => ({ path: p, url: new URL(p, ROOT), error: e.message }))))
    .then((pages) => {
      const all = pages.map((p) => [p, checks(p)]);
      const bad = all.filter(([, c]) => c.some(([, t]) => t === "bad")).length;
      const warn = all.filter(([, c]) => c.some(([, t]) => t === "warn")).length;
      const ogImages = pages.filter((p) => p.ogImage).length;
      document.getElementById("pg-stats").append(
        stat(pages.length, "pages"),
        stat(ogImages, "with og:image"),
        stat(warn, "with warnings"),
        stat(bad, "with errors"),
      );
      document.getElementById("pg-cards").append(...pages.map(card));
    }));
})();
