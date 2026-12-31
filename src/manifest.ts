import pkg from "../package.json" with { type: "json" };

export type BrowserTarget = "chrome" | "firefox";

const SHARED_PERMISSIONS = [
  "bookmarks",
  "scripting",
  "search",
  "sessions",
  "storage",
  "tabs",
  "topSites",
];

export function createManifest(target: BrowserTarget = "chrome"): Record<string, unknown> {
  const base: Record<string, unknown> = {
    manifest_version: 3,
    name: "Handheld",
    version: pkg.version,
    description: pkg.description,
    icons: {
      16: "icons/icon-16.png",
      48: "icons/icon-48.png",
      128: "icons/icon-128.png",
    },
    action: {
      default_title: "Handheld",
      default_popup: "popup.html",
      default_icon: {
        16: "icons/icon-16.png",
        48: "icons/icon-48.png",
      },
    },
    options_ui: {
      page: "options.html",
      open_in_tab: true,
    },
    host_permissions: ["<all_urls>"],
    // At document_start, so frames connect and pad use is noticed before page scripts run.
    content_scripts: [
      {
        matches: ["<all_urls>"],
        js: ["page.js"],
        run_at: "document_start",
        all_frames: true,
        match_origin_as_fallback: true,
        world: "MAIN",
      },
      {
        matches: ["<all_urls>"],
        js: ["content.js"],
        run_at: "document_start",
        all_frames: true,
        match_origin_as_fallback: true,
      },
    ],
  };

  if (target === "firefox") {
    return {
      ...base,
      background: {
        scripts: ["background.js"],
        type: "module",
      },
      permissions: SHARED_PERMISSIONS,
      browser_specific_settings: {
        gecko: {
          id: "handheld@smhmd.dev",
          // The first version to support data_collection_permissions on Android too.
          strict_min_version: "142.0",
          data_collection_permissions: {
            required: ["none"],
          },
        },
      },
    };
  }

  return {
    ...base,
    background: {
      service_worker: "background.js",
      type: "module",
    },
    permissions: [...SHARED_PERMISSIONS, "favicon", "offscreen"],
    web_accessible_resources: [{ resources: ["_favicon/*"], matches: ["<all_urls>"] }],
  };
}
