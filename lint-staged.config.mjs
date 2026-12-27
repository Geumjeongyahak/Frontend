export default {
  "*.{ts,tsx,js,jsx,cjs,mjs}": ["eslint --no-warn-ignored", "prettier --check --end-of-line auto"],
  "*.{css,scss,md,yml,yaml}": "prettier --check --end-of-line auto",
};
