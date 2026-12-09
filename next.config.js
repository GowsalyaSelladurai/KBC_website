/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  // Don't advertise the framework in response headers.
  poweredByHeader: false,
  eslint: {
    // The original code base has a handful of cosmetic lint errors
    // (react/no-unescaped-entities) that would otherwise abort `next build`.
    // Lint is still available via `npm run lint`.
    ignoreDuringBuilds: true,
  },
};
