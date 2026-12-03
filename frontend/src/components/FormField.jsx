// A labelled form input with an error message underneath.
import { cloneElement, isValidElement, useId } from 'react';

export default function FormField({ label, error, hint, children }) {
  const id = useId();
  const errorId = `${id}-error`;
  const input = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-invalid': error ? 'true' : undefined,
        'aria-describedby': error ? errorId : undefined,
        className: `${children.props.className || ''} ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : ''}`,
      })
    : children;

  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {input}
      {hint && !error && <p className="mt-1.5 text-xs text-[#6d7e8f]">{hint}</p>}
      {error && <p id={errorId} className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
