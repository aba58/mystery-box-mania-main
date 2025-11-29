import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// 🔑 Key fix: custom plugin to normalize CommonJS imports
const fixCommonJSImports = () => ({
  name: 'fix-commonjs-imports',
  transform(code: string, id: string) {
    // Only transform the web.js file from the FHE SDK
    if (id.includes('@zama-fhe/relayer-sdk/lib/web.js')) {
      let fixed = code;

      // Normalize the keccak import
      fixed = fixed.replace(
        /import\s+(\w+)\s+from\s+['"]keccak['"]/g,
        "import * as $1Module from 'keccak'; const $1 = $1Module.default || $1Module"
      );

      // Normalize the fetch-retry import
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
    fixCommonJSImports()  // Register the fix-up plugin
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  define: {
    'global': 'globalThis',  // Fix "global is not defined"
  },
  optimizeDeps: {
    exclude: ['@zama-fhe/relayer-sdk'],  // Skip pre-bundling the SDK
    include: ['keccak', 'fetch-retry'],   // Pre-optimize CommonJS modules
    esbuildOptions: {
      target: 'esnext',  // Enable WASM support
      define: {
        global: 'globalThis',  // Provide a global polyfill at the esbuild stage
      },
    },
  },
  build: {
    target: 'esnext',
    commonjsOptions: {
      include: [/keccak/, /fetch-retry/, /node_modules/],  // Process CommonJS modules
      transformMixedEsModules: true,
    },
  },
}));
