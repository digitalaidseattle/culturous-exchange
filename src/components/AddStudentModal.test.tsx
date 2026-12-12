/**
 *  AddStudentModal.test.tsx
 *
 *  @copyright 2026 Digital Aid Seattle
 *
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const notifications = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@digitalaidseattle/core", () => ({ useNotifications: () => notifications }));
// the form looks up the student's cohorts in the database, and the student service reads the students it knows the time zones of
vi.mock("../api/ceStudentDao", () => ({
    CEStudentDao: { getInstance: () => ({ getCohortsForStudent: vi.fn().mockResolvedValue([]), getAll: vi.fn().mockResolvedValue([]) }) }
}));

import { CEProfile, Student } from "../api/types";
import { AddStudentModal } from "./AddStudentModal";

const unassigned = [{ id: "u1", name: "Grace Hopper" }, { id: "u2", name: "Alan Turing" }] as CEProfile[];

const renderModal = (props: Partial<React.ComponentProps<typeof AddStudentModal>> = {}) => {
    const handlers = { onClose: vi.fn(), onSubmit: vi.fn(), onCreate: vi.fn().mockResolvedValue(undefined) };
    const view = render(<AddStudentModal title="Add Student" profiles={unassigned} isOpen {...handlers} {...props} />);
    return { ...handlers, ...view };
};

const field = (label: string) => screen.getByLabelText(new RegExp(`^${label}`)) as HTMLInputElement;
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } });
const addButton = () => screen.getByRole("button", { name: /^add student$|^adding/i }) as HTMLButtonElement;

/** Fills in every field with a student who is valid. */
const fillIn = async () => {
    type("First Name", "Ada");
    type("Last Name", "Lovelace");
    type("Email", "ada@example.com");
    type("City", "Nairobi");
    type("Country", "Kenya");
    type("Age", "16");
    fireEvent.mouseDown(screen.getByRole("combobox"));
    fireEvent.click(within(await screen.findByRole("listbox")).getAllByRole("option")[0]);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
};

