'use client';

import {
  BUSINESS_HOURS_DAY_LABELS,
  type BusinessHoursEditorState,
} from '~/features/establishment-owner/establishment-tabs/business-hours.helpers';

type HoursSuggestionPreviewProps = {
  value: BusinessHoursEditorState;
};

export function HoursSuggestionPreview({ value }: HoursSuggestionPreviewProps) {
  return (
    <div
      className="space-y-2 rounded-lg border border-border bg-muted/30 p-4 text-sm"
      data-testid="ai-hours-preview"
    >
      {Object.entries(BUSINESS_HOURS_DAY_LABELS).map(([dayKey, label]) => {
        const dayState = value[dayKey as keyof typeof BUSINESS_HOURS_DAY_LABELS];
        return (
          <div key={dayKey} className="flex flex-wrap gap-2">
            <span className="min-w-20 font-medium text-foreground">{label}</span>
            <span className="text-muted-foreground">
              {!dayState.isOpen
                ? 'Fechado'
                : dayState.intervals
                    .map((interval) => `${interval.open} – ${interval.close}`)
                    .join(', ')}
            </span>
          </div>
        );
      })}
    </div>
  );
}
