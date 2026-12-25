import pkg from "../package.json" with { type: "json" };

export function createManifest(): chrome.runtime.ManifestV3 {
  return {
    manifest_version: 3,
    name: "Pad Mode",
    version: pkg.version,
    description: pkg.description,
    icons: {
      16: "icons/icon-16.png",
      48: "icons/icon-48.png",
      128: "icons/icon-128.png",
    },
    action: {
      default_title: "Pad Mode",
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
    background: {
      service_worker: "background.js",
      type: "module",
    },
    content_scripts: [
      {
        matches: ["<all_urls>"],
        js: ["content.js"],
        run_at: "document_idle",
      },
    ],
  };
}
