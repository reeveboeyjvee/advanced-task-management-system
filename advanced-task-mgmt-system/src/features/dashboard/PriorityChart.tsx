import { memo, useMemo, useState } from 'react';
import {
    BarChart,
    Bar,
    PieChart,
    Pie,
    Sector,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    LabelList,
} from 'recharts';
import type { PieSectorShapeProps } from 'recharts';
import type { TaskPriority } from '../../types/task';

interface PriorityChartProps {
    // Receives the number of tasks assigned to each priority.
    priorityCounts: Record<TaskPriority, number>;

    // Provides the total number of tasks for the chart summary.
    totalTasks: number;
}

// Assign a consistent colour to each priority across the dashboard.
const PRIORITY_COLORS: Record<TaskPriority, string> = {
    Low: '#22c55e',
    Medium: '#eab308',
    High: '#f97316',
    Urgent: '#e11c1c',
};

// Defines the properties Recharts supplies when rendering a custom X-axis tick.
interface PriorityAxisTickProps {
    x?: number;
    y?: number;
    width?: number;
    visibleTicksCount?: number;
    payload?: { value: string | number };
}

// Estimate the width of a character to help determine whether an axis label fits.
const CHARACTER_WIDTH_RATIO = 0.56;

// Customise priority labels so they remain readable when the chart becomes narrower.
function PriorityAxisTick({
    x = 0,
    y = 0,
    width,
    visibleTicksCount,
    payload,
}: PriorityAxisTickProps) {
    // Convert the tick value into text, using an empty string if no value is provided.
    const label = String(payload?.value ?? '');

    // Estimate the space available for each label.
    // Use 80 pixels when Recharts does not provide enough sizing information.
    const slotWidth = width && visibleTicksCount ? width / visibleTicksCount : 80;

    // Reduce the font size when labels have less horizontal space.
    const fontSize = slotWidth < 50 ? 10 : slotWidth < 64 ? 11 : slotWidth < 84 ? 12 : 14;

    // Estimate the label's width using its character count and the selected font size.
    const labelWidth = label.length * fontSize * CHARACTER_WIDTH_RATIO;

    // Split multi-word labels into separate lines when they exceed the available space.
    const lines = labelWidth > slotWidth - 2 ? label.split(' ') : [label];

    return (
        <text x={x} y={y} textAnchor="middle" fill="var(--text-secondary)" fontSize={fontSize}>
            {lines.map((line, index) => (
                // Position each line beneath the previous one while keeping it centred.
                <tspan key={line} x={x} dy={index === 0 ? '0.9em' : '1.15em'}>
                    {line}
                </tspan>
            ))}
        </text>
    );
}

