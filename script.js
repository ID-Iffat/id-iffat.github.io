const WORKER_URL = "https://portfolio.iffatadibamusaffa.workers.dev";
const TURNSTILE_SITE_KEY = "0x4AAAAAADpviMdjhHc6RYO8";

const root = document.documentElement;
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
};

/* Theme */
const toggle = $("#theme-toggle");
function applyTheme(theme) {
  root.dataset.theme = theme;
  $("#theme-label").textContent = theme === "dark" ? "Dark" : "Light";
  toggle.setAttribute("aria-label", "Switch to " + (theme === "dark" ? "light" : "dark") + " theme");
}
applyTheme(root.dataset.theme);
toggle.addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", next); } catch (e) {}
  if (calm) return applyTheme(next);
  if (!document.startViewTransition) {
    root.classList.add("theming");
    applyTheme(next);
    return setTimeout(() => root.classList.remove("theming"), 550);
  }
  const r = toggle.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => applyTheme(next)).ready.then(() => {
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 700, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" }
    );
  });
});

/* Project images: show loading label only until the image loads, or path if missing */
function fillFrame(frame, src, alt) {
  const ph = make("span", "placeholder", src ? "Loading..." : "No image yet");
  const img = make("img");
  img.alt = alt;
  img.onload = () => ph.remove();
  img.onerror = () => {
    ph.textContent = src || "No image yet";
    img.remove();
  };
  img.src = src || "";
  frame.replaceChildren(ph, img);
}

const aboutImg = $("#about-img");
if (aboutImg) {
  aboutImg.onerror = () => {
    if (!aboutImg.dataset.fallback) {
      aboutImg.dataset.fallback = "1";
      aboutImg.src = "images/profile.png";
    }
  };
  aboutImg.src = `${WORKER_URL}/api/assets/images/profile.png`;
}

/* Cards: image only, type and name appear on hover */
function resolveImg(src, fromWorker) {
  if (!src) return "";
  if (fromWorker && !/^https?:\/\//i.test(src) && !src.startsWith("/")) {
    return `${WORKER_URL}/api/assets/${src}`;
  }
  return src;
}

const perPage = () => (innerWidth <= 720 ? 9 : 15);
let page = 0;
let lastPerPage = perPage();

function updateGridPage(animate = false) {
  const limit = perPage();
  const active = $("[data-filter][aria-pressed='true']")?.dataset.filter || "all";
  const allCards = [...$$("#grid .card")];
  const matched = allCards.filter((c) => active === "all" || c.dataset.type === active);
  const pages = Math.max(1, Math.ceil(matched.length / limit));
  page = Math.max(0, Math.min(page, pages - 1));
  const start = page * limit, end = start + limit;

  allCards.forEach((c) => (c.hidden = true));
  matched.slice(start, end).forEach((c) => {
    c.hidden = false;
    if (animate) {
      c.classList.remove("pop");
      void c.offsetWidth;
      c.classList.add("pop");
    }
  });

  const pager = $("#pager");
  if (pager) {
    pager.hidden = pages <= 1;
    $("#p-prev").disabled = page === 0;
    $("#p-next").disabled = page >= pages - 1;
    $("#p-info").textContent = `${page + 1} / ${pages}`;
  }
}

function renderGrid(items, fromWorker = false) {
  const grid = $("#grid");
  if (!grid || !Array.isArray(items)) return;
  page = 0;
  grid.replaceChildren(...items.map((p) => {
    const imgs = (p.images || []).map((s) => resolveImg(s, fromWorker));
    const item = { ...p, images: imgs };
    const card = make("button", "card");
    card.type = "button";
    card.dataset.type = item.type;
    card.setAttribute("aria-label", "View " + item.title);
    const frame = make("span", "frame");
    fillFrame(frame, item.images[0], "Preview of " + item.title);
    const info = make("span", "info");
    info.append(make("span", "label", item.type), make("strong", "", item.title));
    card.append(frame, info);
    card.onclick = () => openProject(item);
    return card;
  }));
  updateGridPage(false);
}

let normalPortfolio = { items: [], fromWorker: false };

if ($("#grid")) {
  fetch(`${WORKER_URL}/api/portfolio`)
    .then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then((data) => {
      normalPortfolio = { items: data, fromWorker: true };
      renderGrid(data, true);
    })
    .catch(() => {
      if (typeof PROJECTS !== "undefined") {
        normalPortfolio = { items: PROJECTS, fromWorker: false };
        renderGrid(PROJECTS, false);
      }
    });
}

