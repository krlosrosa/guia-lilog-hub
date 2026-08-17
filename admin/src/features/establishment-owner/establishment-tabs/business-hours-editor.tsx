'use client';

import { Plus, Trash2 } from 'lucide-react';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  BUSINESS_HOURS_DAYS,
  BUSINESS_HOURS_DAY_LABELS,
  type BusinessHoursDayKey,
  type BusinessHoursEditorState,
} from '~/features/establishment-owner/establishment-tabs/business-hours.helpers';

type BusinessHoursEditorProps = {
  value: BusinessHoursEditorState;
  onChange: (next: BusinessHoursEditorState) => void;
  disabled?: boolean;
};

function updateDay(
  state: BusinessHoursEditorState,
  day: BusinessHoursDayKey,
  patch: Partial<BusinessHoursEditorState[BusinessHoursDayKey]>,
): BusinessHoursEditorState {
  return {
    ...state,
    [day]: {
      ...state[day],
      ...patch,
    },
  };
}

export function BusinessHoursEditor({
  value,
  onChange,
  disabled = false,
}: BusinessHoursEditorProps) {
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
      {BUSINESS_HOURS_DAYS.map((day) => {
        const dayState = value[day];
        const dayLabel = BUSINESS_HOURS_DAY_LABELS[day];
        const openCheckboxId = `hours-open-${day}`;

        return (
          <div
            key={day}
            className="flex flex-wrap items-center gap-3 bg-background px-4 py-3"
          >
            <div className="flex w-28 shrink-0 items-center gap-2">
              <input
                id={openCheckboxId}
                type="checkbox"
                className="h-4 w-4 rounded border-input text-primary focus-visible:ring-2 focus-visible:ring-ring"
                checked={dayState.isOpen}
                disabled={disabled}
                onChange={(event) => {
                  onChange(
                    updateDay(value, day, {
                      isOpen: event.target.checked,
                    }),
                  );
                }}
              />
              <Label htmlFor={openCheckboxId} className="text-sm font-medium">
                {dayLabel}
              </Label>
            </div>

            {!dayState.isOpen ? (
              <span className="text-sm italic text-muted-foreground">Fechado</span>
            ) : (
              <div className="flex flex-1 flex-wrap items-center gap-2">
                {dayState.intervals.map((interval, index) => (
                  <div
                    key={`${day}-${index}`}
                    className="flex flex-wrap items-center gap-2"
                  >
                    {index > 0 ? (
                      <span className="text-xs text-muted-foreground">e</span>
                    ) : null}
                    <Input
                      type="time"
                      aria-label={`${dayLabel} abertura ${index + 1}`}
                      value={interval.open}
                      disabled={disabled}
                      className="h-9 w-[7.5rem]"
                      onChange={(event) => {
                        const intervals = dayState.intervals.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, open: event.target.value }
                            : item,
                        );
                        onChange(updateDay(value, day, { intervals }));
                      }}
                    />
                    <span className="text-sm text-muted-foreground">às</span>
                    <Input
                      type="time"
                      aria-label={`${dayLabel} fechamento ${index + 1}`}
                      value={interval.close}
                      disabled={disabled}
                      className="h-9 w-[7.5rem]"
                      onChange={(event) => {
                        const intervals = dayState.intervals.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, close: event.target.value }
                            : item,
                        );
                        onChange(updateDay(value, day, { intervals }));
                      }}
                    />
                    {dayState.intervals.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Remover intervalo ${index + 1} de ${dayLabel}`}
                        disabled={disabled}
                        onClick={() => {
                          onChange(
                            updateDay(value, day, {
                              intervals: dayState.intervals.filter(
                                (_, itemIndex) => itemIndex !== index,
                              ),
                            }),
                          );
                        }}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1 px-2 text-xs"
                  disabled={disabled}
                  onClick={() => {
                    onChange(
                      updateDay(value, day, {
                        intervals: [
                          ...dayState.intervals,
                          { open: '14:00', close: '18:00' },
                        ],
                      }),
                    );
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Intervalo
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
