import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // O app mudou de nome: quem abre o link antigo cai na mesma página do novo.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "travessia-tau.vercel.app" }],
        destination: "https://atmanira.vercel.app/:path*",
        permanent: false,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
