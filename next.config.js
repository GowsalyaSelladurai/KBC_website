
/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,

  poweredByHeader: false,

  eslint: {
    ignoreDuringBuilds: true,
  },

  // Include Prisma Query Engine in Netlify's server deployment bundle.
  outputFileTracingIncludes: {
    "/*": [
      "./src/generated/prisma/libquery_engine-rhel-openssl-3.0.x.so.node",
    ],
  },

  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      {
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
      },
    ];

    if (process.env.NODE_ENV === "production") {
      securityHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }

    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};
