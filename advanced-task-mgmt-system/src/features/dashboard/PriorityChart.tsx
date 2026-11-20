import { memo, useMemo, useState } from 'react';
import { BarChart, Bar, PieChart, Pie, Sector, XAxis, YAxis, Tooltip, ResponsiveContainer,
    LabelList
} from 'recharts';
import type { PieSectorShapeProps } from 'recharts';
import type { TaskPriority } from '../../types/task';

interface PriorityChartProps {
    priorityCounts: Record<TaskPriority, number>;
    totalTasks: number;
}

const PRIORITY_COLORS: Record<TaskPriority, string> = {
    Low: '#22C55E',
    Medium: '#EAB308',
    High: '#F97316',
    Urgent: '#EF4444'
};

function PriorityChart({ priorityCounts, totalTasks }: PriorityChartProps) {
    const [priorityChartType, setPriorityChartType] = useState<'bar' | 'donut'>('donut');

    const hasTasks = totalTasks > 0;

    // Recreate chart data only when the priority counts change.
    const chartData = useMemo(
        () =>
            (Object.entries(priorityCounts) as [TaskPriority, number][]).map(
                ([priority, count]) => ({
                    priority,
                    count
                })
            ),
        [priorityCounts]
    );

    return (
        <section className="dashboard-priority-card">
            <h2>Task distribution by priority</h2>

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

            {!hasTasks ? (
                <p className="dashboard-card-empty">No task data available.</p>
            ) : priorityChartType === 'bar' ? (
                <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                        data={chartData}
                        margin={{
                            top: 20,
                            right: 10,
                            left: 5,
                            bottom: 5
                        }}
                    >
                        <XAxis
                            dataKey="priority"
                            interval={0}
                            angle={0}
                            textAnchor="middle"
                            height={45}
                            tickMargin={8}
                            tick={{ fontSize: 14 }}
                        />
                        <YAxis allowDecimals={false} />
                        <Tooltip wrapperClassName="dashboard-chart-tooltip" />
                        <Bar
                            dataKey="count"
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
                                )
                            }}
                        >
                            <LabelList dataKey="count" position="top" />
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
                                    nameKey="priority"
                                    cx="50%"
                                    cy="50%"
                                    innerRadius="43%"
                                    outerRadius="67%"
                                    stroke="none"
                                    paddingAngle={2}
                                    shape={(props: PieSectorShapeProps) => (
                                        <Sector
                                            {...props}
                                            fill={PRIORITY_COLORS[
                                                String(props.payload.priority) as TaskPriority
                                            ]}
                                        />
                                    )}
                                />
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

                    <div className="dashboard-donut-legend">
                        {chartData.map(({ priority, count }) => (
                            <div className="dashboard-donut-legend-item" key={priority}>
                                <span
                                    className="dashboard-donut-legend-color"
                                    style={{ backgroundColor: PRIORITY_COLORS[priority] }}
                                />
                                <span>{priority} ({count})</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </section>
    )
}

export default memo(PriorityChart);