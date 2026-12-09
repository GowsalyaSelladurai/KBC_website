"use client";
 
import { useEffect } from "react";
 
export default function HomeBubbleCursor() {
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
 
    const colors = [
      "#5B2C83", // Royal Purple
      "#FFC2D1", // Warm Blush Peach
      "#C98778", // Rose Gold
      "#A83250", // Ruby Red
      "#FF9EBB", // Soft Rose Pink
    ];
 
    const bubbles = colors.map((color, index) => {
      const bubble = document.createElement("div");
 
      Object.assign(bubble.style, {
        position: "fixed",
        left: "0",
        top: "0",
        width: "13px",
        height: "13px",
        borderRadius: "50%",
        background: color,
        boxShadow: `0 0 12px ${color}, 0 0 22px ${color}80`,
        pointerEvents: "none",
        zIndex: "99999",
        opacity: "0",
        transform: "translate(-50%, -50%)",
        transition: "opacity 0.25s ease",
      });
 
      document.body.appendChild(bubble);
 
      return {
        element: bubble,
        x: 0,
        y: 0,
        delay: index * 0.035,
      };
    });
 
    let mouseX = -100;
    let mouseY = -100;
    let animationFrame = 0;
 
    const handleMouseMove = (event: MouseEvent) => {
      mouseX = event.clientX;
      mouseY = event.clientY;
 
      bubbles.forEach(({ element }) => {
        element.style.opacity = "1";
      });
    };
 
    const animate = () => {
      let targetX = mouseX;
      let targetY = mouseY;
 
      bubbles.forEach((bubble) => {
        bubble.x += (targetX - bubble.x) * 0.22;
        bubble.y += (targetY - bubble.y) * 0.22;
 
        bubble.element.style.left = `${bubble.x}px`;
        bubble.element.style.top = `${bubble.y}px`;
 
        targetX = bubble.x;
        targetY = bubble.y;
      });
 
      animationFrame = requestAnimationFrame(animate);
    };
 
    window.addEventListener("mousemove", handleMouseMove);
    animationFrame = requestAnimationFrame(animate);
 
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      cancelAnimationFrame(animationFrame);
      bubbles.forEach(({ element }) => element.remove());
    };
  }, []);
 
  return null;
}