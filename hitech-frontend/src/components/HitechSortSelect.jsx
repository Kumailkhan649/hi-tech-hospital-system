import { HITECH_SORT_OPTIONS } from '../utils/hitech-sort.js';
export default function HitechSortSelect({ value, onChange, id = 'hitech-sort', className = '' }) {
  return (
    <label className={`hitech-sort-control ${className}`.trim()} htmlFor={id}>
      <span>Sort results</span>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {HITECH_SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}