/* Filter (delegated so Easter Egg mode can swap filter buttons) */
$(".filters")?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-filter]");
  if (!btn) return;
  $$("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", b === btn));
  page = 0;
  updateGridPage(true);
});

$("#p-prev")?.addEventListener("click", () => { page--; updateGridPage(true); });
$("#p-next")?.addEventListener("click", () => { page++; updateGridPage(true); });
addEventListener("resize", () => {
  const now = perPage();
  if (now !== lastPerPage) {
    lastPerPage = now;
    page = 0;
    updateGridPage(false);
  }
});

/* Pop-ups close with a fade out */
function shut(d) {
  if (!d.open || d.classList.contains("closing")) return;
  if (calm) return d.close();
  d.classList.add("closing");
  setTimeout(() => { d.close(); d.classList.remove("closing"); }, 300);
}
$$("dialog").forEach((d) => {
  d.addEventListener("cancel", (e) => { e.preventDefault(); shut(d); });
  d.addEventListener("click", (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut(d);
  });
});

/* Project pop-up */
const modal = $("#modal");
let current, index = 0;
function showImage(i) {
  const n = current.images.length;
  index = n ? (i + n) % n : 0;
  fillFrame($("#m-stage"), current.images[index], current.title + " image " + (index + 1));
  $$("#m-thumbs button").forEach((b, j) => b.setAttribute("aria-current", j === index));
}
function openProject(p) {
  current = p;
  $("#m-tag").textContent = p.type + " / " + p.tag;
  $("#m-title").textContent = p.title;
  $("#m-text").replaceChildren(...[p.summary, ...p.details].map((t) => make("p", "", t)));
  $("#m-thumbs").replaceChildren(...p.images.map((src, i) => {
    const b = make("button", "", String(i + 1));
    b.type = "button";
    b.setAttribute("aria-label", "Show image " + (i + 1));
    const probe = new Image();
    probe.onload = () => { b.style.backgroundImage = `url("${src}")`; b.textContent = ""; };
    probe.src = src;
    b.onclick = () => showImage(i);
    return b;
  }));
  $("#m-link").hidden = !p.link;
  if (p.link) $("#m-link").href = p.link;
  showImage(0);
  modal.showModal();
  modal.scrollTop = 0;
}
if (modal) {
  $("#m-close").onclick = () => shut(modal);
  $("#m-prev").onclick = () => showImage(index - 1);
  $("#m-next").onclick = () => showImage(index + 1);
  modal.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") showImage(index - 1);
    if (e.key === "ArrowRight") showImage(index + 1);
  });
}

