(function () {
  var root = document.documentElement;
  root.classList.remove("no-js");

  var nav = document.querySelector(".site-nav");
  var toggle = document.querySelector(".nav-toggle");
  var menu = document.getElementById("nav-menu");
  var links = Array.prototype.slice.call(document.querySelectorAll(".nav-links a"));
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  var motionOn = !reduceMotion.matches;

  /* ---------------------------------------------------------------------
     Mobile menu
     --------------------------------------------------------------------- */
  function setMenu(open) {
    toggle.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("is-open", open);
    if (open) nav.classList.remove("is-hidden");
  }
  toggle.addEventListener("click", function () {
    setMenu(toggle.getAttribute("aria-expanded") !== "true");
  });
  menu.addEventListener("click", function (event) {
    if (event.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      toggle.focus();
    }
  });
  document.addEventListener("click", function (event) {
    if (!nav.contains(event.target)) setMenu(false);
  });
  nav.addEventListener("focusin", function () { nav.classList.remove("is-hidden"); });

  /* ---------------------------------------------------------------------
     Highlight the nav link for the section in view
     --------------------------------------------------------------------- */
  if ("IntersectionObserver" in window) {
    var byId = {};
    links.forEach(function (link) { byId[link.hash.slice(1)] = link; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (link) { link.removeAttribute("aria-current"); });
        var active = byId[entry.target.id];
        if (active) active.setAttribute("aria-current", "true");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("main > section, main > header").forEach(function (section) {
      spy.observe(section);
    });
  }

  /* ---------------------------------------------------------------------
     Split the hero name into letters for the staggered entrance
     --------------------------------------------------------------------- */
  var nameWord = document.querySelector(".hero-name-word");
  if (nameWord && motionOn) {
    var word = nameWord.textContent;
    nameWord.textContent = "";
    word.split("").forEach(function (letter, i) {
      var span = document.createElement("span");
      span.className = "ch";
      span.style.setProperty("--i", i);
      span.textContent = letter;
      nameWord.appendChild(span);
    });
  }

  /* ---------------------------------------------------------------------
     Scroll: nav state, progress bar, hero depth
     --------------------------------------------------------------------- */
  var hero = document.querySelector(".hero");
  var lastY = window.scrollY;
  var ticking = false;

  function onScroll() {
    var y = window.scrollY;
    nav.classList.toggle("is-scrolled", y > 8);

    var max = document.documentElement.scrollHeight - window.innerHeight;
    nav.style.setProperty("--progress", max > 0 ? Math.min(1, y / max).toFixed(4) : 0);

    if (motionOn) {
      var menuOpen = toggle.getAttribute("aria-expanded") === "true";
      if (y > lastY + 4 && y > 240 && !menuOpen) nav.classList.add("is-hidden");
      else if (y < lastY - 4) nav.classList.remove("is-hidden");

      var p = Math.min(1, Math.max(0, y / (hero.offsetHeight || 1)));
      hero.style.setProperty("--hp", p.toFixed(4));
    }
    lastY = y;
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  if (!motionOn) return;
  root.classList.add("motion");

  /* ---------------------------------------------------------------------
     Scroll reveals, played once as each element comes into view
     --------------------------------------------------------------------- */
  function mark(selector, className, stagger) {
    document.querySelectorAll(selector).forEach(function (el, i) {
      el.classList.add(className);
      if (stagger) el.style.setProperty("--d", stagger(el, i));
    });
  }
  var siblingIndex = function (el) { return Array.prototype.indexOf.call(el.parentNode.children, el); };

  mark(".section-heading h2, .contact-inner h2", "reveal-heading");
  mark(".section-intro, .about-columns p, .about-note, .project-info, .contact-inner > p, .contact-email, .contact-links", "reveal", function (el) {
    return el.matches(".about-columns p") ? siblingIndex(el) + 1 : 1;
  });
  document.querySelectorAll(".skill-row li").forEach(function (el) { el.style.setProperty("--i", siblingIndex(el)); });
  mark(".project-visual", "reveal-image");
  mark(".skill-row, .timeline li", "reveal", siblingIndex);
  mark(".skill-row, .timeline li, .about-note, .hero-facts > div", "draw-line", siblingIndex);

  var targets = document.querySelectorAll(".reveal, .reveal-heading, .reveal-image, .draw-line");
  if ("IntersectionObserver" in window) {
    /* A fully clipped element never counts as visible, so clipped reveals
       are watched through their parent instead. */
    var watchers = new Map();
    /* Reveals replay: they play when 15% of an element is in view and reset
       once it has left the screen completely, in either direction. */
    var revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var els = watchers.get(entry.target) || [];
        if (entry.isIntersecting && entry.intersectionRatio >= 0.15) {
          els.forEach(function (el) { el.classList.add("in"); });
        } else if (!entry.isIntersecting) {
          els.forEach(function (el) { el.classList.remove("in"); });
        }
      });
    }, { threshold: [0, 0.15], rootMargin: "0px 0px -6% 0px" });

    /* The hero entrance replays when you scroll back up to it */
    var heroWatch = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) hero.classList.add("is-reset");
        else if (hero.classList.contains("is-reset")) {
          void hero.offsetWidth;
          hero.classList.remove("is-reset");
        }
      });
    }, { threshold: 0 });
    heroWatch.observe(hero);
    targets.forEach(function (el) {
      var watched = el.matches(".reveal-heading, .reveal-image") ? el.parentNode : el;
      if (!watchers.has(watched)) { watchers.set(watched, []); revealer.observe(watched); }
      watchers.get(watched).push(el);
    });
  } else {
    targets.forEach(function (el) { el.classList.add("in"); });
  }

  if (!finePointer.matches) return;

  /* ---------------------------------------------------------------------
     Pointer: eased hero depth, artwork parallax, magnetic buttons
     --------------------------------------------------------------------- */
  function follow(el, xVar, yVar, strength) {
    var tx = 0, ty = 0, cx = 0, cy = 0, running = false;
    function frame() {
      cx += (tx - cx) * strength;
      cy += (ty - cy) * strength;
      el.style.setProperty(xVar, cx.toFixed(4));
      el.style.setProperty(yVar, cy.toFixed(4));
      if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) window.requestAnimationFrame(frame);
      else running = false;
    }
    return function (x, y) {
      tx = x; ty = y;
      if (!running) { running = true; window.requestAnimationFrame(frame); }
    };
  }

  var heroFollow = follow(hero, "--hx", "--hy", 0.08);
  hero.addEventListener("pointermove", function (event) {
    var r = hero.getBoundingClientRect();
    heroFollow((event.clientX - r.left) / r.width * 2 - 1, (event.clientY - r.top) / r.height * 2 - 1);
  });
  hero.addEventListener("pointerleave", function () { heroFollow(0, 0); });

  document.querySelectorAll(".project-visual").forEach(function (visual) {
    var move = follow(visual, "--mx", "--my", 0.1);
    visual.addEventListener("pointermove", function (event) {
      var r = visual.getBoundingClientRect();
      move((event.clientX - r.left) / r.width * 2 - 1, (event.clientY - r.top) / r.height * 2 - 1);
    });
    visual.addEventListener("pointerleave", function () { move(0, 0); });
  });

  document.querySelectorAll(".button, .contact-links a, .visual-cta, .wordmark-mark").forEach(function (el) {
    el.classList.add("magnetic");
    el.addEventListener("pointermove", function (event) {
      var r = el.getBoundingClientRect();
      el.style.setProperty("--tx", ((event.clientX - r.left - r.width / 2) * 0.18).toFixed(2) + "px");
      el.style.setProperty("--ty", ((event.clientY - r.top - r.height / 2) * 0.3).toFixed(2) + "px");
    });
    el.addEventListener("pointerleave", function () {
      el.style.setProperty("--tx", "0px");
      el.style.setProperty("--ty", "0px");
    });
  });
})();
