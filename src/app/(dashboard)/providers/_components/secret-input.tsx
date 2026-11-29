"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

export function SecretInput(
  props: Omit<React.ComponentProps<typeof InputGroupInput>, "type">,
) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOffIcon : EyeIcon;

  return (
    <InputGroup>
      <InputGroupInput
        {...props}
        type={visible ? "text" : "password"}
        autoComplete="off"
        spellCheck={false}
        data-1p-ignore
        data-lpignore="true"
        className="font-mono"
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          className="cursor-pointer"
          aria-label={visible ? "Hide value" : "Show value"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          <Icon strokeWidth={1.75} />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
