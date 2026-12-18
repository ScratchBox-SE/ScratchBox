// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: ["@nuxt/fonts", "@nuxt/icon", "@nuxt/image", "nuxt-file-storage"],
  icon: {
    customCollections: [{ prefix: "custom", dir: "./app/assets/icons" }],
  },
  app: {
    head: {
      link: [{
        rel: "icon",
        type: "image/svg+xml",
        href: "/scratchbox-logo-box.svg",
      }],
      title: "ScratchBox",
    },
  },
  nitro: {
    scheduledTasks: {
      "0 * * * *": ["cleanup-packager-builds"],
    },
    experimental: {
      tasks: true,
    },
  },
  runtimeConfig: {
    jwtSecret: process.env.JWT_SECRET,
    authProjectId: process.env.AUTH_PROJECT_ID,
    authProjectAuthor: process.env.AUTH_PROJECT_AUTHOR,
    publicUrl: process.env.PUBLIC_URL,
    githubClientId: process.env.GITHUB_CLIENT_ID,
    githubClientSecret: process.env.GITHUB_CLIENT_SECRET,
    githubWebhookSecret: process.env.GITHUB_WEBHOOK_SECRET,
    roturClientId: process.env.ROTUR_CLIENT_ID,
    roturClientSecret: process.env.ROTUR_CLIENT_SECRET,
  },
  fileStorage: {
    mount: process.env.MOUNT,
  },
  routeRules: {
    "/": { redirect: "/explore" },
  },
  nitro: {
    externals: {
      trace: false,
    },
  },
});
