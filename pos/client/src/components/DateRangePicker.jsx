import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { CalendarDays } from 'lucide-react';

const PRESETS = [
  { key: 'today', label: 'Today', days: 0 },
  { key: '7d', label: '7 days', days: 6 },
  { key: '30d', label: '30 days', days: 29 }
];

export function rangeForPreset(key) {
  const preset = PRESETS.find((item) => item.key === key) || PRESETS[2];
  const to = dayjs().format('YYYY-MM-DD');
  const from = dayjs().subtract(preset.days, 'day').format('YYYY-MM-DD');
  return { from, to, from_time: '', to_time: '', preset: preset.key, label: preset.label };
}

export default function DateRangePicker({ value, onChange }) {
  const initial = value || rangeForPreset('30d');
  const [preset, setPreset] = useState(initial.preset || 'custom');
  const [from, setFrom] = useState(initial.from || '');
  const [to, setTo] = useState(initial.to || '');
  const [fromTime, setFromTime] = useState(initial.from_time || '');
  const [toTime, setToTime] = useState(initial.to_time || '');

  useEffect(() => {
    if (!value) return;
    setPreset(value.preset || 'custom');
    setFrom(value.from || '');
    setTo(value.to || '');
    setFromTime(value.from_time || '');
    setToTime(value.to_time || '');
  }, [value?.from, value?.to, value?.from_time, value?.to_time, value?.preset]);

  const choosePreset = (key) => {
    const next = rangeForPreset(key);
    setPreset(key);
    setFrom(next.from);
    setTo(next.to);
    setFromTime('');
    setToTime('');
    onChange(next);
  };

  const applyCustom = () => {
    if (from && to) {
      const start = fromTime ? dayjs(`${from}T${fromTime}`) : dayjs(from).startOf('day');
      const end = toTime ? dayjs(`${to}T${toTime}`) : dayjs(to).endOf('day');
      if (start.isAfter(end)) return;
    }
    onChange({ from, to, from_time: fromTime, to_time: toTime, preset: 'custom', label: 'Custom' });
  };

  return (
    <div className="date-range">
      <div className="date-presets">
        {PRESETS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`chip ${preset === item.key ? 'chip-active' : ''}`}
            onClick={() => choosePreset(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="date-inputs">
        <CalendarDays size={16} />
        <input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPreset('custom'); }} aria-label="From date" />
        <input type="time" value={fromTime} onChange={(event) => { setFromTime(event.target.value); setPreset('custom'); }} aria-label="From time" className="time-input" />
        <span className="date-arrow">→</span>
        <input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPreset('custom'); }} aria-label="To date" />
        <input type="time" value={toTime} onChange={(event) => { setToTime(event.target.value); setPreset('custom'); }} aria-label="To time" className="time-input" />
        <button type="button" className="btn btn-ghost btn-sm" onClick={applyCustom}>Apply</button>
      </div>
    </div>
  );
}
