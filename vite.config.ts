import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// Key fix: custom plugin that patches CommonJS imports inside the SDK
const fixCommonJSImports = () => ({
  name: 'fix-commonjs-imports',
  transform(code: string, id: string) {
    // Only patch the SDK web bundle
    if (id.includes('@zama-fhe/relayer-sdk/lib/web.js')) {
      let fixed = code;

      // Patch keccak import
      fixed = fixed.replace(
        /import\s+(\w+)\s+from\s+['"]keccak['"]/g,
        "import * as $1Module from 'keccak'; const $1 = $1Module.default || $1Module"
      );

      // Patch fetch-retry import
      fixed = fixed.replace(
        /import\s+(\w+)\s+from\s+['"]fetch-retry['"]/g,
        "import * as $1Module from 'fetch-retry'; const $1 = $1Module.default || $1Module"
      );

      return { code: fixed, map: null };
    }
    return null;
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(), 
    mode === "development" && componentTagger(),
    fixCommonJSImports()  // patch SDK imports
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  define: {
    'global': 'globalThis',  // polyfill global for browser builds
  },
  optimizeDeps: {
    exclude: ['@zama-fhe/relayer-sdk'],  // keep SDK out of pre-bundling
    include: ['keccak', 'fetch-retry'],   // force CJS deps into optimize step
    esbuildOptions: {
      target: 'esnext',  // allow WASM and modern syntax
      define: {
        global: 'globalThis',  // polyfill for esbuild pass
      },
    },
  },
  build: {
    target: 'esnext',
    commonjsOptions: {
      include: [/keccak/, /fetch-retry/, /node_modules/],  // ensure CJS modules work
      transformMixedEsModules: true,
    },
  },
}));