/* Hero button: follows the pointer and ripples on click */
const cta = $(".cta");
if (cta) {
  cta.addEventListener("pointermove", (e) => {
    if (calm || e.pointerType !== "mouse") return;
    const r = cta.getBoundingClientRect();
    cta.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .12}px, ${(e.clientY - r.top - r.height / 2) * .25}px)`;
  });
  cta.addEventListener("pointerleave", () => (cta.style.transform = ""));
  cta.addEventListener("pointerdown", (e) => {
    if (calm) return;
    const r = cta.getBoundingClientRect(), dot = make("span", "ripple");
    dot.style.left = e.clientX - r.left + "px";
    dot.style.top = e.clientY - r.top + "px";
    cta.append(dot);
    dot.animate([{ transform: "scale(0)", opacity: .5 }, { transform: "scale(14)", opacity: 0 }], 600).onfinish = () => dot.remove();
  });
}

/* Planet: drag to spin with momentum, hover to tilt, click to boost */
const orbit = $(".orbit"), system = $(".system");
const parts = [[$(".r1"), .5], [$(".r2"), 1], [$(".r3"), -1.6], [$(".core"), .35]];
const idle = calm ? 0 : .15;
let angle = 0, speed = idle, drag = null;
const angleAt = (e) => {
  const r = orbit.getBoundingClientRect();
  return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI;
};
function boost() {
  speed = Math.min(speed + 9, 25);
  if (calm) return;
  const ring = make("i", "pulse");
  system.append(ring);
  ring.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(3.4)", opacity: 0 }], { duration: 900, easing: "ease-out" }).onfinish = () => ring.remove();
}
orbit.addEventListener("pointerdown", (e) => {
  drag = { a: angleAt(e), x: e.clientX, moved: 0 };
  speed = 0;
  orbit.setPointerCapture(e.pointerId);
  orbit.classList.add("drag");
});
orbit.addEventListener("pointermove", (e) => {
  const r = orbit.getBoundingClientRect();
  if (!calm && e.pointerType === "mouse") {
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    system.style.transform = `rotateX(${-y * 24}deg) rotateY(${x * 24}deg)`;
  }
  if (!drag) return;
  const a = angleAt(e);
  const d = e.pointerType === "touch" ? (e.clientX - drag.x) * .7 : ((a - drag.a + 540) % 360) - 180;
  drag.a = a;
  drag.x = e.clientX;
  drag.moved += Math.abs(d);
  angle += d;
  speed = Math.max(-25, Math.min(25, d));
});
const release = (e) => {
  if (!drag) return;
  if (e.type === "pointerup" && drag.moved < 3) boost();
  drag = null;
  orbit.classList.remove("drag");
};
orbit.addEventListener("pointerup", release);
orbit.addEventListener("pointercancel", release);
orbit.addEventListener("pointerleave", () => (system.style.transform = ""));
orbit.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); boost(); }
  if (e.key === "ArrowLeft") speed = -6;
  if (e.key === "ArrowRight") speed = 6;
});
(function spin() {
  if (!drag) {
    angle += speed;
    speed += (idle - speed) * .025;
  } else speed *= .85;
  parts.forEach(([el, k]) => (el.style.rotate = angle * k + "deg"));
  requestAnimationFrame(spin);
})();

/* Text fades: in from below, gently dimmed as it leaves under the header */
if (!calm) {
  const texts = $$(".hero > .label, .hero h1, .lead, .head, .about-photo, .big, .about-desc, dl div, .skills, .links");
  const seen = new IntersectionObserver((list) => list.forEach((en) => {
    if (en.isIntersecting) en.target.classList.add("in");
    else if (en.boundingClientRect.top > 0) en.target.classList.remove("in");
  }), { rootMargin: "0px 0px -60px 0px" });
  texts.forEach((el) => { el.classList.add("fade"); seen.observe(el); });
  const dim = () => {
    const edge = $(".bar").offsetHeight;
    texts.forEach((el) => {
      if (el.classList.contains("about-photo")) return;
      const t = (el.getBoundingClientRect().top - edge) / 110;
      el.style.setProperty("--top", Math.max(.35, Math.min(1, .35 + .65 * t)).toFixed(2));
    });
  };
  addEventListener("scroll", () => requestAnimationFrame(dim), { passive: true });
  dim();
}

/* Email: Cloudflare Turnstile check -> Worker /api/verify returns your email */
const verify = $("#verify");
let widgetId = null;

if (verify && $("#mail")) {
  const note = $("#v-note");
  const result = $("#v-result");

  async function onVerified(token) {
    note.textContent = "Verifying...";
    try {
      const res = await fetch(`${WORKER_URL}/api/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turnstileToken: token }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.email) throw new Error(data.error || "Verification failed");
      note.textContent = "Verified";
      $("#mail-out").textContent = data.email;
      $("#mail-link").href = "mailto:" + data.email;
      result.hidden = false;
    } catch (err) {
      note.textContent = "Verification failed. Please try again.";
      if (typeof turnstile !== "undefined" && widgetId !== null) turnstile.reset(widgetId);
    }
  }

  $("#contact")?.addEventListener("click", (e) => {
    if (!e.target.closest("#mail")) return;
    result.hidden = true;
    $("#mail-out").textContent = "";
    $("#mail-link").removeAttribute("href");
    verify.showModal();

    if (typeof turnstile === "undefined" || TURNSTILE_SITE_KEY === "YOUR_TURNSTILE_SITE_KEY") {
      note.textContent = TURNSTILE_SITE_KEY === "YOUR_TURNSTILE_SITE_KEY"
        ? "Set TURNSTILE_SITE_KEY in script.js to enable verification."
        : "Turnstile script failed to load. Please refresh and try again.";
      return;
    }

    note.textContent = "Complete the check to reveal the email address.";
    if (widgetId !== null) {
      turnstile.remove(widgetId);
      widgetId = null;
    }
    widgetId = turnstile.render("#v-widget", {
      sitekey: TURNSTILE_SITE_KEY,
      theme: root.dataset.theme === "light" ? "light" : "dark",
      callback: onVerified,
      "error-callback": () => { note.textContent = "Check failed. Please try again."; },
      "expired-callback": () => { note.textContent = "Check expired. Please verify again."; },
    });
  });

  $("#v-close").onclick = () => shut(verify);
  verify.addEventListener("close", () => {
    if (typeof turnstile !== "undefined" && widgetId !== null) {
      turnstile.remove(widgetId);
      widgetId = null;
    }
  });
}

