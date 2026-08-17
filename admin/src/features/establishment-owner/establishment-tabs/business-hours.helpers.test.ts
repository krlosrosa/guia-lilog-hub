import { describe, expect, it } from 'vitest';

import {
  BUSINESS_HOURS_DAYS,
  createDefaultBusinessHoursEditorState,
  parseBusinessHoursToEditorState,
  serializeBusinessHoursEditorState,
  validateBusinessHoursEditorState,
} from './business-hours.helpers';

describe('business-hours.helpers', () => {
  it('creates default editor state with sunday closed', () => {
    const state = createDefaultBusinessHoursEditorState();
    expect(state.sunday.isOpen).toBe(false);
    expect(state.monday.isOpen).toBe(true);
  });

  it('parses closed days from API payload', () => {
    const state = parseBusinessHoursToEditorState({
      sunday: { closed: true },
      monday: { intervals: [{ open: '08:00', close: '12:00' }] },
    });

    expect(state.sunday.isOpen).toBe(false);
    expect(state.monday.intervals[0]).toEqual({ open: '08:00', close: '12:00' });
  });

  it('serializes open and closed days', () => {
    const state = createDefaultBusinessHoursEditorState();
    state.monday.intervals = [
      { open: '07:00', close: '12:00' },
      { open: '14:00', close: '19:00' },
    ];
    state.sunday.isOpen = false;

    expect(serializeBusinessHoursEditorState(state)).toEqual({
      monday: {
        intervals: [
          { open: '07:00', close: '12:00' },
          { open: '14:00', close: '19:00' },
        ],
      },
      tuesday: { intervals: [{ open: '09:00', close: '18:00' }] },
      wednesday: { intervals: [{ open: '09:00', close: '18:00' }] },
      thursday: { intervals: [{ open: '09:00', close: '18:00' }] },
      friday: { intervals: [{ open: '09:00', close: '18:00' }] },
      saturday: { intervals: [{ open: '09:00', close: '18:00' }] },
      sunday: { closed: true },
    });
  });

  it('rejects overlapping intervals', () => {
    const state = createDefaultBusinessHoursEditorState();
    state.monday.intervals = [
      { open: '08:00', close: '14:00' },
      { open: '13:00', close: '18:00' },
    ];

    expect(validateBusinessHoursEditorState(state)).toMatch(/sobrepostos/i);
  });

  it('accepts valid multi-interval day', () => {
    const state = createDefaultBusinessHoursEditorState();
    state.monday.intervals = [
      { open: '08:00', close: '12:00' },
      { open: '14:00', close: '18:00' },
    ];

    expect(validateBusinessHoursEditorState(state)).toBeNull();
  });

  it('covers every weekday key', () => {
    expect(BUSINESS_HOURS_DAYS).toHaveLength(7);
  });
});
