import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material';
import i18n from '@/i18n';
import { getDesignTokens } from '@/context/theme/theme';
import { FocusHoursMap } from '@/pages/Insights/components/FocusHoursMap/FocusHoursMap';
import { InsightsEmptyState } from '@/pages/Insights/components/InsightsEmptyState/InsightsEmptyState';
import { InsightsHeader } from '@/pages/Insights/components/InsightsHeader/InsightsHeader';

const themed = (ui: React.ReactElement) =>
  render(
    <ThemeProvider theme={createTheme(getDesignTokens('light'))}>
      {ui}
    </ThemeProvider>,
  );

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

describe('FocusHoursMap', () => {
  const cells = [
    { weekday: 0, hour: 9, minutes: 60 },
    { weekday: 0, hour: 10, minutes: 30 },
    { weekday: 2, hour: 16, minutes: 15 },
  ];

  it('a week shows the seven days, from 6:00 to 22:00', () => {
    themed(
      <FocusHoursMap
        cells={cells}
        filter="Weekly"
        weekday={0}
        goldenWindowStart={9}
      />,
    );
    expect(screen.getAllByRole('gridcell')).toHaveLength(7 * 17);
    expect(screen.getByText('Lun')).toBeInTheDocument();
    expect(screen.getByText('Dom')).toBeInTheDocument();
    expect(screen.getByText('Tu ventana dorada')).toBeInTheDocument();
  });

  it('the busiest hour is the darkest', () => {
    themed(
      <FocusHoursMap
        cells={cells}
        filter="Weekly"
        weekday={0}
        goldenWindowStart={9}
      />,
    );
    const levels = screen
      .getAllByRole('gridcell')
      .map((c) => Number(c.getAttribute('data-level')));
    expect(levels.filter((l) => l === 4)).toHaveLength(1);
    expect(levels.filter((l) => l > 0)).toHaveLength(3);
  });

  it('a day shows only its own row', () => {
    themed(
      <FocusHoursMap
        cells={cells}
        filter="Daily"
        weekday={2}
        goldenWindowStart={null}
      />,
    );
    expect(screen.getAllByRole('gridcell')).toHaveLength(17);
    expect(screen.getByText('Mié')).toBeInTheDocument();
    expect(screen.queryByText('Tu ventana dorada')).not.toBeInTheDocument();
  });
});

describe('InsightsEmptyState', () => {
  it('offers to start a session or plan the day', () => {
    const onStartFocus = vi.fn();
    const onPlanDay = vi.fn();
    themed(
      <InsightsEmptyState
        filter="Weekly"
        isPast={false}
        onStartFocus={onStartFocus}
        onPlanDay={onPlanDay}
      />,
    );
    expect(
      screen.getByText('Aún no hay datos de esta semana'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('Iniciar sesión de enfoque'));
    fireEvent.click(screen.getByText('Planear mi día'));
    expect(onStartFocus).toHaveBeenCalledTimes(1);
    expect(onPlanDay).toHaveBeenCalledTimes(1);
  });

  it('a past period has nothing to start', () => {
    themed(<InsightsEmptyState filter="Monthly" isPast />);
    expect(
      screen.getByText('No hubo actividad en este periodo'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Iniciar sesión de enfoque'),
    ).not.toBeInTheDocument();
  });
});

describe('InsightsHeader', () => {
  const props = {
    filter: 'Weekly',
    filters: ['Daily', 'Weekly', 'Monthly'],
    onFilterChange: vi.fn(),
    onReset: vi.fn(),
    periodLabel: '30 nov – 6 dic',
    onExport: vi.fn(),
    canExport: true,
  };

  it('every period can go back, not past today', () => {
    const onNavigate = vi.fn();
    themed(
      <InsightsHeader
        {...props}
        filter="Daily"
        baseDate={null}
        onNavigate={onNavigate}
      />,
    );
    fireEvent.click(screen.getByLabelText('Día anterior'));
    expect(onNavigate).toHaveBeenCalledWith('prev');
    expect(screen.getByLabelText('Día siguiente')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hoy' })).toBeDisabled();
  });

  it('a past week can come back to today', () => {
    const onReset = vi.fn();
    themed(
      <InsightsHeader
        {...props}
        baseDate="2026-11-23"
        onNavigate={vi.fn()}
        onReset={onReset}
      />,
    );
    expect(screen.getByText('Estadísticas')).toBeInTheDocument();
    expect(screen.getByLabelText('Semana siguiente')).not.toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Hoy' }));
    expect(onReset).toHaveBeenCalled();
  });

  it('exports the period', () => {
    const onExport = vi.fn();
    themed(
      <InsightsHeader
        {...props}
        baseDate={null}
        onNavigate={vi.fn()}
        onExport={onExport}
      />,
    );
    fireEvent.click(screen.getByText('Exportar CSV'));
    expect(onExport).toHaveBeenCalled();
  });

  it('while the first numbers load nothing can be switched', () => {
    themed(
      <InsightsHeader
        {...props}
        baseDate="2026-11-23"
        onNavigate={vi.fn()}
        disabled
      />,
    );
    for (const name of ['Diario', 'Semanal', 'Mensual', 'Hoy']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    expect(screen.getByLabelText('Semana anterior')).toBeDisabled();
    expect(screen.getByLabelText('Semana siguiente')).toBeDisabled();
    expect(screen.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  });
});