describe("AddStudentModal", () => {
    beforeEach(() => { vi.clearAllMocks(); });

    it("opens on the form for a new student, with its title", () => {
        renderModal();
        expect(screen.getByText("Add Student", { selector: "span" })).toBeTruthy();
        expect(field("First Name")).toBeTruthy();
    });

    it("offers the two ways of adding a student as tabs along the top, the new student first and open", () => {
        renderModal();
        const tabs = screen.getAllByRole("tab");
        expect(tabs.map(tab => tab.textContent)).toEqual(["New student", "Add from list of unassigned students"]);
        expect(tabs[0].getAttribute("aria-selected")).toBe("true");
        expect(tabs[1].getAttribute("aria-selected")).toBe("false");
        // above the form, and no radio buttons choose between them
        const after = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
        expect(after(screen.getByRole("tablist"), field("First Name"))).toBe(true);
        expect(after(screen.getByText("Add Student", { selector: "span" }), screen.getByRole("tablist"))).toBe(true);
        expect(screen.getAllByRole("radio").every(radio => radio.getAttribute("name") === "gender")).toBe(true);
        // the form is the panel of the open tab
        expect(screen.getByRole("tabpanel").contains(field("First Name"))).toBe(true);
    });

    it("asks for a first name and a last name, not one full name", () => {
        renderModal();
        expect(field("First Name").value).toBe("");
        expect(field("Last Name").value).toBe("");
        expect(screen.queryByLabelText(/^Full Name/)).toBeNull();
        // side by side
        expect(field("First Name").closest(".MuiBox-root")).toBe(field("Last Name").closest(".MuiBox-root"));
    });

    it("has every other field the students table has, all editable, and the city and state that the time zone comes from", () => {
        renderModal();
        // email, country, age
        for (const label of ["Email", "Country", "Age", "City", "State"]) {
            const input = field(label);
            expect(input.disabled).toBe(false);
            expect(input.readOnly).toBe(false);
        }
        // anchor (a star to click), gender (a choice), and availability (a list of times to pick from)
        expect(screen.getByText("Anchor")).toBeTruthy();
        expect(screen.getByRole("img", { name: /star/i })).toBeTruthy();
        expect(screen.getByText("Gender")).toBeTruthy();
        expect(screen.getAllByRole("radio").length).toBeGreaterThan(2);
        expect(screen.getByRole("combobox")).toBeTruthy();
        // and there is no cohort field: they are going into this cohort
        expect(screen.queryByText("Cohorts")).toBeNull();
    });

    it("cannot add the student until every field is right", async () => {
        renderModal();
        expect(addButton().disabled).toBe(true);
        type("First Name", "Ada");
        type("Last Name", "Lovelace");
        // the others are still empty, and were never touched
        expect(addButton().disabled).toBe(true);
        await fillIn();
        await waitFor(() => expect(addButton().disabled).toBe(false));
    });

    it("says what is wrong with a name that is left out", () => {
        renderModal();
        type("First Name", "Ada");
        type("First Name", "");
        expect(screen.getByText("First name is required")).toBeTruthy();
        type("Last Name", "Lovelace");
        // the last name is fine now; the first is still missing
        expect(screen.getByText("First name is required")).toBeTruthy();
        type("First Name", "Ada");
        expect(screen.queryByText("First name is required")).toBeNull();
    });

    it("adds the student with the two names and the full name made from them", async () => {
        const { onCreate } = renderModal();
        await fillIn();
        await waitFor(() => expect(addButton().disabled).toBe(false));
        fireEvent.click(addButton());
        await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
        const student = onCreate.mock.calls[0][0] as Student;
        expect(student).toMatchObject({ first_name: "Ada", last_name: "Lovelace", name: "Ada Lovelace", email: "ada@example.com", city: "Nairobi", country: "Kenya", age: "16" });
        expect(student.timeWindows!.length).toBeGreaterThan(0);
        expect(student.id).toBeTruthy();
    });

    it("keeps the name in step as either part changes", async () => {
        const { onCreate } = renderModal();
        await fillIn();
        type("Last Name", "King");
        type("First Name", "Augusta");
        await waitFor(() => expect(addButton().disabled).toBe(false));
        fireEvent.click(addButton());
        await waitFor(() => expect(onCreate).toHaveBeenCalled());
        expect((onCreate.mock.calls[0][0] as Student).name).toBe("Augusta King");
    });

    it("stays busy, and cannot be closed, until the student is saved", async () => {
        let finish: () => void = () => { };
        const onCreate = vi.fn().mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
        const { onClose } = renderModal({ onCreate });
        await fillIn();
        await waitFor(() => expect(addButton().disabled).toBe(false));
        fireEvent.click(addButton());
        await waitFor(() => expect(addButton().textContent).toBe("Adding..."));
        expect(addButton().disabled).toBe(true);
        expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(onClose).not.toHaveBeenCalled();
        finish();
        await waitFor(() => expect(addButton().textContent).toBe("Add Student"));
    });

    it("Cancel closes without adding anyone", () => {
        const { onClose, onCreate, onSubmit } = renderModal();
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(onClose).toHaveBeenCalled();
        expect(onCreate).not.toHaveBeenCalled();
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it("can instead add students who are not in a cohort, as before", async () => {
        const { onSubmit, onCreate } = renderModal();
        fireEvent.click(screen.getByRole("tab", { name: "Add from list of unassigned students" }));
        expect(screen.getByRole("tab", { name: "Add from list of unassigned students" }).getAttribute("aria-selected")).toBe("true");
        // the new student form is put away, and nothing is chosen yet
        await waitFor(() => expect(screen.queryByLabelText(/^First Name/)).toBeNull());
        const submit = screen.getByRole("button", { name: "Submit" }) as HTMLButtonElement;
        expect(submit.disabled).toBe(true);
        fireEvent.mouseDown(screen.getByRole("combobox"));
        fireEvent.click(within(await screen.findByRole("listbox")).getByText("Alan Turing"));
        fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
        await waitFor(() => expect(submit.disabled).toBe(false));
        fireEvent.click(submit);
        expect(onSubmit).toHaveBeenCalledWith([unassigned[1]]);
        expect(onCreate).not.toHaveBeenCalled();
    });

    it("tells what to do on the list tab, or that there is no one to add", async () => {
        const { unmount } = renderModal();
        fireEvent.click(screen.getByRole("tab", { name: "Add from list of unassigned students" }));
        expect(await screen.findByText("Choose students")).toBeTruthy();
        unmount();
        renderModal({ profiles: [] });
        fireEvent.click(screen.getByRole("tab", { name: "Add from list of unassigned students" }));
        expect(await screen.findByText("Every student is in a cohort already.")).toBeTruthy();
    });

    it("keeps what was typed when going to the other tab and back", async () => {
        renderModal();
        type("First Name", "Ada");
        type("Email", "ada@example.com");
        fireEvent.click(screen.getByRole("tab", { name: "Add from list of unassigned students" }));
        await waitFor(() => expect(screen.queryByLabelText(/^First Name/)).toBeNull());
        fireEvent.click(screen.getByRole("tab", { name: "New student" }));
        expect(field("First Name").value).toBe("Ada");
        expect(field("Email").value).toBe("ada@example.com");
    });

    it("cannot change tabs while the student is being saved", async () => {
        const onCreate = vi.fn().mockImplementation(() => new Promise<void>(() => { }));
        renderModal({ onCreate });
        await fillIn();
        await waitFor(() => expect(addButton().disabled).toBe(false));
        fireEvent.click(addButton());
        await waitFor(() => expect(addButton().textContent).toBe("Adding..."));
        screen.getAllByRole("tab").forEach(tab => expect((tab as HTMLButtonElement).disabled).toBe(true));
    });

    it("starts again with an empty form each time it opens", async () => {
        const { rerender, onClose, onSubmit, onCreate } = renderModal();
        type("First Name", "Ada");
        rerender(<AddStudentModal title="Add Student" profiles={unassigned} isOpen={false} onClose={onClose} onSubmit={onSubmit} onCreate={onCreate} />);
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), { timeout: 5000 });
        rerender(<AddStudentModal title="Add Student" profiles={unassigned} isOpen onClose={onClose} onSubmit={onSubmit} onCreate={onCreate} />);
        expect(field("First Name").value).toBe("");
    });
});
