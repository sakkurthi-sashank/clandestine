import * as React from "react";

export function useModKey() {
  const [modKey, setModKey] = React.useState("⌘");

  React.useEffect(() => {
    if (!/Mac|iPhone|iPad/.test(navigator.userAgent)) setModKey("Ctrl ");
  }, []);

  return modKey;
}
