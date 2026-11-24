import TimelineView from '../features/timeline/TimelineView';

export default function TimelinePage() {
    return (
        <div>
            <h1>Timeline</h1>
            <p>Visualize task schedules, durations, dependencies and scheduling conflicts.</p>
            <TimelineView />
        </div>
    );
}
