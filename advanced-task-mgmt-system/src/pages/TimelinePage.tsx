import TimelineView from '../features/timeline/TimelineView';
import '../styles/Timeline.css';

export default function TimelinePage() {
    return (
        <div>
            <h1>Timeline</h1>
            <p>Visualize task schedules, durations, dependencies and scheduling conflicts.</p>

            <section className="timeline-accessibility">
                <h2>Keyboard Accessibility</h2>
                <ul>
                    <li>
                        <strong>Tab / Shift + Tab:</strong> Navigate between timeline controls and
                        task bars.
                    </li>
                    <li>
                        <strong>Enter / Space:</strong> Open the selected task's details.
                    </li>
                    <li>
                        <strong>Arrow keys:</strong> Scroll the timeline horizontally or vertically.
                    </li>
                    <li>
                        <strong>Shift + Left / Right:</strong> Move a task one day earlier or later.
                    </li>
                    <li>
                        <strong>Ctrl + Left / Right:</strong> Extend a task's start or due date by
                        one day.
                    </li>
                    <li>
                        <strong>Ctrl + Shift + Left / Right:</strong> Shorten a task by one day.
                    </li>
                </ul>
            </section>

            <TimelineView />
        </div>
    );
}
