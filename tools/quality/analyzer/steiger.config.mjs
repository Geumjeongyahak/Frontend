import fsd from "@feature-sliced/steiger-plugin";
import { defineConfig } from "steiger";

export default defineConfig([
  fsd.plugin,
  {
    rules: {
      "fsd/forbidden-imports": "error",
      "fsd/public-api": "error",
      "fsd/no-public-api-sidestep": "error",
      "fsd/import-locality": "error",
      "fsd/no-wildcard-exports": "error",
    },
  },
]);
