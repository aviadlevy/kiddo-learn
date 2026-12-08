import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      // A phone held sideways: too short to stack the exercise over its answer.
      // low: a small phone, or one held sideways, where the number pad shrinks to fit under (or beside) the Exercise.
      // compact: an upright phone (e.g. 375×740), where Spelling's Clue shrinks so the letter tiles fit without scrolling.
      screens: { short: { raw: "(orientation: landscape) and (max-height: 500px)" }, low: { raw: "(max-height: 600px)" }, compact: { raw: "(max-height: 760px)" } },
      fontFamily: {
        display: ["Fredoka", "sans-serif"],
        body: ["Nunito", "sans-serif"],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        "fun-pink": "hsl(var(--fun-pink))",
        "fun-blue": "hsl(var(--fun-blue))",
        "fun-orange": "hsl(var(--fun-orange))",
        "fun-green": "hsl(var(--fun-green))",
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        wiggle: {
          "0%, 100%": { transform: "rotate(-3deg)" },
          "50%": { transform: "rotate(3deg)" },
        },
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "20%, 60%": { transform: "translateX(-10px)" },
          "40%, 80%": { transform: "translateX(10px)" },
        },
        cheer: {
          "0%": { opacity: "0", transform: "scale(0.5)" },
          "20%": { opacity: "1", transform: "scale(1.1)" },
          "70%": { opacity: "1", transform: "scale(1)" },
          "100%": { opacity: "0", transform: "scale(1)" },
        },
        cheer_fade: {
          "0%, 70%": { opacity: "1" },
          "100%": { opacity: "0" },
        },
        bounce_soft: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        shine: {
          from: { backgroundPosition: "100% 100%" },
          to: { backgroundPosition: "0 0" },
        },
        // Pandi, the guide (src/guide/style.ts).
        guide_bob: { "50%": { transform: "translateY(-4px) rotate(-3deg)" } },
        guide_cheer: {
          from: { transform: "translateY(0) rotate(-6deg) scale(1)" },
          to: { transform: "translateY(-24px) rotate(6deg) scale(1.08)" },
        },
        guide_tilt: { from: { transform: "rotate(-8deg)" }, to: { transform: "rotate(8deg)" } },
        guide_pop: { from: { transform: "scale(0.6)", opacity: "0" } },
        guide_peek: { from: { transform: "translateY(100%)" } },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        wiggle: "wiggle 0.5s ease-in-out infinite",
        "bounce-soft": "bounce_soft 2s ease-in-out infinite",
        shake: "shake 0.4s ease-in-out",
        cheer: "cheer 1s ease-out forwards",
        "cheer-fade": "cheer_fade 1s ease-out forwards",
        shine: "shine 3s linear infinite",
        "guide-bob": "guide_bob 2.4s ease-in-out infinite",
        "guide-cheer": "guide_cheer 0.7s ease-in-out infinite alternate",
        "guide-tilt": "guide_tilt 1.2s ease-in-out infinite alternate",
        "guide-pop": "guide_pop 0.35s ease-out both",
        "guide-peek": "guide_peek 0.4s ease-out both",
      },
    },
  },
  plugins: [animate],
} satisfies Config;
