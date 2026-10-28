"use client";

import { ChevronDownIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_DETAILS, type WorkspaceRole } from "@/lib/workspace";
import { cn } from "@/lib/utils";

export function RolePicker({
  id,
  value,
  roles,
  onChange,
  disabled,
  className,
  "aria-label": ariaLabel,
}: {
  id?: string;
  value: WorkspaceRole;
  roles: WorkspaceRole[];
  onChange: (role: WorkspaceRole) => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn("w-24 justify-between font-normal", className)}
        >
          {ROLE_DETAILS[value].label}
          <ChevronDownIcon className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(role) => onChange(role as WorkspaceRole)}
        >
          {roles.map((role) => (
            <DropdownMenuRadioItem
              key={role}
              value={role}
              className="cursor-pointer items-start py-2"
            >
              <span className="flex flex-col gap-0.5">
                <span className="font-medium">{ROLE_DETAILS[role].label}</span>
                <span className="text-muted-foreground text-xs leading-snug">
                  {ROLE_DETAILS[role].description}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
