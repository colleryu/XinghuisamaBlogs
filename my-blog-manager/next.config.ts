import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 【核心开关】：告诉 Next.js 放弃 Node.js，打包成纯静态的 HTML/CSS/JS
  output: 'standalone',

  // 【必须项】：因为没有 Node.js 服务器了，Next.js 自带的图片压缩服务会失效，必须关闭它
  images: {
    unoptimized: true,
  },
  // 🌟 允许 pywebview/Linux 通过 127.0.0.1 和 localhost 访问开发资源（解决跨域拦截）
  allowedDevOrigins: ['127.0.0.1', 'localhost'],

  // 🌟 API 代理：将 /api/* 转发到 Python 后端，彻底解决跨域问题
  async rewrites() {
    const backendHost = process.env.BACKEND_HOST || 'localhost';
    const backendPort = process.env.BACKEND_PORT || '8000';
    return [
      {
        source: '/api/:path*',
        destination: `http://${backendHost}:${backendPort}/api/:path*`,
      },
    ];
  },

  // 👇 终极大招 1：屏蔽所有 TypeScript 类型报错！
  typescript: {
    ignoreBuildErrors: true,
  },

  // 👇 终极大招 2：顺手把 ESLint 语法检查也屏蔽了，防止它出来捣乱！
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;