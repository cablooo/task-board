import type { Priority } from '@shared/types';
import { Flame, SignalHigh, SignalLow, SignalMedium } from 'lucide-react';

export const PRIORITY_META: Record<Priority, { label: string; icon: typeof Flame; className: string }> = {
  low: { label: 'Low', icon: SignalLow, className: 'text-muted' },
  medium: { label: 'Medium', icon: SignalMedium, className: 'text-ink-soft' },
  high: { label: 'High', icon: SignalHigh, className: 'text-[#d9480f]' },
  urgent: { label: 'Urgent', icon: Flame, className: 'text-[#e03131]' },
};

