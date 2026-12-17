/**
 * GetStartedCard.test.tsx
 *
 * Functional tests for the 3-step "Get Started" wizard added in PR #182:
 * cohort name (with duplicate check) -> upload spreadsheets -> generate cohort + plan.
 *
 * @copyright 2026 Digital Aid Seattle
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UI_STRINGS } from '../../constants';

const navigate = vi.fn();
const notifications = { error: vi.fn(), success: vi.fn() };
const cohortService = { nameExists: vi.fn(), createPlan: vi.fn() };
const uploader = { validate_excel: vi.fn(), insert_from_excel: vi.fn() };
const createCohort = vi.fn();

vi.mock('react-router', () => ({ useNavigate: () => navigate }));
vi.mock('@digitalaidseattle/core', () => ({ useNotifications: () => notifications }));
vi.mock('../../services/cohort/ceCohortService', () => ({ CECohortService: { getInstance: () => cohortService } }));
vi.mock('../../services/cohort/createCohort', () => ({ createCohort: (...args: any[]) => createCohort(...args) }));
vi.mock('../../services/student/StudentUploader', () => ({ StudentUploader: { getInstance: () => uploader } }));
// Replace the dropzone with two buttons that "drop" a good or a bad file
vi.mock('../../components/FileUploader', () => ({
    default: ({ onChange }: any) => (
        <div>
            <button onClick={() => onChange([{ name: 'good.xlsx' }])}>drop-good</button>
            <button onClick={() => onChange([{ name: 'bad.xlsx' }])}>drop-bad</button>
        </div>
    )
}));

import { GetStartedCard } from './GetStartedCard';

const nextButton = () => screen.getAllByRole('button', { name: UI_STRINGS.NEXT })[0] as HTMLButtonElement;
const typeName = (value: string) =>
    fireEvent.change(screen.getByLabelText(UI_STRINGS.COHORT_NAME), { target: { value } });

async function goToUploadStep(name = 'Spring 2026') {
    typeName(name);
    fireEvent.click(nextButton());
    await screen.findByText('drop-good');
}

describe('GetStartedCard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        cohortService.nameExists.mockResolvedValue(false);
        uploader.validate_excel.mockImplementation(async (f: File) => f.name === 'bad.xlsx' ? ['Missing columns: email address'] : []);
        uploader.insert_from_excel.mockResolvedValue({ successProfiles: [{}], failedProfiles: [] });
        createCohort.mockResolvedValue({ id: 'c1', name: 'Spring 2026' });
        cohortService.createPlan.mockResolvedValue({ id: 'p1' });
    });
    afterEach(() => cleanup());

    it('disables Next until a name is typed', () => {
        render(<GetStartedCard />);
        expect(nextButton().disabled).toBe(true);
        typeName('   ');
        expect(nextButton().disabled).toBe(true);
        typeName('Spring 2026');
        expect(nextButton().disabled).toBe(false);
    });

    it('blocks the step and shows an error when the cohort name already exists', async () => {
        cohortService.nameExists.mockResolvedValue(true);
        render(<GetStartedCard />);
        typeName('Winter 2025');
        fireEvent.click(nextButton());
        expect(await screen.findByText(UI_STRINGS.COHORT_NAME_EXISTS)).toBeTruthy();
        expect(screen.queryByText('drop-good')).toBeNull();
    });

    it('clears the duplicate-name error as soon as the name is edited', async () => {
        cohortService.nameExists.mockResolvedValue(true);
        render(<GetStartedCard />);
        typeName('Winter 2025');
        fireEvent.click(nextButton());
        await screen.findByText(UI_STRINGS.COHORT_NAME_EXISTS);
        typeName('Winter 2026');
        expect(screen.queryByText(UI_STRINGS.COHORT_NAME_EXISTS)).toBeNull();
    });

    it('shows "unable to validate" and stays on step 1 if the name check fails', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => { });
        cohortService.nameExists.mockRejectedValue(new Error('network'));
        render(<GetStartedCard />);
        typeName('Spring 2026');
        fireEvent.click(nextButton());
        expect(await screen.findByText(UI_STRINGS.UNABLE_TO_VALIDATE_COHORT_NAME)).toBeTruthy();
        expect(screen.queryByText('drop-good')).toBeNull();
    });

    it('advances to the upload step when the name is free', async () => {
        render(<GetStartedCard />);
        await goToUploadStep();
        expect(cohortService.nameExists).toHaveBeenCalledWith('Spring 2026');
    });

    it('flags an invalid spreadsheet and keeps Next disabled until it is removed', async () => {
        render(<GetStartedCard />);
        await goToUploadStep();
        fireEvent.click(screen.getByText('drop-bad'));
        expect(await screen.findByText(UI_STRINGS.SPREADSHEET_INVALID_FILES)).toBeTruthy();
        const chip = screen.getByText('bad.xlsx');
        // Step-2 Next is the enabled/disabled "Next" currently mounted
        expect((screen.getAllByRole('button', { name: UI_STRINGS.NEXT }).pop() as HTMLButtonElement).disabled).toBe(true);

        // remove the bad file via the chip's delete icon
        fireEvent.click(chip.parentElement!.querySelector('svg')!);
        await waitFor(() => expect(screen.queryByText(UI_STRINGS.SPREADSHEET_INVALID_FILES)).toBeNull());
    });

    it('accepts a valid spreadsheet and enables Next', async () => {
        render(<GetStartedCard />);
        await goToUploadStep();
        fireEvent.click(screen.getByText('drop-good'));
        await screen.findByText('good.xlsx');
        await waitFor(() =>
            expect((screen.getAllByRole('button', { name: UI_STRINGS.NEXT }).pop() as HTMLButtonElement).disabled).toBe(false));
        expect(screen.queryByText(UI_STRINGS.SPREADSHEET_INVALID_FILES)).toBeNull();
    });

    async function reachGenerateStep() {
        await goToUploadStep();
        fireEvent.click(screen.getByText('drop-good'));
        await screen.findByText('good.xlsx');
        await waitFor(() =>
            expect((screen.getAllByRole('button', { name: UI_STRINGS.NEXT }).pop() as HTMLButtonElement).disabled).toBe(false));
        fireEvent.click(screen.getAllByRole('button', { name: UI_STRINGS.NEXT }).pop()!);
        await screen.findByRole('button', { name: UI_STRINGS.GENERATE_COHORT });
    }

    it('generate: uploads, creates the cohort with the trimmed name + a plan, then opens the plan', async () => {
        render(<GetStartedCard />);
        await goToUploadStep('  Spring 2026  ');
        fireEvent.click(screen.getByText('drop-good'));
        await screen.findByText('good.xlsx');
        await waitFor(() =>
            expect((screen.getAllByRole('button', { name: UI_STRINGS.NEXT }).pop() as HTMLButtonElement).disabled).toBe(false));
        fireEvent.click(screen.getAllByRole('button', { name: UI_STRINGS.NEXT }).pop()!);
        fireEvent.click(await screen.findByRole('button', { name: UI_STRINGS.GENERATE_COHORT }));

        await waitFor(() => expect(navigate).toHaveBeenCalledWith('/plan/p1'));
        expect(uploader.insert_from_excel).toHaveBeenCalledTimes(1);
        expect(createCohort).toHaveBeenCalledWith('Spring 2026');
        expect(notifications.success).toHaveBeenCalled();
    });

    it('generate: reports failed rows but still creates the cohort', async () => {
        uploader.insert_from_excel.mockResolvedValue({ successProfiles: [], failedProfiles: [{}, {}] });
        render(<GetStartedCard />);
        await reachGenerateStep();
        fireEvent.click(screen.getByRole('button', { name: UI_STRINGS.GENERATE_COHORT }));
        await waitFor(() => expect(navigate).toHaveBeenCalledWith('/plan/p1'));
        expect(notifications.error).toHaveBeenCalledWith(`${UI_STRINGS.ERROR_ADDING_STUDENTS} (2)`);
    });

    it('generate: sends the user to the cohort if plan creation fails after the cohort exists', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => { });
        cohortService.createPlan.mockRejectedValue(new Error('plan boom'));
        render(<GetStartedCard />);
        await reachGenerateStep();
        fireEvent.click(screen.getByRole('button', { name: UI_STRINGS.GENERATE_COHORT }));
        await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cohort/c1'));
        expect(notifications.error).toHaveBeenCalled();
    });

    it('generate: shows a generic error and does not navigate if an upload throws', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => { });
        uploader.insert_from_excel.mockRejectedValue(new Error('bad file'));
        render(<GetStartedCard />);
        await reachGenerateStep();
        fireEvent.click(screen.getByRole('button', { name: UI_STRINGS.GENERATE_COHORT }));
        await waitFor(() => expect(notifications.error).toHaveBeenCalledWith(UI_STRINGS.UNABLE_TO_CREATE_COHORT));
        expect(createCohort).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
    });
});
