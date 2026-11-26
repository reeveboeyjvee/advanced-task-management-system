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
import type { TaskStatus } from '../../types/task';

interface StatusChartProps {
    statusCounts: Record<TaskStatus, number>;
    totalTasks: number;
}

// Defines the colour used to represent each task status in both chart types.
const STATUS_COLORS: Record<TaskStatus, string> = {
    Backlog: '#9CA3AF',
    'To Do': '#3B82F6',
    'In Progress': '#8B5CF6',
    'In Review': '#F59E0B',
    Done: '#22C55E',
};

// Properties Recharts provides when rendering a custom X-axis tick.
interface StatusAxisTickProps {
    x?: number;
    y?: number;
    width?: number;
    visibleTicksCount?: number;
    payload?: { value: string | number };
}

// Estimates the width of a character relative to the selected font size.
const CHARACTER_WIDTH_RATIO = 0.56;

// Adjusts status labels to fit their available space on smaller screens.
function StatusAxisTick({ x = 0, y = 0, width, visibleTicksCount, payload }: StatusAxisTickProps) {
    const label = String(payload?.value ?? '');

    // Divide the available axis width into slots for the visible labels.
    const slotWidth = width && visibleTicksCount ? width / visibleTicksCount : 80;

    // Reduce the font size when each label has less horizontal space.
    const fontSize = slotWidth < 50 ? 10 : slotWidth < 64 ? 11 : slotWidth < 84 ? 12 : 14;

    // Estimate whether the label needs to be split across multiple lines.
    const labelWidth = label.length * fontSize * CHARACTER_WIDTH_RATIO;
    const lines = labelWidth > slotWidth - 2 ? label.split(' ') : [label];

    return (
        <text x={x} y={y} textAnchor="middle" fill="var(--text-secondary)" fontSize={fontSize}>
            {lines.map((line, index) => (
                <tspan key={line} x={x} dy={index === 0 ? '0.9em' : '1.15em'}>
                    {line}
                </tspan>
            ))}
        </text>
    );
}

function StatusChart({ statusCounts, totalTasks }: StatusChartProps) {
    // Allows the user to switch between the bar and donut visualisations.
    const [statusChartType, setStatusChartType] = useState<'bar' | 'donut'>('bar');

    const hasTasks = totalTasks > 0;

    // Converts the status counts into the data structure expected by Recharts.
    // Memoization avoids rebuilding the chart data when the counts are unchanged.
    const chartData = useMemo(
        () =>
            (Object.entries(statusCounts) as [TaskStatus, number][]).map(([status, count]) => ({
                status,
                count,
            })),
        [statusCounts],
    );

    return (
        <section className="dashboard-status-card">
            <h2>Task distribution by status</h2>

            <div className="dashboard-chart-options">
                <button
                    type="button"
                    onClick={() => setStatusChartType('bar')}
                    aria-pressed={statusChartType === 'bar'}
                >
                    Bar
                </button>
                <button
                    type="button"
                    onClick={() => setStatusChartType('donut')}
                    aria-pressed={statusChartType === 'donut'}
                >
                    Donut
                </button>
            </div>

            {/* Show an empty state instead of rendering a chart with no task data. */}
            {!hasTasks ? (
                <p className="dashboard-card-empty">No task data available.</p>
            ) : statusChartType === 'bar' ? (
                <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                        data={chartData}
                        margin={{
                            top: 20,
                            right: 8,
                            left: 0,
                            bottom: 5,
                        }}
                    >
                        <XAxis
                            dataKey="status"
                            interval={0}
                            height={50}
                            tickMargin={4}
                            tick={(props) => <StatusAxisTick {...(props as StatusAxisTickProps)} />}
                        />
                        {/* Keeps the value axis compact so the chart has more room on phones. */}
                        <YAxis
                            allowDecimals={false}
                            width={32}
                            tick={{ fill: 'var(--text-secondary)' }}
                        />
                        <Tooltip wrapperClassName="dashboard-chart-tooltip" />
                        <Bar
                            dataKey="count"
                            shape={(props) => {
                                const status = String(props.payload.status);

                                // Apply the matching status colour to each individual bar.
                                return (
                                    <rect
                                        x={props.x}
                                        y={props.y}
                                        width={props.width}
                                        height={props.height}
                                        fill={STATUS_COLORS[status as TaskStatus]}
                                        rx={4}
                                    />
                                );
                            }}
                        >
                            {/* Displays each count above its corresponding bar. */}
                            <LabelList
                                dataKey="count"
                                position="top"
                                fill="var(--text-secondary)"
                            />
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            ) : (
                <div className="dashboard-donut-layout">
                    <div className="dashboard-donut-chart">
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie
                                    data={chartData}
                                    dataKey="count"
                                    nameKey="status"
                                    cx="50%"
                                    cy="50%"
                                    innerRadius="43%"
                                    outerRadius="67%"
                                    stroke="none"
                                    paddingAngle={2}
                                    // Colours each donut segment according to its task status.
                                    shape={(props: PieSectorShapeProps) => (
                                        <Sector
                                            {...props}
                                            fill={
                                                STATUS_COLORS[
                                                    String(props.payload.status) as TaskStatus
                                                ]
                                            }
                                        />
                                    )}
                                />
                                {/* Shows the total task count in the centre of the donut. */}
                                <text
                                    x="50%"
                                    y="50%"
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                    className="dashboard-donut-total"
                                >
                                    {totalTasks}
                                </text>
                                <Tooltip wrapperClassName="dashboard-chart-tooltip" />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Provides readable status names and counts alongside the donut chart. */}
                    <div className="dashboard-donut-legend">
                        {chartData.map(({ status, count }) => (
                            <div className="dashboard-donut-legend-item" key={status}>
                                <span
                                    className="dashboard-donut-legend-color"
                                    style={{ backgroundColor: STATUS_COLORS[status] }}
                                />
                                <span>
                                    {status} ({count})
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}

// Skips re-rendering when the component's props remain shallowly unchanged.
export default memo(StatusChart);
