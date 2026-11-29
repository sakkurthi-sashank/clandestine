"use client";

import { XIcon } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { cn } from "@/lib/utils";

const emailSchema = z.email();
const SEPARATORS = /[\s,;]+/;

export function EmailTagsInput({
  id,
  value,
  onChange,
  onInvalid,
  disabled,
  invalid,
  errorEmails = [],
}: {
  id: string;
  value: string[];
  onChange: (emails: string[]) => void;
  onInvalid: (message: string | null) => void;
  disabled?: boolean;
  invalid?: boolean;
  errorEmails?: string[];
}) {
  const [draft, setDraft] = useState("");

  const commit = (text: string) => {
    const entries = text
      .split(SEPARATORS)
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean);
    if (entries.length === 0) return true;

    const valid = entries.filter(
      (entry) => emailSchema.safeParse(entry).success,
    );
    const rejected = entries.filter((entry) => !valid.includes(entry));

    onChange([...new Set([...value, ...valid])]);
    setDraft(rejected.join(" "));
    onInvalid(
      rejected.length > 0
        ? `${rejected[0]} isn't a valid email address.`
        : null,
    );
    return rejected.length === 0;
  };

  const remove = (email: string) =>
    onChange(value.filter((entry) => entry !== email));

  return (
    <div
      className={cn(
        "border-input dark:bg-input/30 focus-within:border-ring focus-within:ring-ring/50 flex min-h-20 w-full cursor-text flex-wrap content-start gap-1.5 rounded-md border bg-transparent p-2 text-sm shadow-xs transition-[color,box-shadow] focus-within:ring-3",
        invalid &&
          "border-destructive ring-destructive/20 dark:ring-destructive/40 ring-3",
        disabled && "pointer-events-none opacity-50",
      )}
      onClick={() => document.getElementById(id)?.focus()}
    >
      {value.map((email) => (
        <span
          key={email}
          className={cn(
            "bg-muted text-foreground inline-flex h-6 max-w-full items-center gap-1 rounded-md pr-1 pl-2 text-xs font-medium",
            errorEmails.includes(email) &&
              "bg-destructive/10 text-destructive dark:bg-destructive/20",
          )}
        >
          <span className="truncate">{email}</span>
          <button
            type="button"
            disabled={disabled}
            aria-label={`Remove ${email}`}
            className="hover:bg-foreground/10 flex size-4 cursor-pointer items-center justify-center rounded-sm"
            onClick={(event) => {
              event.stopPropagation();
              remove(email);
            }}
          >
            <XIcon className="size-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        disabled={disabled}
        type="text"
        inputMode="email"
        autoComplete="off"
        placeholder={
          value.length === 0 ? "name@company.com, another@company.com" : ""
        }
        aria-invalid={invalid}
        className="placeholder:text-muted-foreground h-6 min-w-40 flex-1 bg-transparent px-1 outline-none"
        onChange={(event) => {
          const text = event.target.value;
          if (SEPARATORS.test(text)) commit(text);
          else {
            setDraft(text);
            onInvalid(null);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && draft.trim()) {
            event.preventDefault();
            commit(draft);
          }
          if (event.key === "Backspace" && !draft && value.length > 0) {
            remove(value[value.length - 1]!);
          }
        }}
        onPaste={(event) => {
          event.preventDefault();
          commit(`${draft} ${event.clipboardData.getData("text")}`);
        }}
        onBlur={() => commit(draft)}
      />
    </div>
  );
}
