"use client";

import React, { useEffect, useRef } from "react";

/**
 * Arka plan yıldız alanı. three.js CDN yerine projedeki yerel `three` paketinden
 * dinamik olarak yüklenir (tedarik zinciri ve CSP güvenliği için).
 */
export default function DeepSpaceStars3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let cleanupScene: (() => void) | undefined;

    (async () => {
      const THREE = await import("three");
      if (disposed) return;

      // 1. SAHNE VE KAMERA SETUP
      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x020208, 0.0003);

      const camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        1,
        5000
      );
      camera.position.z = 1000;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);

      const starGroup = new THREE.Group();
      scene.add(starGroup);

      // ------------------------------------------------------------------------
      // 3D KATMANLI YILDIZ ALANI (SADECE YILDIZLAR)
      // ------------------------------------------------------------------------

      // KATMAN 1: Arka Plan Derin Yıldızları (Küçük, Yoğun)
      const bgStarCount = 4500;
      const bgGeo = new THREE.BufferGeometry();
      const bgPositions = new Float32Array(bgStarCount * 3);
      const bgColors = new Float32Array(bgStarCount * 3);

      for (let i = 0; i < bgStarCount * 3; i += 3) {
        bgPositions[i] = (Math.random() - 0.5) * 5000;
        bgPositions[i + 1] = (Math.random() - 0.5) * 5000;
        bgPositions[i + 2] = -Math.random() * 3500;

        bgColors[i] = 0.7 + Math.random() * 0.3;
        bgColors[i + 1] = 0.8 + Math.random() * 0.2;
        bgColors[i + 2] = 1.0;
      }

      bgGeo.setAttribute("position", new THREE.BufferAttribute(bgPositions, 3));
      bgGeo.setAttribute("color", new THREE.BufferAttribute(bgColors, 3));

      const bgMat = new THREE.PointsMaterial({
        size: 2,
        vertexColors: true,
        transparent: true,
        opacity: 0.75,
      });

      const bgStars = new THREE.Points(bgGeo, bgMat);
      starGroup.add(bgStars);

      // KATMAN 2: Ön / Orta Plan Parlak Yıldızlar (Özel Renkli)
      const midStarCount = 1200;
      const midGeo = new THREE.BufferGeometry();
      const midPositions = new Float32Array(midStarCount * 3);
      const midColors = new Float32Array(midStarCount * 3);

      const colorPalette = [
        [0.6, 0.7, 1.0], // Mavi
        [0.8, 0.6, 1.0], // Mor
        [1.0, 0.9, 0.7], // Altın / Sıcak
        [0.4, 0.8, 1.0], // Turkuaz
      ];

      for (let i = 0; i < midStarCount * 3; i += 3) {
        midPositions[i] = (Math.random() - 0.5) * 3500;
        midPositions[i + 1] = (Math.random() - 0.5) * 3500;
        midPositions[i + 2] = (Math.random() - 0.5) * 2000;

        const col = colorPalette[Math.floor(Math.random() * colorPalette.length)];
        midColors[i] = col[0];
        midColors[i + 1] = col[1];
        midColors[i + 2] = col[2];
      }

      midGeo.setAttribute("position", new THREE.BufferAttribute(midPositions, 3));
      midGeo.setAttribute("color", new THREE.BufferAttribute(midColors, 3));

      const midMat = new THREE.PointsMaterial({
        size: 3.8,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
      });

      const midStars = new THREE.Points(midGeo, midMat);
      starGroup.add(midStars);

      // ------------------------------------------------------------------------
      // FARE PARALAKSI VE ANİMASYON DÖNGÜSÜ
      // ------------------------------------------------------------------------
      let mouseX = 0;
      let mouseY = 0;

      const handleMouseMove = (e: MouseEvent) => {
        mouseX = (e.clientX - window.innerWidth / 2) * 0.00015;
        mouseY = (e.clientY - window.innerHeight / 2) * 0.00015;
      };

      window.addEventListener("mousemove", handleMouseMove);

      let animationFrameId = 0;

      const animate = () => {
        // Sonsuz Yavaş Uzay Dönüşü
        starGroup.rotation.y += 0.0002;
        starGroup.rotation.x += 0.0001;

        // Yumuşak Fare Paralaks Hareketi
        starGroup.rotation.y += (mouseX - starGroup.rotation.y) * 0.04;
        starGroup.rotation.x += (-mouseY - starGroup.rotation.x) * 0.04;

        renderer.render(scene, camera);
        animationFrameId = requestAnimationFrame(animate);
      };

      animate();

      const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };

      window.addEventListener("resize", handleResize);

      cleanupScene = () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("resize", handleResize);
        cancelAnimationFrame(animationFrameId);
        if (container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
        bgGeo.dispose();
        bgMat.dispose();
        midGeo.dispose();
        midMat.dispose();
        renderer.dispose();
      };
    })().catch((error) => {
      // WebGL yoksa veya paket yüklenemezse arka plan sessizce düz kalır.
      console.error("Yıldız arka planı yüklenemedi:", error);
    });

    return () => {
      disposed = true;
      cleanupScene?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 h-full w-full select-none overflow-hidden bg-[#020208]">
      {/* 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 z-0" aria-hidden="true" />

      {/* Giriş Kartının Arkasındaki Derinlik ve Işık Katmanları */}
      <div className="pointer-events-none absolute right-12 top-1/2 h-[650px] w-[550px] -translate-y-1/2 rounded-full bg-indigo-600/10 blur-[140px]" />
      <div className="pointer-events-none absolute left-0 top-0 h-[600px] w-[600px] rounded-full bg-purple-900/10 blur-[180px]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_30%,rgba(2,2,8,0.95)_100%)]" />
    </div>
  );
}