if ($("#year")) $("#year").textContent = new Date().getFullYear();

/* Easter Egg / Hobby Mode (triple-click © in footer) */
let normalSnapshot = null;

function saveNormalSnapshot() {
  if (normalSnapshot) return;
  const brand = $(".brand");
  const about = $(".about-info");
  normalSnapshot = {
    brandText: brand ? brand.lastChild.textContent : "",
    navWorks: $('nav a[href="#works"]')?.textContent || "",
    heroLabel: $(".hero > .label")?.textContent || "",
    heroTitle: $(".hero h1")?.innerHTML || "",
    heroLead: $(".hero .lead")?.textContent || "",
    heroCta: $(".hero .cta span")?.textContent || "",
    worksTitle: $("#works h2")?.textContent || "",
    filtersHtml: $(".filters")?.innerHTML || "",
    aboutLabel: about?.querySelector(".label")?.textContent || "",
    aboutBio: about?.querySelector(".big")?.textContent || "",
    aboutDesc: about?.querySelector(".about-desc")?.textContent || "",
    aboutDl: about?.querySelector("dl")?.innerHTML || "",
    aboutSkills: about?.querySelector(".skills")?.innerHTML || "",
    aboutImg: $("#about-img")?.src || "",
    contactHeading: $("#contact .panel .big")?.textContent || "",
    contactLinks: $("#contact .links")?.cloneNode(true) || null,
  };
}

function restoreNormalMode() {
  if (!normalSnapshot) return;
  const brand = $(".brand");
  if (brand) brand.lastChild.textContent = normalSnapshot.brandText;
  if ($('nav a[href="#works"]')) $('nav a[href="#works"]').textContent = normalSnapshot.navWorks;
  if ($(".hero > .label")) $(".hero > .label").textContent = normalSnapshot.heroLabel;
  if ($(".hero h1")) $(".hero h1").innerHTML = normalSnapshot.heroTitle;
  if ($(".hero .lead")) $(".hero .lead").textContent = normalSnapshot.heroLead;
  if ($(".hero .cta span")) $(".hero .cta span").textContent = normalSnapshot.heroCta;
  if ($("#works h2")) $("#works h2").textContent = normalSnapshot.worksTitle;
  if ($(".filters")) $(".filters").innerHTML = normalSnapshot.filtersHtml;
  const about = $(".about-info");
  if (about) {
    if (about.querySelector(".label")) about.querySelector(".label").textContent = normalSnapshot.aboutLabel;
    if (about.querySelector(".big")) about.querySelector(".big").textContent = normalSnapshot.aboutBio;
    if (about.querySelector(".about-desc")) about.querySelector(".about-desc").textContent = normalSnapshot.aboutDesc;
    if (about.querySelector("dl")) about.querySelector("dl").innerHTML = normalSnapshot.aboutDl;
    if (about.querySelector(".skills")) about.querySelector(".skills").innerHTML = normalSnapshot.aboutSkills;
  }
  if ($("#about-img")) {
    delete $("#about-img").dataset.fallback;
    $("#about-img").src = normalSnapshot.aboutImg;
  }
  if ($("#contact .panel .big")) $("#contact .panel .big").textContent = normalSnapshot.contactHeading;
  if ($("#contact .links") && normalSnapshot.contactLinks) {
    $("#contact .links").replaceWith(normalSnapshot.contactLinks.cloneNode(true));
  }
  if ($("#m-link")) $("#m-link").textContent = "Visit project ↗";
  renderGrid(normalPortfolio.items, normalPortfolio.fromWorker);
  scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
}

