"use client";

import { ThemeProvider } from "@/components/theme-provider";
import { fontClassName } from "@/lib/fonts";
import ErrorPage from "./error";

import "../styles/globals.css";

export default function GlobalError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className={fontClassName} suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <ErrorPage {...props} />
        </ThemeProvider>
      </body>
    </html>
  );
}
