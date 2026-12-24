import React, { useState, useEffect } from 'react';
import { Sun, Sunset, Moon, Clock, Sparkles } from 'lucide-react';

const DAILY_QUOTES = [
  'Small consistent steps every day build unstoppable teams.',
  'Excellence is not an act, it is a daily habit of ownership.',
  'Clarity in today’s tasks creates confidence for tomorrow’s goals.',
  'Great teams don’t just track hours — they celebrate real outcomes.',
  'Progress over perfection: finish one meaningful task at a time.',
  'Your dedication today shapes the success of every branch tomorrow.',
  'Focus on what matters most, and let quality speak for itself.',
  'Every completed task is a promise kept to your team and customers.',
  'Stay curious, stay accountable, and lift the people around you.',
  'Momentum begins the moment you start your first task with purpose.',
  'Strong execution turns ambitious plans into everyday reality.',
  'A positive mindset is the best multiplier for team productivity.',
  'Measure your day by the value you delivered, not the clock.',
  'Consistency beats intensity when building something built to last.',
];

function getGreetingInfo(hour) {
  if (hour >= 5 && hour < 12) {
    return { text: 'Good Morning', Icon: Sun, iconColor: 'text-amber-500' };
  }
  if (hour >= 12 && hour < 17) {
    return { text: 'Good Afternoon', Icon: Sun, iconColor: 'text-orange-500' };
  }
  if (hour >= 17 && hour < 21) {
    return { text: 'Good Evening', Icon: Sunset, iconColor: 'text-rose-500' };
  }
  return { text: 'Good Night', Icon: Moon, iconColor: 'text-indigo-500' };
}

export function LiveGreetingBanner({ name = 'User' }) {
  const [now, setNow] = useState(() => new Date());
  const [quoteIdx] = useState(() => {
    const stored = Number(localStorage.getItem('nexashift_quote_idx'));
    return Number.isFinite(stored) && stored >= 0 ? stored : 0;
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { text: greeting, Icon: GreetIcon, iconColor } = getGreetingInfo(now.getHours());
  const dailyQuote = DAILY_QUOTES[quoteIdx % DAILY_QUOTES.length];

  const liveTime = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const liveDate = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="mb-6 rounded-2xl border border-pink-200/80 bg-gradient-to-r from-pink-50 via-rose-50/90 to-white px-5 py-4 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <GreetIcon className={`h-5 w-5 shrink-0 ${iconColor}`} />
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900 truncate">
              {greeting}, {name}!
            </h2>
          </div>
          <p className="flex items-start gap-1.5 text-xs font-medium italic text-rose-800/90">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-500" />
            <span>&ldquo;{dailyQuote}&rdquo;</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 rounded-xl border border-pink-200 bg-white/90 px-4 py-2.5 shadow-sm">
          <Clock className="h-4 w-4 text-pink-600 shrink-0" />
          <div className="text-right leading-tight">
            <div className="font-mono text-sm font-extrabold text-slate-900">{liveTime}</div>
            <div className="text-[11px] font-medium text-slate-500">{liveDate}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
