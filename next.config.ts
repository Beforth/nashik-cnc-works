import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Silence the workspace root inferred warning caused by parent directory lockfiles
  outputFileTracingRoot: process.cwd(),
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com' }],
  },
  /** Send <title> and description inside <head> to every visitor; by default Googlebot gets them later in the page. */
  htmlLimitedBots: /.*/,
  async redirects() {
    // Near-identical city pages count as spam for Google; one strong home page replaces them.
    const cityPages = ['cnc-job-work-nashik', 'cnc-job-work-pune', 'cnc-job-work-mumbai', 'vmc-job-work-aurangabad'];
    return [
      ...cityPages.map((slug) => ({ source: `/${slug}`, destination: '/', permanent: true })),
      { source: '/karan-engineers-vcard.html', destination: '/profile', permanent: true },
    ];
  },
  webpack: (config, { dev }) => {
    // Dev: large admin client chunks can exceed default chunk load timeout on slow disks / first compile.
    if (dev && config.output && typeof config.output === 'object') {
      (config.output as { chunkLoadTimeout?: number }).chunkLoadTimeout = 120_000;
    }
    return config;
  },
};

export default nextConfig;
