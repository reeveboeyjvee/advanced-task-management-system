import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { getAllAuditLogs } from '../api/auditApi';
import { getTasksByIds } from '../api/taskApi';
import { getTeamsByIds } from '../api/teamApi';
import type { Audit } from '../types/audit';
import AuditHistoryPage from './AuditHistoryPage';

vi.mock('../api/auditApi', () => ({
    getAllAuditLogs: vi.fn(),
}));

vi.mock('../api/taskApi', () => ({
    getTasksByIds: vi.fn(),
}));

vi.mock('../api/teamApi', () => ({
    getTeamsByIds: vi.fn(),
}));

vi.mock('../state/StateContext', () => ({
    usePeopleState: () => ({
        users: [
            { id: 'actor-1', name: 'Morgan Admin', email: 'morgan@example.com' },
            { id: 'member-1', name: 'Alex Member', email: 'alex@example.com' },
        ],
        avatarUrls: {},
        avatarColors: {},
    }),
    useProjectState: () => ({
        projects: [],
        archivedProjects: [],
        sections: [],
    }),
}));

describe('AuditHistoryPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAllAuditLogs).mockResolvedValue([
            {
                id: 'audit-added',
                user_id: 'actor-1',
                entity: 'team',
                entity_id: 'team-1',
                action: 'updated',
                changes: { member: { old: null, new: 'member-1' } },
                changed_at: '2026-11-17T04:13:47.629Z',
            },
            {
                id: 'audit-removed',
                user_id: 'actor-1',
                entity: 'team',
                entity_id: 'team-1',
                action: 'updated',
                changes: { member: { old: 'member-1', new: null } },
                changed_at: '2026-11-17T04:14:47.629Z',
            },
        ] as Audit[]);
        vi.mocked(getTasksByIds).mockResolvedValue([]);
        vi.mocked(getTeamsByIds).mockResolvedValue([
            {
                id: 'team-1',
                name: 'QA Team',
                description: '',
                created_by: 'actor-1',
                created_at: '',
                deleted_at: null,
            },
        ]);
    });

    it('shows the affected member for individual team additions and removals', async () => {
        render(<AuditHistoryPage />);

        expect(
            await screen.findByText('Team member added to: Alex Member QA Team'),
        ).toBeInTheDocument();
        expect(
            screen.getByText('Team member removed from: Alex Member QA Team'),
        ).toBeInTheDocument();
    });
});
