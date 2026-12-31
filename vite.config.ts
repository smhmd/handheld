import fs from "node:fs";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite-plus";

import { type BrowserTarget, createManifest } from "./src/manifest.ts";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const srcDir = fileURLToPath(new URL("./src", import.meta.url));
const target: BrowserTarget = process.env["BROWSER"] === "firefox" ? "firefox" : "chrome";
const outDir = `dist/${target}`;

function emitExtensionManifest(): Plugin {
  return {
    name: "handheld:emit-manifest",
    apply: "build",
    generateBundle() {
      if (this.environment.name !== "client") {
        return;
      }

      this.emitFile({
        type: "asset",
        fileName: "manifest.json",
        source: `${JSON.stringify(createManifest(target), null, 2)}\n`,
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: [".scratch/**", ".temp/**", ".claude/**"],
    sortTailwindcss: {
      stylesheet: "./src/styles.css",
    },
    sortImports: {
      groups: [
        "side_effect",
        "builtin",
        "external",
        ["internal", "subpath"],
        ["parent", "sibling", "index"],
        "unknown",
      ],
    },
  },
  lint: {
    ignorePatterns: [".temp/**"],
    plugins: ["typescript", "oxc", "unicorn", "import", "promise"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    categories: {
      correctness: "error",
      suspicious: "error",
      perf: "error",
    },
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-var": "error",
      "prefer-const": "error",
      "no-console": "error",
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" },
      ],
      "import/no-cycle": "error",
      "import/no-duplicates": "error",
      "import/no-unassigned-import": ["error", { allow: ["**/*.css"] }],
      "promise/no-return-wrap": "error",
      "typescript/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "typescript/no-explicit-any": "error",

      // House style: deliberate idioms.
      "no-await-in-loop": "off",
      "unicorn/consistent-function-scoping": "off",
      "unicorn/no-array-sort": "off",
      "unicorn/no-array-reverse": "off",
      "unicorn/no-useless-spread": "off",
      "unicorn/no-new-array": "off",
      "import/no-named-as-default-member": "off",
      "promise/always-return": "off",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
    overrides: [
      {
        files: ["src/**"],
        plugins: ["react"],
        env: { browser: true },
        rules: {
          "react/react-in-jsx-scope": "off",
          "react/rules-of-hooks": "error",
          "react/only-export-components": ["warn", { allowConstantExport: true }],
          "react/exhaustive-effect-dependencies": "error",
          "react/set-state-in-effect": "error",
        },
      },
      {
        files: ["scripts/**", "e2e/**"],
        rules: { "no-console": "off" },
      },
    ],
  },
  devtools: {
    apply: "serve",
  },
  define: {
    IS_FIREFOX: JSON.stringify(target === "firefox"),
  },
  resolve: {
    alias: {
      "@": srcDir,
    },
  },
  plugins: [tailwindcss(), react(), emitExtensionManifest()],
  builder: {
    async buildApp(builder) {
      fs.rmSync(outDir, { recursive: true, force: true });
      await builder.build(builder.environments.client);
      await builder.build(builder.environments.background);
      await builder.build(builder.environments.content);
      await builder.build(builder.environments.page);
      await builder.build(builder.environments.overlays);
    },
  },
  environments: {
    client: {
      build: {
        outDir,
        emptyOutDir: false,
        rolldownOptions: {
          input: {
            popup: fileURLToPath(new URL("./popup.html", import.meta.url)),
            options: fileURLToPath(new URL("./options.html", import.meta.url)),
            ...(target === "chrome"
              ? { offscreen: fileURLToPath(new URL("./offscreen.html", import.meta.url)) }
              : {}),
            welcome: fileURLToPath(new URL("./welcome.html", import.meta.url)),
            start: fileURLToPath(new URL("./start.html", import.meta.url)),
          },
        },
      },
    },
    background: {
      // Without this, packages are left out of the bundle, as they would be on a server.
      consumer: "client",
      build: {
        outDir,
        emptyOutDir: false,
        copyPublicDir: false,
        minify: true,
        rolldownOptions: {
          input: fileURLToPath(new URL("./src/background/index.ts", import.meta.url)),
          output: {
            format: "es",
            entryFileNames: "background.js",
            codeSplitting: false,
          },
        },
      },
    },
    content: {
      consumer: "client",
      build: {
        outDir,
        emptyOutDir: false,
        copyPublicDir: false,
        minify: true,
        rolldownOptions: {
          input: fileURLToPath(new URL("./src/content/index.ts", import.meta.url)),
          output: {
            format: "iife",
            name: "HandheldContent",
            entryFileNames: "content.js",
            codeSplitting: false,
          },
        },
      },
    },
    page: {
      consumer: "client",
      build: {
        outDir,
        emptyOutDir: false,
        copyPublicDir: false,
        minify: true,
        rolldownOptions: {
          input: fileURLToPath(new URL("./src/page/index.ts", import.meta.url)),
          output: {
            format: "iife",
            name: "HandheldPage",
            entryFileNames: "page.js",
            codeSplitting: false,
          },
        },
      },
    },
    overlays: {
      consumer: "client",
      build: {
        outDir,
        emptyOutDir: false,
        copyPublicDir: false,
        minify: true,
        rolldownOptions: {
          input: fileURLToPath(new URL("./src/overlays/index.tsx", import.meta.url)),
          output: {
            format: "iife",
            name: "HandheldOverlays",
            entryFileNames: "overlays.js",
            codeSplitting: false,
          },
        },
      },
    },
  },
  test: {
    root: rootDir,
    environment: "happy-dom",
    include: ["src/**/*.test.{ts,tsx}"],
    passWithNoTests: true,
  },
});
