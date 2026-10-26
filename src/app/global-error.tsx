"use client";

import { fontClassName } from "@/lib/fonts";
import ErrorPage from "./error";

import "../styles/globals.css";

export default function GlobalError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className={fontClassName}>
      <body>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
