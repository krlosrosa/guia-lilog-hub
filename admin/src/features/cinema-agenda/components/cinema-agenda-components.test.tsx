/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AgendaStatusBadge } from '~/features/cinema-agenda/components/agenda-status-badge';
import { CollectionQuotaBadge } from '~/features/cinema-agenda/components/collection-quota-badge';
import { WeekNavigator } from '~/features/cinema-agenda/components/week-navigator';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/agenda-cinema',
  useSearchParams: () => new URLSearchParams('cidade=city-1&semana=2026-08-11'),
}));

describe('AgendaStatusBadge', () => {
  it('renders distinguishable labels for each status', () => {
    render(
      <div>
        <AgendaStatusBadge status="DRAFT" />
        <AgendaStatusBadge status="FINALIZED" />
        <AgendaStatusBadge status="NONE" />
      </div>,
    );

    expect(screen.getByText('Rascunho')).toBeInTheDocument();
    expect(screen.getByText('Finalizada')).toBeInTheDocument();
    expect(screen.getByText('Sem agenda')).toBeInTheDocument();
  });
});

describe('CollectionQuotaBadge', () => {
  it('announces usage with role=status', () => {
    render(<CollectionQuotaBadge used={3} limit={10} />);

    expect(
      screen.getByRole('status', {
        name: 'Coletas usadas: 3 de 10 neste mês',
      }),
    ).toBeInTheDocument();
  });

  it('shows limit reached variant', () => {
    render(<CollectionQuotaBadge used={10} limit={10} />);

    expect(screen.getByText('Limite atingido')).toBeInTheDocument();
  });
});

describe('WeekNavigator', () => {
  it('updates URL when navigating weeks', async () => {
    const user = userEvent.setup();
    render(<WeekNavigator weekStart="2026-08-11" cityId="city-1" />);

    await user.click(screen.getByRole('button', { name: 'Próxima semana' }));

    expect(pushMock).toHaveBeenCalledWith(
      '/agenda-cinema?cidade=city-1&semana=2026-08-18',
    );
  });

  it('jumps to the week that contains the selected date', () => {
    render(<WeekNavigator weekStart="2026-08-11" cityId="city-1" />);

    const dateInput = screen.getByLabelText(
      /Selecionar semana da agenda/i,
    );
    fireEvent.change(dateInput, { target: { value: '2026-08-20' } });

    expect(pushMock).toHaveBeenCalledWith(
      '/agenda-cinema?cidade=city-1&semana=2026-08-18',
    );
  });
});
