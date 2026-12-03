/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0F2942",
          50: "#EEF4FA",
          100: "#D5E4F2",
          600: "#173C5E",
          700: "#0F2942",
          800: "#0A1D30",
          900: "#06121E",
        },
        railway: {
          DEFAULT: "#1B7A43",
          50: "#ECFDF3",
          100: "#D1FAE5",
          600: "#1B7A43",
          700: "#145D33",
        },
        saffron: {
          DEFAULT: "#EA580C",
          50: "#FFF7ED",
          100: "#FFEDD5",
          500: "#F97316",
          600: "#EA580C",
          700: "#C2410C",
        },
      },
    },
  },
  plugins: [],
};
