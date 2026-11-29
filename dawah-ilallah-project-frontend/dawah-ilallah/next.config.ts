import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

// NOTE ON CSP: a Content-Security-Policy is intentionally NOT enabled below.
// This app uses Next.js App Router (which injects inline bootstrap scripts
// and, in dev, inline styles), Cloudflare Turnstile (needs
// https://challenges.cloudflare.com in script-src/frame-src), and images
// from R2/Cloudinary hosts. A CSP strict enough to be meaningful but loose
// enough not to white-screen the app (in particular around Next's inline
// script hashes/nonces, which vary by build) needs to be verified against a
// real production build before shipping — getting it wrong breaks the whole
// site rather than degrading gracefully. The draft below is believed close
// to correct; enable it after testing against a production build
// (`next build && next start`) with the browser console open for CSP
// violations.
//
// const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL
//     ? new URL(process.env.NEXT_PUBLIC_API_URL).origin
//     : "http://localhost:8000";
// const csp = [
//     "default-src 'self'",
//     "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
//     "style-src 'self' 'unsafe-inline'",
//     "img-src 'self' data: https://fastly.picsum.photos https://res.cloudinary.com https://*.r2.dev https://*.r2.cloudflarestorage.com",
//     "font-src 'self' data:",
//     `connect-src 'self' ${API_ORIGIN} https://challenges.cloudflare.com`,
//     "frame-src https://challenges.cloudflare.com",
//     "frame-ancestors 'none'",
//     "base-uri 'self'",
//     "form-action 'self'",
// ].join("; ");

const securityHeaders = [
    {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
    },
    {
        key: "X-Content-Type-Options",
        value: "nosniff",
    },
    {
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
    },
    {
        key: "X-Frame-Options",
        value: "DENY",
    },
    {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
    },
    // {
    //     key: "Content-Security-Policy",
    //     value: csp,
    // },
];

const nextConfig: NextConfig = {
    turbopack: {
        root: __dirname,
    },
    async headers() {
        return [
            {
                source: "/:path*",
                headers: securityHeaders,
            },
        ];
    },
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'fastly.picsum.photos',
                pathname: '**',
            },
            // Cloudinary — legacy images uploaded before the R2 migration
            {
                protocol: 'https',
                hostname: 'res.cloudinary.com',
                pathname: '**',
            },
            // Cloudflare R2 — default r2.dev public buckets and any custom domain
            {
                protocol: 'https',
                hostname: '*.r2.dev',
                pathname: '**',
            },
            {
                protocol: 'https',
                hostname: '*.r2.cloudflarestorage.com',
                pathname: '**',
            },
            // If AWS_S3_PUBLIC_URL is a custom domain instead of r2.dev/r2.cloudflarestorage.com,
            // add its hostname here as an extra remotePattern.
        ]
    }
};
 
const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
