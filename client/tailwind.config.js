export default {
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      boxShadow: { file: "0 6px 20px #0004" },
      borderRadius: { file: "6px" },
      borderWidth: { file: "1px" },
      colors: Object.fromEntries(
        "ink smoke steel bone ash amber crimson teal"
          .split(" ")
          .map((n) => [n, "var(--" + n + ")"]),
      ),
    },
  },
};
