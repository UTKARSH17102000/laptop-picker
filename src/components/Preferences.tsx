import type { UseCase } from '../types';
import { inr, USE_CASES } from '../lib/scoring';

const QUICK_BUDGETS = [30000, 45000, 60000, 75000, 100000];

interface Props {
  budget: number;
  onBudget: (n: number) => void;
  useCase: UseCase;
  onUseCase: (u: UseCase) => void;
  needsWindows: boolean;
  onNeedsWindows: (v: boolean) => void;
}

export function Preferences({ budget, onBudget, useCase, onUseCase, needsWindows, onNeedsWindows }: Props) {
  return (
    <section className="prefs" aria-label="Your needs">
      <fieldset>
        <legend>
          <span className="step">1</span> What's the most you want to spend?
        </legend>
        <div className="budget-value">{inr(budget)}</div>
        <input
          type="range"
          min={20000}
          max={100000}
          step={1000}
          value={budget}
          onChange={(e) => onBudget(Number(e.target.value))}
          aria-label="Maximum budget in rupees"
        />
        <div className="chips">
          {QUICK_BUDGETS.map((b) => (
            <button
              key={b}
              className={`chip ${budget === b ? 'on' : ''}`}
              aria-pressed={budget === b}
              onClick={() => onBudget(b)}
            >
              {b >= 100000 ? '₹1 lakh' : `₹${b / 1000}k`}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>
          <span className="step">2</span> What will you mostly use it for?
        </legend>
        <div className="uses" role="radiogroup">
          {USE_CASES.map((u) => (
            <button
              key={u.id}
              role="radio"
              aria-checked={useCase === u.id}
              className={`use ${useCase === u.id ? 'on' : ''}`}
              onClick={() => onUseCase(u.id)}
            >
              <span className="use-icon" aria-hidden>{u.icon}</span>
              <span className="use-label">{u.label}</span>
              <span className="use-hint">{u.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <label className="toggle">
        <input type="checkbox" checked={needsWindows} onChange={(e) => onNeedsWindows(e.target.checked)} />
        <span>
          <b>I need Windows apps</b>
          <small>e.g. desktop MS Office, college or work software. Hides ChromeOS, Mac and no-OS laptops.</small>
        </span>
      </label>
    </section>
  );
}