function PriorityChart({ priorityCounts, totalTasks }: PriorityChartProps) {
    // Allow users to switch between the bar and donut chart representations.
    const [priorityChartType, setPriorityChartType] = useState<'bar' | 'donut'>('donut');

    // Avoid rendering a chart when there are no tasks to display.
    const hasTasks = totalTasks > 0;

    // Convert the priority count object into the array format expected by Recharts.
    // Memoisation prevents rebuilding the chart data when the counts are unchanged.
    const chartData = useMemo(
        () =>
            (Object.entries(priorityCounts) as [TaskPriority, number][]).map(
                ([priority, count]) => ({
                    priority,
                    count,
                }),
            ),
        [priorityCounts],
    );

    return (
        <section className="dashboard-priority-card">
            <h2>Task distribution by priority</h2>

            {/* Let users choose which chart format best suits their view. */}
            <div className="dashboard-chart-options">
                <button
                    type="button"
                    onClick={() => setPriorityChartType('bar')}
                    aria-pressed={priorityChartType === 'bar'}
                >
                    Bar
                </button>
                <button
                    type="button"
                    onClick={() => setPriorityChartType('donut')}
                    aria-pressed={priorityChartType === 'donut'}
                >
                    Donut
                </button>
            </div>

            {/* Show an empty-state message instead of displaying a chart with no data. */}
            {!hasTasks ? (
                <p className="dashboard-card-empty">No task data available.</p>
            ) : priorityChartType === 'bar' ? (
                // Display priority counts as bars when the bar view is selected.
                <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                        data={chartData}
                        // Reserve space around the chart for labels and axis values.
                        margin={{
                            top: 20,
                            right: 8,
                            left: 0,
                            bottom: 5,
                        }}
                    >
                        <XAxis
                            // Use each priority name as the category label.
                            dataKey="priority"

                            // Display every priority instead of automatically skipping labels.
                            interval={0}

                            // Reserve vertical space for labels that may wrap onto multiple lines.
                            height={50}

                            // Add spacing between the axis and its labels.
                            tickMargin={4}

                            // Use the custom tick component to handle narrow chart layouts.
                            tick={(props) => (
                                <PriorityAxisTick {...(props as PriorityAxisTickProps)} />
                            )}
                        />

                        <YAxis
                            // Task counts are whole numbers, so decimal ticks are unnecessary.
                            allowDecimals={false}

                            // Reserve enough width for the numerical axis labels.
                            width={32}

                            // Match the axis text colour to the dashboard theme.
                            tick={{ fill: 'var(--text-secondary)' }}
                        />

                        {/* Display task details when the user hovers over a chart value. */}
                        <Tooltip wrapperClassName="dashboard-chart-tooltip" />

                        <Bar
                            // Use the task count as the height of each bar.
                            dataKey="count"

                            // Customise each bar according to its priority.
                            shape={(props) => {
                                const priority = String(props.payload.priority);

                                return (
                                    <rect
                                        x={props.x}
                                        y={props.y}
                                        width={props.width}
                                        height={props.height}
                                        fill={PRIORITY_COLORS[priority as TaskPriority]}
                                        rx={4}
                                    />
                                );
                            }}
                        >
                            {/* Display the numerical task count above each bar. */}
                            <LabelList
                                dataKey="count"
                                position="top"
                                fill="var(--text-secondary)"
                            />
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            ) : (
                // Display the priority counts as a donut chart with a legend.
                <div className="dashboard-donut-layout">
                    <div className="dashboard-donut-chart">
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie
                                    data={chartData}
                                    // Determine the size of each slice using its task count.
                                    dataKey="count"

                                    // Use the priority name when identifying each slice.
                                    nameKey="priority"

                                    // Centre the donut within the chart area.
                                    cx="50%"
                                    cy="50%"

                                    // Create the hollow centre and control the donut's thickness.
                                    innerRadius="43%"
                                    outerRadius="67%"

                                    // Remove slice borders for a cleaner appearance.
                                    stroke="none"

                                    // Add a small gap between priority slices.
                                    paddingAngle={2}

                                    // Apply the matching priority colour to each slice.
                                    shape={(props: PieSectorShapeProps) => (
                                        <Sector
                                            {...props}
                                            fill={
                                                PRIORITY_COLORS[
                                                    String(props.payload.priority) as TaskPriority
                                                ]
                                            }
                                        />
                                    )}
                                />

                                {/* Display the total task count in the centre of the donut. */}
                                <text
                                    x="50%"
                                    y="50%"
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                    className="dashboard-donut-total"
                                >
                                    {totalTasks}
                                </text>

                                {/* Show priority information when the user hovers over a slice. */}
                                <Tooltip wrapperClassName="dashboard-chart-tooltip" />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Provide a readable breakdown of each priority beside the donut. */}
                    <div className="dashboard-donut-legend">
                        {chartData.map(({ priority, count }) => (
                            <div className="dashboard-donut-legend-item" key={priority}>
                                <span
                                    // Use the same colour as the corresponding donut slice.
                                    className="dashboard-donut-legend-color"
                                    style={{ backgroundColor: PRIORITY_COLORS[priority] }}
                                />
                                <span>
                                    {priority} ({count})
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}

// Memoise the component so it can skip re-rendering when its props have not changed.
export default memo(PriorityChart);
