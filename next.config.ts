import type { NextConfig } from "next";

const r2Host = process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL).hostname : null;

const cloud = process.env.CLOUDINARY_CLOUD_NAME;

const nextConfig: NextConfig = {
  // the hero photo is served at our own address (see HeroPhoto.tsx); only this shop's Cloudinary photos can be reached
  async rewrites() {
    return cloud ? [{ source: "/photo/:path*", destination: `https://res.cloudinary.com/${cloud}/image/upload/:path*` }] : [];
  },
  images: {
    // photos are resized by Cloudinary (see src/lib/image-loader.ts), not by Vercel's limited free image optimizer
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    // fewer sizes = lighter pages and fewer copies made (and counted) by Cloudinary
    deviceSizes: [640, 750, 1080, 1920],
    imageSizes: [64, 128, 256, 384],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
      { protocol: "https" as const, hostname: "res.cloudinary.com" },
      ...(r2Host ? [{ protocol: "https" as const, hostname: r2Host }] : []),
    ],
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
