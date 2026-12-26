module.exports = {
  ci: {
    collect: {
      startServerCommand: "node ../server/preview.js",
      startServerReadyPattern: "Preview ready",
      startServerReadyTimeout: 90000,
      url: ["http://127.0.0.1:4173/"],
      numberOfRuns: 1,
      settings: { chromeFlags: "--headless --no-sandbox" },
    },
    assert: {
      assertions: {
        "categories:accessibility": ["error", { minScore: 0.95 }],
        "categories:performance": ["warn", { minScore: 0.9 }],
      },
    },
    upload: { target: "filesystem", outputDir: "./lh-report" },
  },
};
