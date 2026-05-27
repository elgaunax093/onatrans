(function () {
  "use strict";

  const data = window.__BRAND__ || {};
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Helpers
  const $ = (sel, scope) => (scope || document).querySelector(sel);
  const $$ = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
  const escHTML = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);

  // Safe wrapper for inits
  function safe(fn, name) {
    try {
      fn();
    } catch (e) {
      console.warn("[" + name + "] failed:", e);
    }
  }

  // 1. Smooth Scrolling (Lenis Integration)
  let lenisInstance = null;
  function initLenis() {
    if (!window.Lenis || reduced) return;
    
    lenisInstance = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      infinite: false
    });

    function raf(time) {
      lenisInstance.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    // Integrate with GSAP ScrollTrigger
    if (window.ScrollTrigger) {
      lenisInstance.on('scroll', ScrollTrigger.update);
    }
  }

  // 2. Navigation Header Effects & Mobile Toggle
  function initHeader() {
    const header = $("#nav-header");
    const menuBtn = $(".mobile-menu-btn");
    const menuOverlay = $("#mobile-menu-overlay");
    
    if (!header) return;

    // Header scroll background toggle
    window.addEventListener("scroll", () => {
      if (window.scrollY > 50) {
        header.classList.add("scrolled");
      } else {
        header.classList.remove("scrolled");
      }
    }, { passive: true });

    // Mobile Hamburger Toggle
    if (menuBtn && menuOverlay) {
      menuBtn.addEventListener("click", () => {
        const isActive = menuBtn.classList.toggle("active");
        menuOverlay.classList.toggle("active", isActive);
        menuBtn.setAttribute("aria-expanded", isActive);
        
        // Prevent body scroll when menu is active
        if (isActive) {
          document.body.style.overflow = "hidden";
          if (lenisInstance) lenisInstance.stop();
        } else {
          document.body.style.overflow = "";
          if (lenisInstance) lenisInstance.start();
        }
      });

      // Close mobile menu when clicking nav links
      const mobileLinks = $$(".mobile-link", menuOverlay);
      mobileLinks.forEach(link => {
        link.addEventListener("click", () => {
          menuBtn.classList.remove("active");
          menuOverlay.classList.remove("active");
          menuBtn.setAttribute("aria-expanded", false);
          document.body.style.overflow = "";
          if (lenisInstance) lenisInstance.start();
        });
      });
    }
  }

  // 3. Custom Dual-Circle Cursor
  function initCursor() {
    const root = $("[data-cursor-root]");
    if (!root || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    
    const ring = $(".cursor-ring", root);
    const dot = $(".cursor-dot", root);
    let tx = 0, ty = 0, rx = 0, ry = 0, firstMove = false;

    window.addEventListener("mousemove", (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (dot) {
        dot.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      }
      if (!firstMove) {
        firstMove = true;
        rx = tx;
        ry = ty;
        if (ring) {
          ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
        }
        root.classList.add("is-ready");
      }
    }, { passive: true });

    function tick() {
      rx += (tx - rx) * 0.16;
      ry += (ty - ry) * 0.16;
      if (ring) {
        ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    const HOVERABLES = "a[href], button, input, textarea, .service-card, .metric-card, .toggle-btn, [data-cursor]";
    document.addEventListener("mouseover", e => {
      if (e.target.closest(HOVERABLES)) {
        root.classList.add("is-interactive");
      }
    });
    document.addEventListener("mouseout", e => {
      if (e.target.closest(HOVERABLES) && !e.relatedTarget?.closest?.(HOVERABLES)) {
        root.classList.remove("is-interactive");
      }
    });
  }

  // 4. Splash Screen Controller
  function initSplash() {
    const splash = $("[data-splash]");
    if (!splash) return;
    
    const hide = () => splash.classList.add("is-out");
    
    if (document.readyState === "complete") {
      setTimeout(hide, 800);
    } else {
      window.addEventListener("load", () => setTimeout(hide, 600));
    }
    
    // Safety fallback
    setTimeout(hide, 4000);
  }

  // 5. Scroll Reveals via IntersectionObserver
  function initReveals() {
    const els = $$("[data-reveal]");
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add("is-revealed");
          io.unobserve(e.target);
        }
      });
    }, {
      threshold: 0.05,
      rootMargin: "0px 0px -8% 0px",
    });
    
    els.forEach(el => io.observe(el));

    // Safety timeout
    setTimeout(() => {
      $$("[data-reveal]:not(.is-revealed)").forEach(el => {
        el.classList.add("is-revealed");
      });
    }, 5000);
  }

  // 6. Navigation Link Indicator & Smooth Scroll
  function initNavigation() {
    const sections = $$("section[id]");
    const navLinks = $$(".desktop-nav .nav-link, .mobile-nav .mobile-link");
    
    // Smooth Anchor Scroll
    document.addEventListener("click", e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      
      const id = a.getAttribute("href");
      if (!id || id === "#") return;
      
      const targetSec = $(id);
      if (!targetSec) return;
      
      e.preventDefault();
      
      const offset = 80; // nav header height
      const scrollPos = targetSec.getBoundingClientRect().top + scrollY - offset;
      
      if (lenisInstance) {
        lenisInstance.scrollTo(scrollPos, {
          duration: 1.2
        });
      } else {
        window.scrollTo({
          top: scrollPos,
          behavior: reduced ? "auto" : "smooth"
        });
      }
    });

    // Active Section Tracking on Scroll
    let activeRaf = null;
    function updateActiveNav() {
      const scrollPos = scrollY + (window.innerHeight * 0.4);
      
      let currentSectionId = "";
      for (const section of sections) {
        const offset = 80;
        const top = section.offsetTop - offset;
        const height = section.offsetHeight;
        
        if (scrollPos >= top && scrollPos < top + height) {
          currentSectionId = section.getAttribute("id");
          break;
        }
      }
      
      if (currentSectionId) {
        navLinks.forEach(link => {
          const href = link.getAttribute("href").substring(1);
          // Highlight Desktop Links
          if (link.classList.contains("nav-link")) {
            link.classList.toggle("active", href === currentSectionId);
          }
        });
      }
      activeRaf = null;
    }

    window.addEventListener("scroll", () => {
      if (!activeRaf) activeRaf = requestAnimationFrame(updateActiveNav);
    }, { passive: true });
    
    updateActiveNav();
  }

  // 7. Interactive Form Submission routed via AJAX to FormSubmit
  function initForm() {
    const form = $("#onatrans-contact-form");
    if (!form) return;

    const successOverlay = $("#form-success");
    const resetBtn = $("#success-reset-btn");
    const submitBtn = form.querySelector('button[type="submit"]');
    const submitBtnText = submitBtn ? submitBtn.querySelector('.btn-text') : null;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      
      const name = $("#fullname").value;
      const email = $("#email").value;
      const phone = $("#phone").value;
      const company = $("#company").value || "N/A";
      const message = $("#message").value;
      const rgpd = $("#rgpd").checked;
      
      if (!name || !email || !phone || !message || !rgpd) return;

      // Loading state on button
      if (submitBtn) submitBtn.disabled = true;
      if (submitBtnText) submitBtnText.textContent = "Enviando...";

      // Send to FormSubmit via AJAX fetch
      fetch("https://formsubmit.co/ajax/vexaro.agency@gmail.com", {
        method: "POST",
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          Nombre: name,
          Email: email,
          Telefono: phone,
          Empresa: company,
          Mensaje: message,
          _subject: "Nueva solicitud de contacto - Oñatrans S.L."
        })
      })
      .then(response => {
        if (!response.ok) throw new Error("Error en la respuesta del servidor");
        return response.json();
      })
      .then(result => {
        // Show success screen
        if (successOverlay) {
          successOverlay.classList.add("is-active");
        }
      })
      .catch(error => {
        console.error("Error al enviar el formulario:", error);
        // Fallback: Mailto in case of error
        const mailtoUrl = `mailto:vexaro.agency@gmail.com?subject=Solicitud de Contacto - Oñatrans S.L.&body=Nombre: ${encodeURIComponent(name)}%0AEmail: ${encodeURIComponent(email)}%0ATeléfono: ${encodeURIComponent(phone)}%0AEmpresa: ${encodeURIComponent(company)}%0AMensaje: ${encodeURIComponent(message)}`;
        window.location.href = mailtoUrl;
        
        // Show success overlay anyway as a fallback
        if (successOverlay) {
          successOverlay.classList.add("is-active");
        }
      })
      .finally(() => {
        // Reset button states
        if (submitBtn) submitBtn.disabled = false;
        if (submitBtnText) submitBtnText.textContent = "Enviar Solicitud";
      });
    });

    // Reset button inside success popup
    if (resetBtn && successOverlay) {
      resetBtn.addEventListener("click", () => {
        successOverlay.classList.remove("is-active");
        form.reset();
      });
    }
  }

  // 8. GSAP Scroll animations
  function initGSAPAnimations() {
    if (!window.gsap) return;
    
    const heroItems = $$(".hero-section .reveal-item");
    const bg = $(".hero-section .hero-bg");

    // Hide initially to prevent FOUC / jump
    gsap.set(heroItems, { opacity: 0, y: 35 });
    
    const tl = gsap.timeline({ delay: 0.9 }); // Starts right after splash fades out
    
    // Scale down hero background slightly
    if (bg) {
      tl.fromTo(bg, { scale: 1.15 }, { scale: 1.02, duration: 2.5, ease: "power3.out" }, 0);
    }
    
    // Animate hero items sequentially
    tl.to(".hero-section .hero-kicker", { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, 0.3)
      .to(".hero-section .hero-title", { opacity: 1, y: 0, duration: 1.0, ease: "power3.out" }, 0.4)
      .to(".hero-section .hero-subtitle", { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, 0.6)
      .to(".hero-section .hero-subtext", { opacity: 1, y: 0, duration: 0.9, ease: "power3.out" }, 0.7)
      .to(".hero-section .hero-actions", { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, 0.9);
      
    // Parallax hero background movement on scroll
    if (bg && window.ScrollTrigger) {
      gsap.to(bg, {
        yPercent: 12,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero-section",
          start: "top top",
          end: "bottom top",
          scrub: true
        }
      });
      
      // Fade hero contents slightly on scroll
      const heroInner = $(".hero-section .hero-content");
      if (heroInner) {
        gsap.to(heroInner, {
          yPercent: -15,
          opacity: 0,
          ease: "none",
          scrollTrigger: {
            trigger: ".hero-section",
            start: "top top",
            end: "bottom top",
            scrub: true
          }
        });
      }
    }
  }

  // Main Boot Loader
  function boot() {
    // 1. Dynamic Smooth Scroll first
    safe(initLenis, "initLenis");
    
    // 2. Interaction inits
    safe(initHeader, "initHeader");
    safe(initSplash, "initSplash");
    safe(initCursor, "initCursor");
    safe(initReveals, "initReveals");
    safe(initNavigation, "initNavigation");
    safe(initForm, "initForm");
    
    // 3. GSAP specific animations
    if (window.gsap && window.ScrollTrigger) {
      try {
        gsap.registerPlugin(ScrollTrigger);
      } catch (_) {}
      
      safe(initGSAPAnimations, "initGSAPAnimations");
    }
    
    // Mark document as ready
    document.documentElement.classList.add("is-ready");
  }

  // Kickoff
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

})();