async function activateEasterEgg(origin) {
  saveNormalSnapshot();
  try {
    const res = await fetch(`${WORKER_URL}/secret`, {
      headers: { "X-Easter-Egg-Token": "activate-hobby-mode" },
    });
    if (!res.ok) throw new Error("Unauthorized");
    const s = await res.json();

    transitionMode(origin, () => {
      const brand = $(".brand");
      if (brand && s.brand) brand.lastChild.textContent = s.brand;
      if ($('nav a[href="#works"]') && s.worksTitle) $('nav a[href="#works"]').textContent = s.worksTitle;
      if (s.hero) {
        if ($(".hero > .label") && s.hero.label) $(".hero > .label").textContent = s.hero.label;
        if ($(".hero h1") && s.hero.title) $(".hero h1").textContent = s.hero.title;
        if ($(".hero .lead") && s.hero.lead) $(".hero .lead").textContent = s.hero.lead;
        if ($(".hero .cta span") && s.hero.cta) $(".hero .cta span").textContent = s.hero.cta;
      }
      if ($("#works h2") && s.worksTitle) $("#works h2").textContent = s.worksTitle;
      if ($(".filters") && Array.isArray(s.filters)) {
        $(".filters").replaceChildren(...s.filters.map((f, i) => {
          const b = make("button", "", f.label);
          b.type = "button";
          b.dataset.filter = f.key;
          b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
          return b;
        }));
      }

      const about = $(".about-info");
      if (about && s.about) {
        if (about.querySelector(".label") && s.about.label) about.querySelector(".label").textContent = s.about.label;
        if (about.querySelector(".big") && s.about.bio) about.querySelector(".big").textContent = s.about.bio;
        if (about.querySelector(".about-desc") && s.about.desc) about.querySelector(".about-desc").textContent = s.about.desc;
        if (about.querySelector("dl") && Array.isArray(s.about.specs)) {
          about.querySelector("dl").replaceChildren(...s.about.specs.map((row) => {
            const wrap = make("div");
            const dt = make("dt", "", row.dt);
            const dd = make("dd");
            if (row.url) {
              const a = make("a", "", row.dd);
              a.href = row.url;
              a.target = "_blank";
              a.rel = "noopener";
              dd.append(a);
            } else {
              dd.textContent = row.dd;
            }
            wrap.append(dt, dd);
            return wrap;
          }));
        }
        if (about.querySelector(".skills") && Array.isArray(s.about.skills)) {
          const skillsBox = about.querySelector(".skills");
          skillsBox.replaceChildren(
            make("p", "label", "Skills"),
            ...s.about.skills.map((sk) => {
              const row = make("div", "skill");
              const bar = make("i");
              bar.style.setProperty("--w", sk.width);
              row.append(make("span", "", sk.name), make("span", "", sk.value), bar);
              return row;
            })
          );
        }
      }

      if ($("#about-img") && s.images?.aboutProfile) {
        delete $("#about-img").dataset.fallback;
        $("#about-img").src = resolveImg(s.images.aboutProfile, true);
      }

      if (s.contact) {
        if ($("#contact .panel .big") && s.contact.heading) $("#contact .panel .big").textContent = s.contact.heading;
        if ($("#contact .links") && Array.isArray(s.contact.links)) {
          $("#contact .links").replaceChildren(...s.contact.links.map((l) => {
            const a = make("a", "button ghost", l.label);
            a.href = l.url;
            a.target = "_blank";
            a.rel = "noopener";
            return a;
          }));
        }
      }

      if ($("#m-link")) $("#m-link").textContent = "Open page ↗";
      if (Array.isArray(s.items)) renderGrid(s.items, true);
      scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
    });
  } catch (err) {
    console.log("Nothing to see here.");
  }
}

function transitionMode(origin, apply) {
  if (calm || !document.startViewTransition) return apply();
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready.then(() => {
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 750, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" }
    );
  });
}

;((d,k,n,s)=>d.addEventListener("click",e=>{const t=e.target;if(!e.isTrusted||t.textContent!==String.fromCharCode(169))return;const w=Date.now();k=k.filter(x=>w-x<700).concat(w);if(k.length<3)return;k=[];n=!n;t.animate([{transform:"scale(1)"},{transform:"scale(1.8)",color:n?"#e8692c":"#7fa7bd"},{transform:"scale(1)"}],600);s(n,t)}))(document,[],!1,(v,t)=>{
  if (v) activateEasterEgg(t);
  else transitionMode(t, restoreNormalMode);
});