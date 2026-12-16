import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../state/Theme';

/** Both icons stay mounted so the swap can rotate and fade instead of popping. */
export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label={dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
      title={dark ? 'Mode terang' : 'Mode gelap'}
    >
      <Sun size={18} aria-hidden className="theme-sun" />
      <Moon size={18} aria-hidden className="theme-moon" />
    </button>
  );
}
