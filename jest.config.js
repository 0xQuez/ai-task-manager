/** Unit tests run in Node against the runtime-agnostic shared modules. */
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  transform: { "^.+\\.tsx?$": ["ts-jest", { tsconfig: "tsconfig.jest.json" }] },
  // Deno needs explicit .ts extensions in relative imports; Node resolution doesn't want them.
  moduleNameMapper: { "^(\\.{1,2}/.*)\\.ts$": "$1" },
};
