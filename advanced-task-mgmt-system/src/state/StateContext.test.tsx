import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StateProvider, useAppState } from './StateContext';

const { fromMock, getSectionsMock, useAuthMock } = vi.hoisted(() => ({
    fromMock: vi.fn(),
    getSectionsMock: vi.fn(),
    useAuthMock: vi.fn()
}));

vi.mock('../api/supabase', () => ({
    supabase: { from: fromMock }
}));

vi.mock('../api/sectionApi', () => ({
    getSections: getSectionsMock
}));

vi.mock('../hooks/useAuth', () => ({
    useAuth: useAuthMock
}));

function createQuery() {
    const result = Promise.resolve({ data: [], error: null });
    const base = {
        select: () => selected,
        order: () => result
    };
    const selected = {
        is: () => base,
        order: () => result
    };
    return base;
}

describe('StateProvider', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        fromMock.mockImplementation(createQuery);
        getSectionsMock.mockResolvedValue([]);
        useAuthMock.mockReturnValue({ user: { id: 'user-1' }, isLoading: false });
    });

    it('does not reload application data when the same user session is refreshed', async () => {
        const { result, rerender } = renderHook(() => useAppState(), {
            wrapper: ({ children }) => <StateProvider>{children}</StateProvider>,
        });

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(fromMock).toHaveBeenCalledTimes(2);

        useAuthMock.mockReturnValue({ user: { id: 'user-1' }, isLoading: false });
        rerender();

        expect(fromMock).toHaveBeenCalledTimes(2);
    });
});
