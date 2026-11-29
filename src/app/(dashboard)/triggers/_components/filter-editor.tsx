"use client";

import { PlusIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TRIGGER_FIELDS,
  TRIGGER_OPERATORS,
  type TriggerFieldId,
  type TriggerFilter,
  type TriggerOperator,
  getField,
  operatorsFor,
} from "@/lib/triggers";
import { cn } from "@/lib/utils";

import { TagsInput } from "./tags-input";

export function emptyFilter(field: TriggerFieldId): TriggerFilter {
  const { kind, options } = getField(field);
  const [op = "is"] = operatorsFor(field);
  if (kind === "boolean") return { field, op, values: ["true"] };
  if (kind === "choice") return { field, op, values: [options?.[0] ?? ""] };
  return { field, op, values: [] };
}

function FilterValue({
  id,
  filter,
  disabled,
  invalid,
  onChange,
}: {
  id: string;
  filter: TriggerFilter;
  disabled: boolean;
  invalid: boolean;
  onChange: (values: string[]) => void;
}) {
  const field = getField(filter.field);

  if (field.kind === "boolean" || field.kind === "choice") {
    const options =
      field.kind === "boolean"
        ? [
            { value: "true", label: "Yes" },
            { value: "false", label: "No" },
          ]
        : (field.options ?? []).map((value) => ({ value, label: value }));

    return (
      <Select
        value={filter.values[0]}
        disabled={disabled}
        onValueChange={(value) => onChange([value])}
      >
        <SelectTrigger
          id={id}
          size="sm"
          className="w-full cursor-pointer"
          aria-label={`${TRIGGER_FIELDS[filter.field].label} value`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <TagsInput
      id={id}
      value={filter.values}
      disabled={disabled}
      invalid={invalid}
      placeholder={field.placeholder}
      aria-label={`${TRIGGER_FIELDS[filter.field].label} values`}
      onChange={onChange}
    />
  );
}

export function FilterEditor({
  id,
  fields,
  value,
  onChange,
  disabled,
  invalidRows = [],
}: {
  id: string;
  fields: readonly TriggerFieldId[];
  value: TriggerFilter[];
  onChange: (filters: TriggerFilter[]) => void;
  disabled: boolean;
  invalidRows?: number[];
}) {
  const update = (index: number, filter: TriggerFilter) =>
    onChange(value.map((item, i) => (i === index ? filter : item)));
  const unused = fields.filter(
    (field) => !value.some((filter) => filter.field === field),
  );

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-col gap-2">
          {value.map((filter, index) => {
            const operators = operatorsFor(filter.field);
            const kind = TRIGGER_FIELDS[filter.field].kind;

            return (
              <li
                key={`${filter.field}-${index}`}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2rem] items-start gap-2 sm:grid-cols-[14rem_9rem_minmax(0,1fr)_2rem]"
              >
                <Select
                  value={filter.field}
                  disabled={disabled}
                  onValueChange={(field) =>
                    update(index, emptyFilter(field as TriggerFieldId))
                  }
                >
                  <SelectTrigger
                    size="sm"
                    className="w-full cursor-pointer"
                    aria-label="Field"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {fields.map((field) => (
                      <SelectItem
                        key={field}
                        value={field}
                        disabled={
                          field !== filter.field &&
                          value.some((item) => item.field === field)
                        }
                      >
                        {TRIGGER_FIELDS[field].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {kind === "boolean" ? (
                  <FilterValue
                    id={`${id}-${index}`}
                    filter={filter}
                    disabled={disabled}
                    invalid={false}
                    onChange={(values) => update(index, { ...filter, values })}
                  />
                ) : (
                  <Select
                    value={filter.op}
                    disabled={disabled || operators.length === 1}
                    onValueChange={(op) =>
                      update(index, { ...filter, op: op as TriggerOperator })
                    }
                  >
                    <SelectTrigger
                      size="sm"
                      className="w-full cursor-pointer"
                      aria-label="Condition"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {operators.map((op) => (
                        <SelectItem key={op} value={op}>
                          {TRIGGER_OPERATORS[op].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="col-start-3 row-start-1 cursor-pointer sm:col-start-4"
                  aria-label={`Remove ${TRIGGER_FIELDS[filter.field].label} condition`}
                  disabled={disabled}
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                >
                  <XIcon strokeWidth={1.75} />
                </Button>
                <div
                  className={cn(
                    "col-span-2 sm:col-span-1 sm:col-start-3 sm:row-start-1",
                    kind === "boolean" && "hidden",
                  )}
                >
                  {kind !== "boolean" && (
                    <FilterValue
                      id={`${id}-${index}`}
                      filter={filter}
                      disabled={disabled}
                      invalid={invalidRows.includes(index)}
                      onChange={(values) =>
                        update(index, { ...filter, values })
                      }
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {unused[0] && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground cursor-pointer self-start"
          disabled={disabled}
          onClick={() => onChange([...value, emptyFilter(unused[0]!)])}
        >
          <PlusIcon strokeWidth={1.75} />
          Add condition
        </Button>
      )}
    </div>
  );
}
