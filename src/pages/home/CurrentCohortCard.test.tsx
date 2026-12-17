/**
 * CurrentCohortCard.test.tsx
 *
 * Tests for the home-page summary card added in PR #182. The MUI chart components are
 * replaced with stubs that expose their data, so we test the aggregation, not the SVG.
 *
 * @copyright 2026 Digital Aid Seattle
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const navigate = vi.fn();
const getLatest = vi.fn();

vi.mock('react-router', () => ({ useNavigate: () => navigate }));
vi.mock('../../api/ceCohortDao', () => ({ CECohortDao: { getInstance: () => ({ getLatest }) } }));
vi.mock('@mui/x-charts/PieChart', () => ({
    PieChart: ({ series }: any) => <div data-testid="pie">{JSON.stringify(series[0].data.map((d: any) => [d.label, d.value]))}</div>
}));
vi.mock('@mui/x-charts/BarChart', () => ({
    BarChart: ({ xAxis, series }: any) => <div data-testid="bar">{JSON.stringify([xAxis[0].data, series[0].data])}</div>
}));

import { CurrentCohortCard } from './CurrentCohortCard';

const enrol = (country?: string, gender?: string, age?: number) => ({ student: { country, gender, age } });

describe('CurrentCohortCard', () => {
    beforeEach(() => { vi.clearAllMocks(); });
    afterEach(() => cleanup());

    it('renders nothing when there is no cohort', async () => {
        getLatest.mockResolvedValue(null);
        const { container } = render(<CurrentCohortCard />);
        await act(async () => { });
        expect(container.textContent).toBe('');
    });

    it('shows counts and chart data aggregated from enrollments', async () => {
        getLatest.mockResolvedValue({
            id: 'c1', name: 'Winter 2025',
            plans: [{}, {}],
            enrollments: [
                enrol('Brazil', 'Female', 15),
                enrol('Brazil', 'Male', 15),
                enrol('Egypt', 'Female', 17),
                enrol('  ', undefined, undefined),
            ],
        });
        render(<CurrentCohortCard />);
        expect(await screen.findByText(/Winter 2025/)).toBeTruthy();

        const [countries, genders] = screen.getAllByTestId('pie').map(e => JSON.parse(e.textContent!));
        // sorted by count desc; blank country -> Unknown
        expect(countries[0]).toEqual(['Brazil', 2]);
        expect(countries).toContainEqual(['Egypt', 1]);
        expect(countries).toContainEqual(['Unknown', 1]);
        expect(genders[0]).toEqual(['Female', 2]);
        expect(genders).toContainEqual(['Male', 1]);
        expect(genders).toContainEqual(['Unknown', 1]);

        // ages sorted ascending, missing age skipped
        expect(JSON.parse(screen.getByTestId('bar').textContent!)).toEqual([[15, 17], [2, 1]]);

        // 4 students, 3 distinct "countries" (incl. Unknown), 2 plans
        const text = document.body.textContent!;
        expect(text).toMatch(/Number of Students:\s*4/);
        expect(text).toMatch(/Number of Countries:\s*3/);
        expect(text).toMatch(/Number of Plans:\s*2/);
    });

    it('hides charts for a cohort with no enrollments', async () => {
        getLatest.mockResolvedValue({ id: 'c2', name: 'Empty', enrollments: [], plans: [] });
        render(<CurrentCohortCard />);
        await screen.findByText(/Empty/);
        expect(screen.queryAllByTestId('pie')).toHaveLength(0);
        expect(screen.queryByTestId('bar')).toBeNull();
    });

    it('navigates to the cohort when the card is clicked', async () => {
        getLatest.mockResolvedValue({ id: 'c3', name: 'Clickable', enrollments: [], plans: [] });
        render(<CurrentCohortCard />);
        fireEvent.click((await screen.findByText(/Number of Countries/)));
        expect(navigate).toHaveBeenCalledWith('/cohort/c3');
    });
});
