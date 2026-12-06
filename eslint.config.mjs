import next from "eslint-config-next";

/** Next.js 16 ships eslint-config-next as a native flat-config array. */
const eslintConfig = [
  ...next,
  {
    ignores: [".next/**", "node_modules/**", "playwright-report/**", "test-results/**"],
  },
  {
    // Every <Link> needs prefetch={false}. Background prefetches of dynamic
    // pages fetch files whose names contain "$" (__next.guides.$d$slug…txt),
    // and Cloudflare answers those with a redirect loop of about 20 requests.
    // A click without prefetch loads one clean index.txt instead.
    files: ["src/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXOpeningElement[name.name='Link']:not(:has(JSXAttribute[name.name='prefetch']))",
          message: "Add prefetch={false} to <Link> (see eslint.config.mjs).",
        },
      ],
    },
  },
];

export default eslintConfig;
