export default {
  "*.{ts,tsx,js,jsx,cjs,mjs}": ["eslint --max-warnings=0 --no-warn-ignored", "prettier --check"],
  "*.{css,scss,md,yml,yaml}": "prettier --check",
};
