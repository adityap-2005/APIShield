import { useRef } from "react";
import { Search, X } from "lucide-react";

export default function SearchField({ label, value, onChange }) {
  const input = useRef(null);

  const clear = () => {
    onChange("");
    input.current?.focus();
  };

  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
      <input ref={input} type="search" aria-label={label} placeholder={label} value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input min-h-10 pl-9 pr-10 text-sm [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" onClick={clear} aria-label={`Clear ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-gray-300 hover:bg-white/10">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
