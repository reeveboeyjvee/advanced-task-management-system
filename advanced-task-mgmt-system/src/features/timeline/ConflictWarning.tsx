import type { TimelineScheduleConflict } from './timelineConflictChecker';
import type { AssigneeWorkloadOverlap } from './timelineWorkloadChecker';
import { formatDateOnly } from '../../utils/dateUtils';

// Define the information that the Timeline summary receives from its parent.
interface ConflictWarningProps {
    scheduleConflicts: TimelineScheduleConflict[];
    workloadOverlaps: AssigneeWorkloadOverlap[];
    onMoveStart: (conflict: TimelineScheduleConflict) => void;
}

// Display scheduling conflicts and overlapping workloads side by side.
export default function ConflictWarning({ scheduleConflicts, workloadOverlaps,
    onMoveStart
}: ConflictWarningProps) {
    // Count all overlapping task pairs across the affected assignees.
    const totalWorkloadOverlapPairs = workloadOverlaps.reduce(
        (total, workload) => total + workload.overlappingPairs.length, 0
    );

    return (
        <section className="timeline-summary" aria-label="Timeline summary">
            <article className="timeline-summary-card">
                <h3>Scheduling Conflicts ({scheduleConflicts.length})</h3>

                {scheduleConflicts.length > 0 ? (
                    <ul className="timeline-conflict-list">
                        {scheduleConflicts.map((conflict) => (
                            <li key={`${conflict.task.id}-${conflict.dependencyTask.id}`}>
                                <div className="timeline-conflict-row">
                                    <div className="timeline-summary-conflict">
                                        <span aria-hidden="true">!</span>
                                        <p>
                                            "{conflict.task.title}" starts{' '}
                                            {formatDateOnly(conflict.task.start_date)} before{' '}
                                            "{conflict.dependencyTask.title}" finishes{' '}
                                            {formatDateOnly(conflict.dependencyTask.due_date)}.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => onMoveStart(conflict)}
                                    >
                                        Move Start
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p>No scheduling conflicts.</p>
                )}
            </article>

            <article className="timeline-summary-card">
                <h3>Overlapping Workload</h3>
                <p>
                    {totalWorkloadOverlapPairs}{' '}
                    {totalWorkloadOverlapPairs === 1
                        ? 'overlapping pair'
                        : 'overlapping pairs'}
                </p>

                {workloadOverlaps.length > 0 ? (
                    <ul className="timeline-workload-list">
                        {workloadOverlaps.map((workload) => (
                            <li
                                key={workload.assignee.id}
                                className="timeline-workload-assignee"
                            >
                                <strong>
                                    {workload.assignee.name}: {workload.overlappingPairs.length}{' '}
                                    {workload.overlappingPairs.length === 1
                                        ? 'overlapping pair'
                                        : 'overlapping pairs'}
                                </strong>

                                <ul className="timeline-workload-pairs">
                                    {workload.overlappingPairs.map((pair) => (
                                        <li key={`${pair.firstTask.id}-${pair.secondTask.id}`}>
                                            "{pair.firstTask.title}" and "{pair.secondTask.title}"
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p>No overlapping workloads.</p>
                )}
            </article>
        </section>
    )
}