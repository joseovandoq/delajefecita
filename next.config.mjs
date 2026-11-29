/** @type {import('next').NextConfig} */
const nextConfig = {
  // Evita que Next.js "descargue" de memoria páginas/layouts que llevan
  // un rato sin visitarse (comportamiento normal en dev), lo cual causa
  // ChunkLoadError al volver a una pestaña que quedó inactiva.
  onDemandEntries: {
    maxInactiveAge: 60 * 60 * 1000,
    pagesBufferLength: 10,
  },
  // La extensión de Salesforce de VS Code reescribe .sf/ sin parar; si el
  // watcher de dev lo vigila, recompila en bucle y la navegación se traba.
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: ["**/node_modules/**", "**/.git/**", "**/.next/**", "**/.sf/**", "**/supabase/**"],
      };
    }
    return config;
  },
};

export default nextConfig;
