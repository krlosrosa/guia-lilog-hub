import { BusinessHoursValue } from '~/modules/establishments/domain/business-hours.vo';

describe('BusinessHoursValue', () => {
  it('accepts closed days and valid intervals', () => {
    const value = BusinessHoursValue.create({
      monday: { closed: true },
      tuesday: {
        intervals: [
          { open: '09:00', close: '12:00' },
          { open: '13:00', close: '18:00' },
        ],
      },
    });

    expect(value.toPlain()).toEqual({
      monday: { closed: true },
      tuesday: {
        intervals: [
          { open: '09:00', close: '12:00' },
          { open: '13:00', close: '18:00' },
        ],
      },
    });
  });

  it('accepts empty business hours', () => {
    expect(BusinessHoursValue.create(null).toPlain()).toEqual({});
  });

  it.each([
    {
      label: 'open equal to close',
      value: { monday: { intervals: [{ open: '09:00', close: '09:00' }] } },
    },
    {
      label: 'open after close',
      value: { monday: { intervals: [{ open: '18:00', close: '09:00' }] } },
    },
    {
      label: 'invalid time format',
      value: { monday: { intervals: [{ open: '9:00', close: '18:00' }] } },
    },
    {
      label: 'overlapping intervals',
      value: {
        monday: {
          intervals: [
            { open: '09:00', close: '12:00' },
            { open: '11:00', close: '13:00' },
          ],
        },
      },
    },
    {
      label: 'empty intervals array',
      value: { monday: { intervals: [] } },
    },
  ])('rejects invalid business hours: $label', ({ value }) => {
    expect(() => BusinessHoursValue.create(value)).toThrow();
  });
});
