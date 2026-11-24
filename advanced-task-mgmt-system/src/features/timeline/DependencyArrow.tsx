// Explain the meaning of dependency arrows displayed by the Gantt chart.
export default function DependencyArrow() {
    return (
        <div className="timeline-dependency-legend">
            <span className="timeline-dependency-legend-line" aria-hidden="true" />
            <span>Finish-to-Start dependency</span>
        </div>
    );
}
