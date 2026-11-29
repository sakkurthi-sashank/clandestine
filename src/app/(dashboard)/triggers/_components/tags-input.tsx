"use client";

import { XIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

const SEPARATORS = /[,\n]+/;
const MAX_VALUES = 20;
const MAX_LENGTH = 200;

export function TagsInput({
  id,
  value,
  onChange,
  placeholder,
  disabled,
  invalid,
  className,
  "aria-label": ariaLabel,
}: {
  id: string;
  value: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState("");

  const commit = (text: string) => {
    const next = [...value];
    for (const entry of text.split(SEPARATORS)) {
      const trimmed = entry.trim().slice(0, MAX_LENGTH);
      const seen = next.some(
        (item) => item.toLowerCase() === trimmed.toLowerCase(),
      );
      if (trimmed && !seen) next.push(trimmed);
    }
    if (next.length > value.length) onChange(next.slice(0, MAX_VALUES));
    setDraft("");
  };

  const remove = (entry: string) =>
    onChange(value.filter((item) => item !== entry));

  return (
    <div
      className={cn(
        "border-input dark:bg-input/30 focus-within:border-ring focus-within:ring-ring/50 flex min-h-8 w-full min-w-0 cursor-text flex-wrap items-center gap-1 rounded-md border bg-transparent px-1.5 py-1 text-sm shadow-xs transition-[color,box-shadow] focus-within:ring-3",
        invalid &&
          "border-destructive ring-destructive/20 dark:ring-destructive/40 ring-3",
        disabled && "pointer-events-none opacity-50",
        className,
      )}
      onClick={() => document.getElementById(id)?.focus()}
    >
      {value.map((entry) => (
        <span
          key={entry}
          className="bg-muted text-foreground inline-flex h-6 max-w-full items-center gap-1 rounded-md pr-1 pl-2 text-xs font-medium"
        >
          <span className="truncate">{entry}</span>
          <button
            type="button"
            disabled={disabled}
            aria-label={`Remove ${entry}`}
            className="hover:bg-foreground/10 focus-visible:ring-ring/50 flex size-4 cursor-pointer items-center justify-center rounded-sm outline-none focus-visible:ring-2"
            onClick={(event) => {
              event.stopPropagation();
              remove(entry);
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
        autoComplete="off"
        aria-label={ariaLabel}
        aria-invalid={invalid}
        maxLength={MAX_LENGTH}
        placeholder={value.length === 0 ? placeholder : ""}
        className="placeholder:text-muted-foreground h-6 min-w-24 flex-1 bg-transparent px-1 outline-none"
        onChange={(event) => {
          const text = event.target.value;
          if (SEPARATORS.test(text)) commit(text);
          else setDraft(text);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter" && draft.trim()) {
            event.preventDefault();
            commit(draft);
          }
          if (event.key === "Backspace" && !draft && value.length > 0) {
            remove(value[value.length - 1]!);
          }
        }}
        onPaste={(event) => {
          const text = event.clipboardData.getData("text");
          if (!SEPARATORS.test(text)) return;
          event.preventDefault();
          commit(`${draft}${text}`);
        }}
        onBlur={() => commit(draft)}
      />
    </div>
  );
}
