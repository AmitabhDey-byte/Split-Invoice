import React, { useEffect, useRef } from 'react';

export default function Fireflies({ hero, paused }) {
  const canvas = useRef(null);
  const quiet = useRef(paused);
  quiet.current = paused;
  useEffect(() => {
    const element = hero.current;
    const surface = canvas.current;
    const context = surface.getContext('2d');
    if (!context) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const dots = Array.from({ length: 100 }, () => ({
      x: Math.random(),
      y: 0.36 + Math.random() * 0.64,
      freq: 0.2 + Math.random(),
      phase: Math.random() * Math.PI * 2,
      size: 0.5 + Math.random() * 1.5,
    }));
    let width,
      height,
      raf,
      visible = true,
      time = 0,
      previous = 0,
      mouseX = -1000,
      mouseY = -1000,
      calm = 0;
    function resize() {
      width = element.clientWidth;
      height = element.clientHeight;
      const scale = Math.min(devicePixelRatio, 1.5);
      surface.width = width * scale;
      surface.height = height * scale;
      context.setTransform(scale, 0, 0, scale, 0, 0);
    }
    function pointer(event) {
      const rect = element.getBoundingClientRect();
      mouseX = event.clientX - rect.left;
      mouseY = event.clientY - rect.top;
      element.style.setProperty('--pan-x', `${(mouseX / width - 0.5) * -13}px`);
      element.style.setProperty('--pan-y', `${(mouseY / height - 0.5) * -9}px`);
    }
    function reset() {
      mouseX = mouseY = -1000;
      element.style.setProperty('--pan-x', '0px');
      element.style.setProperty('--pan-y', '0px');
    }
    function frame(now) {
      if (visible && !document.hidden && !reduced.matches) {
        calm += ((quiet.current ? 1 : 0) - calm) * 0.05;
        time += Math.min(32, now - previous) * 0.001 * (1 - 0.88 * calm);
        context.clearRect(0, 0, width, height);
        for (const dot of dots) {
          const drift = time * dot.freq + dot.phase;
          let x = dot.x * width + Math.sin(drift) * (16 + calm * 30);
          let y = dot.y * height + Math.cos(drift * 0.5) * (18 + calm * 18) - window.scrollY * 0.07;
          const distance = Math.hypot(x - mouseX, y - mouseY);
          const push = Math.max(0, 1 - distance / 124) * 38;
          x += (push * (x - mouseX)) / Math.max(distance, 1);
          y += (push * (y - mouseY)) / Math.max(distance, 1);
          const alpha = Math.min(0.93, 0.18 + (Math.sin(drift * 1.8) + 1) * 0.24 + push / 105);
          context.fillStyle = `rgba(255, 221, 148, ${alpha})`;
          context.shadowColor = '#e9be64';
          context.shadowBlur = 8 + push * 0.3;
          context.beginPath();
          context.arc(x, y, dot.size + push / 22, 0, Math.PI * 2);
          context.fill();
        }
      } else if (reduced.matches) context.clearRect(0, 0, width, height);
      previous = now;
      raf = requestAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(element);
    const size = new ResizeObserver(resize);
    size.observe(element);
    resize();
    element.addEventListener('pointermove', pointer);
    element.addEventListener('pointerleave', reset);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      size.disconnect();
      element.removeEventListener('pointermove', pointer);
      element.removeEventListener('pointerleave', reset);
    };
  }, [hero]);
  return <canvas className="fireflies" ref={canvas} aria-hidden="true" />;
}
