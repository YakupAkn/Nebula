import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // X-Powered-By başlığını kaldır (sürüm parmak izi sızmasın).
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/abonelik-iptal",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      {
        // Tüm yollar için temel güvenlik başlıkları.
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "on" },
          // Yalnızca HTTPS üzerinden erişim (alt alan adları dahil, preload için hazır).
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          // Kullanılmayan tarayıcı yeteneklerini kapat.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
