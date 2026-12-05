"use client";

/** A select that submits its enclosing form as soon as a value is chosen. */
export function AutoSubmitSelect({
  name,
  defaultValue,
  values,
  label,
  width = 132,
}: {
  name: string;
  defaultValue: string;
  values: { value: string; label: string }[];
  label: string;
  width?: number;
}) {
  return (
    <select
      className="select"
      name={name}
      defaultValue={defaultValue}
      aria-label={label}
      style={{ width, minHeight: 30, height: 30, padding: "2px 26px 2px 8px", fontSize: 13 }}
      onChange={(event) => event.currentTarget.form?.requestSubmit()}
    >
      {values.map((value) => (
        <option key={value.value} value={value.value}>
          {value.label}
        </option>
      ))}
    </select>
  );
}
