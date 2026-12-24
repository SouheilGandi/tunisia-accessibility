import { Search } from "lucide-react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { SearchQueryInput } from "./search-query-input";

/**
 * The design's search field: a mist box with a search icon. A plain GET
 * form, so it works without JavaScript; Enter submits.
 */
export function SearchField({
  action,
  id,
  label,
  placeholder,
  outlined = false,
  prefill = false,
  inputProps,
  children,
  below,
}: {
  /** The page the query is sent to, as ?q=. */
  action: string;
  id: string;
  label: string;
  placeholder: string;
  /** White with an ink border, for use over the map. */
  outlined?: boolean;
  /** Fill in the current ?q= after the page loads. */
  prefill?: boolean;
  inputProps?: Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name" | "type" | "placeholder" | "className">;
  /** Shown after the field, such as a submit button. */
  children?: ReactNode;
  /** Part of the form, under the field, such as filters. */
  below?: ReactNode;
}) {
  const Input = prefill ? SearchQueryInput : "input";
  return (
    <form action={action} method="get" role="search">
      <div className="flex gap-2">
      <div className="relative flex min-w-0 flex-1 items-center">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <Search size={22} strokeWidth={2} aria-hidden="true" className="pointer-events-none absolute start-4 text-ink" />
        <Input
          {...inputProps}
          id={id}
          name="q"
          type="search"
          enterKeyHint="search"
          placeholder={placeholder}
          className={`h-13 w-full rounded ps-12.5 pe-4 text-body-l text-ink placeholder:text-muted ${
            outlined ? "border-[1.5px] border-ink bg-paper" : "bg-mist"
          }`}
        />
      </div>
      {children}
      </div>
      {below}
    </form>
  );
}
