import { useEffect, useRef } from "react";

export default function DottedWave() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;
    let animationFrameId = null;
    let isVisible = true;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (phase) => {
      ctx.clearRect(0, 0, width, height);

      const cols = width < 640 ? 44 : width < 1024 ? 68 : 92;
      const rows = 14;
      const colStep = width / (cols - 1);

      for (let r = 0; r < rows; r++) {
        const rowNorm = r / (rows - 1); // 0 (back) -> 1 (front)
        const depthFade = Math.sin(rowNorm * Math.PI); // fades smoothly at top & bottom edges

        for (let c = 0; c < cols; c++) {
          const xNorm = c / (cols - 1);
          const x = c * colStep;

          // Edge fade horizontally so the mesh melts into #090B0B
          const edgeFade = Math.pow(Math.sin(xNorm * Math.PI), 0.75);
          const alpha = depthFade * edgeFade * (0.14 + rowNorm * 0.24);
          if (alpha < 0.02) continue;

          // Dual-harmonic gentle wave matching reference contour
          const wavePrimary = Math.sin(xNorm * Math.PI * 4.8 + phase + r * 0.26);
          const waveSecondary = Math.cos(xNorm * Math.PI * 2.35 - phase * 0.65 + r * 0.14);
          const crest = (wavePrimary * 0.65 + waveSecondary * 0.35) * (height * 0.16);

          const baseY = height * (0.28 + rowNorm * 0.54);
          const y = baseY + crest;

          const radius = 0.8 + rowNorm * 0.45;
          ctx.fillStyle = `rgba(0, 217, 163, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    resize();
    drawFrame(0.6);

    let lastTick = 0;
    let phase = 0.6;

    const renderLoop = (timestamp) => {
      if (reducedMotion || !isVisible) {
        animationFrameId = null;
        return;
      }

      // Cap updates gently (~30fps) to minimize CPU/GPU usage
      if (timestamp - lastTick >= 32) {
        const delta = lastTick ? (timestamp - lastTick) / 1000 : 0.032;
        lastTick = timestamp;
        phase += delta * 0.42;
        drawFrame(phase);
      }
      animationFrameId = window.requestAnimationFrame(renderLoop);
    };

    const startLoop = () => {
      if (!reducedMotion && isVisible && animationFrameId === null) {
        lastTick = 0;
        animationFrameId = window.requestAnimationFrame(renderLoop);
      }
    };

    const stopLoop = () => {
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
    };

    const handleMotionChange = (event) => {
      reducedMotion = event.matches;
      if (reducedMotion) {
        stopLoop();
        drawFrame(0.6);
      } else {
        startLoop();
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.01 }
    );
    observer.observe(canvas);

    const resizeObserver = new ResizeObserver(() => {
      resize();
      drawFrame(phase);
    });
    resizeObserver.observe(canvas);

    motionQuery.addEventListener("change", handleMotionChange);
    startLoop();

    return () => {
      stopLoop();
      observer.disconnect();
      resizeObserver.disconnect();
      motionQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 h-32 sm:h-40 md:h-48 overflow-hidden"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      <div
        className="absolute inset-x-0 bottom-0 h-14"
        style={{
          background: "linear-gradient(to bottom, transparent, #090B0B)",
        }}
      />
    </div>
  );
}
