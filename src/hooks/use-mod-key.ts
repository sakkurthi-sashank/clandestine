import * as React from "react";

function subscribe() {
  return () => undefined;
}

export function useModKey() {
  return React.useSyncExternalStore(
    subscribe,
    () => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl "),
    () => "⌘",
  );
}
