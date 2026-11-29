/**
 * landing.js — Interactivity for the redesigned immersive landing page
 * Handles:
 * 1. Sticky / Scrolled navbar styling
 * 2. Mobile menu toggle
 * 3. Services carousel horizontal controls
 * 4. Hero cards carousel / navigation
 * 5. Scroll-triggered reveal animations (IntersectionObserver)
 */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Sticky / Scrolled Navbar
  const navbar = document.getElementById('navbar');
  const handleScroll = () => {
    if (window.scrollY > 40) {
      navbar?.classList.add('scrolled');
    } else {
      navbar?.classList.remove('scrolled');
    }
  };
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  // 2. Mobile Menu Toggle
  window.toggleMenu = function() {
    const navLinks = document.getElementById('navLinks');
    if (navLinks) {
      navLinks.classList.toggle('open');
    }
  };

  // Close menu when clicking a link
  const navLinksList = document.querySelectorAll('.nav-links a');
  navLinksList.forEach(link => {
    link.addEventListener('click', () => {
      const navLinks = document.getElementById('navLinks');
      if (navLinks && navLinks.classList.contains('open')) {
        navLinks.classList.remove('open');
      }
    });
  });

  // 3. Services Horizontal Carousel
  const srvCarousel = document.getElementById('srvCarousel');
  const srvPrev = document.getElementById('srvPrev');
  const srvNext = document.getElementById('srvNext');

  if (srvCarousel && srvPrev && srvNext) {
    const scrollAmount = 300;
    srvPrev.addEventListener('click', () => {
      srvCarousel.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    });
    srvNext.addEventListener('click', () => {
      srvCarousel.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    });
  }

  // 4. Hero Cards Navigation (for smaller screens / button controls)
  const heroCardsTrack = document.getElementById('heroCardsTrack');
  const heroPrev = document.getElementById('heroPrev');
  const heroNext = document.getElementById('heroNext');

  if (heroCardsTrack && heroPrev && heroNext) {
    heroPrev.addEventListener('click', () => {
      heroCardsTrack.scrollBy({ left: -260, behavior: 'smooth' });
    });
    heroNext.addEventListener('click', () => {
      heroCardsTrack.scrollBy({ left: 260, behavior: 'smooth' });
    });
  }

  // 5. Scroll Reveal with IntersectionObserver
  const revealElements = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          obs.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.12,
      rootMargin: '0px 0px -40px 0px'
    });

    revealElements.forEach((el, idx) => {
      // Sutil cascada en grupos de tarjetas
      if (el.matches('.service-card, .plan-card, .testimonial-card, .how-step, .hero-card')) {
        el.style.transitionDelay = `${(idx % 4) * 80}ms`;
      }
      observer.observe(el);
    });
  } else {
    revealElements.forEach(el => el.classList.add('visible'));
  }

  // 6. Top Scroll Progress Bar
  const progressBar = document.createElement('div');
  progressBar.className = 'scroll-progress-bar';
  progressBar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progressBar);

  const updateScrollProgress = () => {
    const doc = document.documentElement;
    const maxScroll = doc.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) return;
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    progressBar.style.width = pct + '%';
  };
  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  updateScrollProgress();

  // 7. Interactive 3D Tilt on Desktop iPhone Mockup
  const canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const phoneFrame = document.querySelector('.iphone-frame');
  if (canHover && phoneFrame) {
    phoneFrame.addEventListener('mousemove', (e) => {
      const rect = phoneFrame.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const rotateY = (x * 14).toFixed(2);
      const rotateX = (-y * 12).toFixed(2);
      phoneFrame.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
    });
    phoneFrame.addEventListener('mouseleave', () => {
      phoneFrame.style.transform = '';
    });
  }
});
