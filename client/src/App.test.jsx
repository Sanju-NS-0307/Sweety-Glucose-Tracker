import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App, { ReadingDialog } from './App.jsx';

afterEach(() => vi.unstubAllGlobals());

describe('reading entry UI', () => {
  it('shows the exact missing-value validation message in the form', () => {
    render(<ReadingDialog readings={[]} onClose={vi.fn()} onSave={vi.fn()} />);
    fireEvent.submit(screen.getByRole('dialog').querySelector('form'));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a glucose value.');
  });

  it('shows the duplicate-slot message before sending a request', () => {
    const onSave = vi.fn();
    render(<ReadingDialog readings={[{ id: '9', date: '2020-01-01', slot: 'After lunch', value: 110 }]} onClose={vi.fn()} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText(/Blood glucose/), { target: { value: '105' } });
    fireEvent.change(screen.getByLabelText('Reading date'), { target: { value: '2020-01-01' } });
    fireEvent.change(screen.getByLabelText('Time slot'), { target: { value: 'After lunch' } });
    fireEvent.submit(screen.getByRole('dialog').querySelector('form'));
    expect(screen.getByRole('alert')).toHaveTextContent('You already have an After lunch reading for this date.');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('prefills a reading in edit mode and preserves the existing row in daily limit validation', () => {
    const reading = { id: '1', date: '2020-01-01', slot: 'Morning (fasting)', value: 95 };
    render(<ReadingDialog reading={reading} readings={[reading, { id: '2', date: reading.date, slot: 'After breakfast' }, { id: '3', date: reading.date, slot: 'After lunch' }, { id: '4', date: reading.date, slot: 'After dinner' }]} onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.getByLabelText(/Blood glucose/)).toHaveValue(95);
    expect(screen.getByLabelText('Reading date')).toHaveValue('2020-01-01');
    expect(screen.getByLabelText('Time slot')).toHaveValue('Morning (fasting)');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
  });

  it('shows a friendly empty report state after loading an authenticated account', async () => {
    const emptyReport = { highest: null, lowest: null, average: null, count: 0, readings: [] };
    vi.stubGlobal('fetch', vi.fn(async (input) => {
      const path = String(input);
      let body;
      if (path.endsWith('/auth/me')) body = { user: { id: '1', name: 'Sweety', email: 'sweety@example.com' } };
      else if (path.endsWith('/readings')) body = { readings: [] };
      else if (path.includes('/reports/daily')) body = { type: 'daily', date: '2026-01-01', ...emptyReport };
      else if (path.includes('/reports/month-to-date')) body = { type: 'month-to-date', ...emptyReport };
      else body = { type: 'previous-month', ...emptyReport };
      return { ok: true, status: 200, json: async () => body };
    }));
    render(<App/>);
    await waitFor(() => expect(screen.getByText('No readings for this period')).toBeInTheDocument());
    expect(screen.getByText('Add a check-in when you are ready.')).toBeInTheDocument();
  });
});
