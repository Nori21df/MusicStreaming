/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // music-metadata is a pure-ESM package with native-ish internals; keep it out of
  // the server bundle so it is resolved from node_modules at runtime.
  serverExternalPackages: ["music-metadata", "@prisma/client"],
  poweredByHeader: false,
};

export default nextConfig;
