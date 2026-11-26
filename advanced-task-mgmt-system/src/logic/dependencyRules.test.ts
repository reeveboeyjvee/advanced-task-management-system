import { describe, expect, it } from 'vitest';
import type { TaskDependency } from '../types/task';
import { wouldCreateCircularDependency } from './dependencyRules';

describe('wouldCreateCircularDependency', () => {
    it('returns false when there are no existing dependencies', () => {
        const dependencies: TaskDependency[] = [];

        expect(wouldCreateCircularDependency('A', 'B', dependencies)).toBe(false);
    });

    it('returns false when adding a valid dependency', () => {
        const dependencies: TaskDependency[] = [
            {
                id: '1',
                task_id: 'B',
                depends_on_task_id: 'C',
            },
        ];

        expect(wouldCreateCircularDependency('A', 'B', dependencies)).toBe(false);
    });

    it('returns true when adding a direct circular dependency', () => {
        const dependencies: TaskDependency[] = [
            {
                id: '1',
                task_id: 'B',
                depends_on_task_id: 'A',
            },
        ];

        expect(wouldCreateCircularDependency('A', 'B', dependencies)).toBe(true);
    });

    it('returns true when adding an indirect circular dependency', () => {
        const dependencies: TaskDependency[] = [
            {
                id: '1',
                task_id: 'B',
                depends_on_task_id: 'C',
            },
            {
                id: '2',
                task_id: 'C',
                depends_on_task_id: 'A',
            },
        ];

        expect(wouldCreateCircularDependency('A', 'B', dependencies)).toBe(true);
    });

    it('returns true when a task depends on itself', () => {
        const dependencies: TaskDependency[] = [];

        expect(wouldCreateCircularDependency('A', 'A', dependencies)).toBe(true);
    });

    it('ignores unrelated dependency chains', () => {
        const dependencies: TaskDependency[] = [
            {
                id: '1',
                task_id: 'X',
                depends_on_task_id: 'Y',
            },
            {
                id: '2',
                task_id: 'Y',
                depends_on_task_id: 'Z',
            },
        ];

        expect(wouldCreateCircularDependency('A', 'B', dependencies)).toBe(false);
    });

    it('handles repeated dependency paths without getting stuck', () => {
        const dependencies: TaskDependency[] = [
            {
                id: '1',
                task_id: 'B',
                depends_on_task_id: 'C',
            },
            {
                id: '2',
                task_id: 'B',
                depends_on_task_id: 'D',
            },
            {
                id: '3',
                task_id: 'C',
                depends_on_task_id: 'E',
            },
            {
                id: '4',
                task_id: 'D',
                depends_on_task_id: 'E',
            },
        ];

        expect(wouldCreateCircularDependency('A', 'B', dependencies)).toBe(false);
    });
});
