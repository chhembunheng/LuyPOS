"use client";

import { Children, isValidElement, useState, type ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type OptionProps = { value?: string | number; disabled?: boolean; lang?: string; children: ReactNode };
const emptyOption = "__luypos_empty_option__";

export function SelectOption({ value, disabled, lang, children }: OptionProps) {
  return <SelectItem value={String(value ?? children) || emptyOption} disabled={disabled} lang={lang}>{children}</SelectItem>;
}

export function FieldSelect({ children, value, defaultValue, onValueChange, name, required, disabled, className, "aria-label": label }: {
  children: ReactNode;
  value?: string | number;
  defaultValue?: string | number;
  onValueChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const options = Children.toArray(children).filter(isValidElement<OptionProps>);
  const placeholder = options.find(option => option.props.value === "");
  const hasEmptyChoice = Boolean(placeholder && !required && !placeholder.props.disabled);
  const firstOption = options.find(option => !option.props.disabled);
  const [uncontrolled, setUncontrolled] = useState(() => String(defaultValue ?? firstOption?.props.value ?? firstOption?.props.children ?? ""));
  const selected = String(value ?? uncontrolled);
  const selectableOptions = hasEmptyChoice ? options : options.filter(option => option !== placeholder);

  return <>
    {hasEmptyChoice && name && <input type="hidden" name={name} value={selected} disabled={disabled} />}
    <Select name={hasEmptyChoice ? undefined : name} value={hasEmptyChoice && selected === "" ? emptyOption : selected}
      required={required} disabled={disabled} onValueChange={next => {
        const selection = next === emptyOption ? "" : next;
        if (value === undefined) setUncontrolled(selection);
        onValueChange?.(selection);
      }}>
      <SelectTrigger className={cn("w-full min-w-28 data-[size=default]:h-10", className)} aria-label={label}>
        <SelectValue placeholder={placeholder?.props.children} />
      </SelectTrigger>
      <SelectContent>{selectableOptions}</SelectContent>
    </Select>
  </>;
}
