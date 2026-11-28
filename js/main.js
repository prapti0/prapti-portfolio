document.documentElement.classList.add("js");

const header = document.querySelector(".site-header");
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".site-nav");

if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.textContent = open ? "Close" : "Menu";
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.textContent = "Menu";
    });
  });
}

const onScroll = () => {
  if (!header) return;
  header.classList.toggle("is-scrolled", window.scrollY > 8);
};

onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

const certsButton = document.querySelector("#certs-toggle");
const moreCerts = document.querySelector("#more-certs");

if (certsButton && moreCerts) {
  certsButton.addEventListener("click", () => {
    const open = moreCerts.hasAttribute("hidden");
    moreCerts.toggleAttribute("hidden", !open);
    moreCerts.querySelectorAll("li").forEach((item) => item.classList.add("is-in"));
    certsButton.setAttribute("aria-expanded", open ? "true" : "false");
    certsButton.textContent = open ? "Show fewer" : "View all";
  });
}

const year = document.querySelector("[data-year]");
if (year) year.textContent = String(new Date().getFullYear());

const rail = document.querySelector("#rail");
const stops = document.querySelectorAll("[data-label]");

const paintRail = () => {
  if (!rail || !stops.length) return;
  let current = stops[0];
  stops.forEach((node) => {
    if (node.getBoundingClientRect().top < 140) current = node;
  });
  rail.textContent = current.dataset.label || rail.textContent;
};

paintRail();
window.addEventListener("scroll", paintRail, { passive: true });

const jumpToHash = () => {
  const id = (location.hash || "").replace("#", "") || new URLSearchParams(location.search).get("at");
  if (!id) return;
  const target = document.getElementById(id);
  if (!target) return;
  const previous = document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior = "auto";
  target.scrollIntoView();
  document.documentElement.style.scrollBehavior = previous;
};

jumpToHash();
window.addEventListener("load", jumpToHash);

const revealNodes = document.querySelectorAll(
  ".chapter, .section-head, .about-layout, .manifesto-grid, .skill-groups > li, .certs > li, .timeline li, .service-list li, .contact-grid > *"
);

if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const seen = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        seen.unobserve(entry.target);
      });
    },
    { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
  );
  revealNodes.forEach((node) => seen.observe(node));
} else {
  revealNodes.forEach((node) => node.classList.add("is-in"));
}
