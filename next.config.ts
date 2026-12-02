import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["@libsql/client"],
  webpack(config, { webpack, isServer }) {
    if (isServer && process.env.SCENEDRAFT_CLOUDFLARE === "1") {
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(
        /^\.\/driver$/,
        (resource: { context: string; request: string }) => {
          if (resource.context === path.resolve(process.cwd(), "src/db")) {
            resource.request = "./cloudflare-driver";
          }
        }
      ));
    }
    return config;
  },
};

export default nextConfig;
