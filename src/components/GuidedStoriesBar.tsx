import { useState } from 'react';
import { ArrowRight, Compass, X } from 'lucide-react';
import {
  FIRST_RUN_WALKTHROUGH_STEPS,
  GUIDED_POLICY_STORIES,
  type GuidedPolicyStory,
} from '../data/guidedPresets';

const WALKTHROUGH_STORAGE_KEY = 'exergialab_walkthrough_dismissed_v1';

interface GuidedStoriesBarProps {
  activeStoryId: string | null;
  onApplyStory: (story: GuidedPolicyStory) => void;
}

export function GuidedStoriesBar({ activeStoryId, onApplyStory }: GuidedStoriesBarProps) {
  const [showWalkthrough, setShowWalkthrough] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WALKTHROUGH_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [stepIdx, setStepIdx] = useState(0);

  const dismissWalkthrough = () => {
    setShowWalkthrough(false);
    try {
      localStorage.setItem(WALKTHROUGH_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors in private browsing
    }
  };

  const currentStep = FIRST_RUN_WALKTHROUGH_STEPS[stepIdx];

  return (
    <section aria-label="Guided policy scenarios and interactive walkthrough" className="space-y-3">
      {/* Interactive First-Run Walkthrough Strip */}
      {showWalkthrough && currentStep && (
        <div className="bg-[#18181b] dark:bg-[#171719] text-[#f5f5f5] rounded-lg p-4 border border-black/30 dark:border-white/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#fca5a5]">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Guided Walkthrough · Step {stepIdx + 1} of {FIRST_RUN_WALKTHROUGH_STEPS.length}
              </span>
            </div>
            <div className="text-sm font-semibold text-white">{currentStep.title}</div>
            <p className="text-xs text-[#e4e4e7] leading-relaxed">{currentStep.body}</p>
            <p className="text-[11px] text-[#fde68a] font-mono">{currentStep.tip}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="px-2.5 py-1.5 text-xs font-medium text-[#e4e4e7] hover:text-white border border-white/25 rounded cursor-pointer"
              >
                Back
              </button>
            )}
            {stepIdx < FIRST_RUN_WALKTHROUGH_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => i + 1)}
                className="px-3 py-1.5 text-xs font-semibold bg-[#b91c1c] hover:bg-[#991b1b] text-white rounded cursor-pointer"
              >
                Next Tip
              </button>
            ) : (
              <button
                type="button"
                onClick={dismissWalkthrough}
                className="px-3 py-1.5 text-xs font-semibold bg-[#047857] hover:bg-[#065f46] text-white rounded cursor-pointer"
              >
                Got It
              </button>
            )}
            <button
              type="button"
              onClick={dismissWalkthrough}
              aria-label="Dismiss walkthrough"
              className="p-1.5 text-[#d4d4d8] hover:text-white rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Curated One-Click Policy Stories */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Curated Policy Scenarios (One-Click Presets)
            </h2>
          </div>
          {!showWalkthrough && (
            <button
              type="button"
              onClick={() => {
                setStepIdx(0);
                setShowWalkthrough(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quick Tour</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {GUIDED_POLICY_STORIES.map((story) => {
            const isActive = activeStoryId === story.id;
            return (
              <button
                key={story.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onApplyStory(story)}
                className={`group text-left p-3 rounded-md border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                  isActive
                    ? 'bg-blue-50/70 border-blue-600'
                    : 'bg-slate-50/60 border-slate-200 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-950 leading-snug">
                    {story.title}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{story.subtitle}</p>
                </div>
                <div className="flex items-center justify-between text-[11px] font-medium text-blue-700 pt-1">
                  <span>
                    Focus: {story.focusIso}
                    {story.compareIso ? ` vs ${story.compareIso}` : ''}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
