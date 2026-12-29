import { useEffect, useState } from 'react';

type Op = '+' | '-' | '*' | '/' | null;

export function CalculatorApp() {
  const [display, setDisplay] = useState('0');
  const [stored, setStored] = useState<number | null>(null);
  const [op, setOp] = useState<Op>(null);
  const [freshInput, setFreshInput] = useState(true);

  const compute = (a: number, b: number, operator: Op): number => {
    switch (operator) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        return b === 0 ? Number.NaN : a / b;
      default:
        return b;
    }
  };

  const formatNum = (n: number): string => {
    if (!Number.isFinite(n)) return 'Error';
    const rounded = Math.round(n * 1e10) / 1e10;
    return String(rounded).slice(0, 14);
  };

  const inputDigit = (digit: string) => {
    if (display === 'Error' || freshInput) {
      setDisplay(digit === '.' ? '0.' : digit);
      setFreshInput(false);
      return;
    }
    if (digit === '.' && display.includes('.')) return;
    if (display.length >= 14) return;
    setDisplay(display === '0' && digit !== '.' ? digit : display + digit);
  };

  const pressOp = (nextOp: Op) => {
    const current = Number.parseFloat(display);
    if (Number.isNaN(current)) return;
    if (stored !== null && op && !freshInput) {
      const result = compute(stored, current, op);
      setDisplay(formatNum(result));
      setStored(Number.isFinite(result) ? result : null);
    } else {
      setStored(current);
    }
    setOp(nextOp);
    setFreshInput(true);
  };

  const pressEquals = () => {
    if (stored === null || !op) return;
    const current = Number.parseFloat(display);
    const result = compute(stored, current, op);
    setDisplay(formatNum(result));
    setStored(null);
    setOp(null);
    setFreshInput(true);
  };

  const pressClear = () => {
    setDisplay('0');
    setStored(null);
    setOp(null);
    setFreshInput(true);
  };

  const pressToggleSign = () => {
    const num = Number.parseFloat(display);
    if (Number.isNaN(num) || num === 0) return;
    setDisplay(formatNum(-num));
  };

  const pressPercent = () => {
    const num = Number.parseFloat(display);
    if (Number.isNaN(num)) return;
    setDisplay(formatNum(num / 100));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName?.toLowerCase() === 'input') return;
      if (/^[0-9.]$/.test(e.key)) inputDigit(e.key);
      else if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') pressOp(e.key as Op);
      else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        pressEquals();
      } else if (e.key.toLowerCase() === 'c' || e.key === 'Delete') pressClear();
      else if (e.key === 'Backspace') {
        setDisplay((d) => (d.length <= 1 || d === 'Error' ? '0' : d.slice(0, -1)));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [display, stored, op, freshInput]);

  const keys: { label: string; action: () => void; primary?: boolean; span2?: boolean }[] = [
    { label: 'C', action: pressClear },
    { label: '±', action: pressToggleSign },
    { label: '%', action: pressPercent },
    { label: '÷', action: () => pressOp('/') },
    { label: '7', action: () => inputDigit('7') },
    { label: '8', action: () => inputDigit('8') },
    { label: '9', action: () => inputDigit('9') },
    { label: '×', action: () => pressOp('*') },
    { label: '4', action: () => inputDigit('4') },
    { label: '5', action: () => inputDigit('5') },
    { label: '6', action: () => inputDigit('6') },
    { label: '−', action: () => pressOp('-') },
    { label: '1', action: () => inputDigit('1') },
    { label: '2', action: () => inputDigit('2') },
    { label: '3', action: () => inputDigit('3') },
    { label: '+', action: () => pressOp('+') },
    { label: '0', action: () => inputDigit('0'), span2: true },
    { label: '.', action: () => inputDigit('.') },
    { label: '=', action: pressEquals, primary: true },
  ];

  return (
    <div className="p-5 sm:p-7 max-w-md mx-auto space-y-4">
      <div className="rounded-xl border-2 border-[var(--ink-border)] bg-[var(--ink-surface)] px-5 py-5 text-right">
        <div className="text-xs font-mono text-[var(--ink-muted)] h-4">
          {stored !== null && op ? `${stored} ${op === '*' ? '×' : op === '/' ? '÷' : op}` : ''}
        </div>
        <div className="font-mono tabular-nums text-4xl sm:text-5xl font-bold tracking-tight overflow-x-auto">
          {display}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {keys.map((key) => (
          <button
            key={key.label}
            type="button"
            onClick={key.action}
            data-tv-focusable="true"
            className={`min-h-[58px] font-mono text-xl font-bold ${
              key.span2 ? 'col-span-2' : ''
            } ${key.primary ? 'ink-btn-primary' : 'ink-tile'}`}
          >
            {key.label}
          </button>
        ))}
      </div>
    </div>
  );
}
