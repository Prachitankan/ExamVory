'use client';

import React, { useEffect, useRef } from 'react';

export default React.memo(function HeroArena() {
  const arenaRef = useRef(null);

  useEffect(() => {
    const arena = arenaRef.current;
    if (!arena || typeof window === 'undefined') return;
    const cards = Array.from(arena.querySelectorAll('[data-arena-card]'));
    if (cards.length === 0) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: -9999, y: -9999, inside: false };
    let bodies = [];
    let aw = arena.clientWidth || 480;
    let ah = arena.clientHeight || 410;
    let arenaLeft = 0;
    let arenaTop = 0;
    let rafId = 0;
    let isVisible = true;
    let isTabVisible = !document.hidden;

    const updateBounds = () => {
      const rect = arena.getBoundingClientRect();
      aw = rect.width || aw;
      ah = rect.height || ah;
      arenaLeft = rect.left;
      arenaTop = rect.top;
    };

    const placeRandom = () => {
      if (window.innerWidth <= 640) return;
      updateBounds();
      const pad = 12;
      bodies = [];
      cards.forEach((el) => {
        const w = el.offsetWidth || 190;
        const h = el.offsetHeight || 128;
        let x = pad;
        let y = pad;
        for (let tries = 0; tries < 60; tries++) {
          const cx = pad + Math.random() * Math.max(10, aw - w - pad * 2);
          const cy = pad + Math.random() * Math.max(10, ah - h - pad * 2);
          const collides = bodies.some(
            (b) => !(cx + w + 10 < b.x || cx > b.x + b.w + 10 || cy + h + 10 < b.y || cy > b.y + b.h + 10)
          );
          if (!collides || tries === 59) {
            x = cx;
            y = cy;
            break;
          }
        }
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.22 + Math.random() * 0.16;
        bodies.push({ el, x, y, w, h, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, tilt: 0 });
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      });
    };

    const onEnter = () => updateBounds();
    const onMove = (e) => {
      pointer.x = e.clientX - arenaLeft;
      pointer.y = e.clientY - arenaTop;
      pointer.inside = true;
    };
    const onLeave = () => {
      pointer.inside = false;
    };

    arena.addEventListener('pointerenter', onEnter);
    arena.addEventListener('pointermove', onMove, { passive: true });
    arena.addEventListener('pointerleave', onLeave);
    placeRandom();

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        const cr = entries[0]?.contentRect;
        if (cr && cr.width > 100 && cr.height > 100) {
          aw = cr.width;
          ah = cr.height;
        }
      });
      resizeObserver.observe(arena);
    }
    window.addEventListener('resize', placeRandom, { passive: true });
    window.addEventListener('scroll', updateBounds, { passive: true });

    let lastTime = performance.now();
    const step = (now) => {
      rafId = 0;
      if (!isVisible || !isTabVisible || reduceMotion) return;

      const dt = Math.min(2, Math.max(0.4, (now - lastTime) / 16.667));
      lastTime = now;

      if (window.innerWidth > 640 && bodies.length > 0) {
        const pad = 12;
        for (const b of bodies) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (pointer.inside) {
            const cx = b.x + b.w / 2;
            const cy = b.y + b.h / 2;
            const safeDist = Math.hypot(b.w, b.h) / 2 + 32;
            const dx = cx - pointer.x;
            const dy = cy - pointer.y;
            const dist = Math.hypot(dx, dy) || 0.001;
            if (dist < safeDist) {
              const nx = dx / dist;
              const ny = dy / dist;
              const push = (safeDist - dist) * 0.032;
              b.x += nx * push * 0.22 * dt;
              b.y += ny * push * 0.22 * dt;
              b.vx += nx * 0.042 * dt;
              b.vy += ny * 0.042 * dt;
            }
          }

          const spd = Math.hypot(b.vx, b.vy);
          if (spd > 0.85) {
            b.vx = (b.vx / spd) * 0.85;
            b.vy = (b.vy / spd) * 0.85;
          } else if (spd > 0.42) {
            const damp = Math.pow(0.94, dt);
            b.vx *= damp;
            b.vy *= damp;
          } else if (spd < 0.18 && spd > 0.001) {
            const lift = Math.pow(1.015, dt);
            b.vx *= lift;
            b.vy *= lift;
          }

          if (b.x < pad) { b.x = pad; b.vx = Math.abs(b.vx) * 0.88; }
          if (b.x + b.w > aw - pad) { b.x = aw - pad - b.w; b.vx = -Math.abs(b.vx) * 0.88; }
          if (b.y < pad) { b.y = pad; b.vy = Math.abs(b.vy) * 0.88; }
          if (b.y + b.h > ah - pad) { b.y = ah - pad - b.h; b.vy = -Math.abs(b.vy) * 0.88; }
        }

        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i];
            const b = bodies[j];
            const ox = Math.min(a.x + a.w + 10, b.x + b.w + 10) - Math.max(a.x - 10, b.x - 10);
            const oy = Math.min(a.y + a.h + 10, b.y + b.h + 10) - Math.max(a.y - 10, b.y - 10);
            if (ox > 0 && oy > 0) {
              if (ox < oy) {
                const dir = a.x + a.w / 2 < b.x + b.w / 2 ? -1 : 1;
                a.x += dir * (ox * 0.28);
                b.x -= dir * (ox * 0.28);
                const tmp = a.vx; a.vx = b.vx * 0.92; b.vx = tmp * 0.92;
              } else {
                const dir = a.y + a.h / 2 < b.y + b.h / 2 ? -1 : 1;
                a.y += dir * (oy * 0.28);
                b.y -= dir * (oy * 0.28);
                const tmp = a.vy; a.vy = b.vy * 0.92; b.vy = tmp * 0.92;
              }
            }
          }
        }

        for (const b of bodies) {
          const targetTilt = Math.max(-2.6, Math.min(2.6, b.vx * 1.1));
          b.tilt += (targetTilt - b.tilt) * Math.min(1, 0.08 * dt);
          b.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) rotate(${b.tilt.toFixed(2)}deg)`;
        }
      }
      rafId = requestAnimationFrame(step);
    };

    const startLoop = () => {
      if (!reduceMotion && isVisible && isTabVisible && !rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };
    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          isVisible = Boolean(entries[0]?.isIntersecting);
          if (isVisible) startLoop();
          else stopLoop();
        },
        { threshold: 0.01 }
      );
      io.observe(arena);
    }

    const onVisibility = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    startLoop();

    return () => {
      stopLoop();
      io?.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      arena.removeEventListener('pointerenter', onEnter);
      arena.removeEventListener('pointermove', onMove);
      arena.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', placeRandom);
      window.removeEventListener('scroll', updateBounds);
    };
  }, []);

  return (
    <div className="hero-arena" ref={arenaRef} aria-label="Platform highlights">
      <div className="arena-card tone-teal" data-arena-card="">
        <span className="clay-mini-ui">Live Timer</span>
        <div className="arena-val">120 Min</div>
        <div className="arena-desc">Full-length CBT shifts with auto-exit fullscreen on submit</div>
      </div>
      <div className="arena-card tone-pink" data-arena-card="">
        <span className="clay-mini-ui">Speed Drills</span>
        <div className="arena-val">20–25 Qs</div>
        <div className="arena-desc">Focused sectional sprints mapped to live exam patterns</div>
      </div>
      <div className="arena-card tone-lavender" data-arena-card="">
        <span className="clay-mini-ui">Real Rules</span>
        <div className="arena-val">Full + Sec</div>
        <div className="arena-desc">Admin-configured patterns synced directly to exam cards</div>
      </div>
      <div className="arena-card tone-ochre" data-arena-card="">
        <span className="clay-mini-ui">Bilingual</span>
        <div className="arena-val">EN / हिन्दी</div>
        <div className="arena-desc">Switch language live inside the exam interface</div>
      </div>
    </div>
  );
});
