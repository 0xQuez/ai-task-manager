// Extends app.json. The GitHub Pages build sets EXPO_BASE_URL=/ai-task-manager so assets and
// routes resolve under https://0xquez.github.io/ai-task-manager/. Local dev leaves it unset.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
