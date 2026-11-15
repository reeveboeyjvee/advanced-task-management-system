import { useState } from 'react';
import { BarChart, Bar, PieChart, Pie, Sector, XAxis, YAxis, Tooltip, ResponsiveContainer,
    LabelList
} from 'recharts';
import type { PieSectorShapeProps } from 'recharts';
import type { TaskPriority } from '../../types/task';

// Define the information this component receives from DashboardPage.
interface PriorityChartProps {
    priorityCounts: Record<TaskPriority, number>; // Stores the number of tasks belonging to each priority.
    totalTasks: number; // Total number of tasks, displayed in the centre of the donut chart.
}

// Assign a consistent colour to each task priority.
const PRIORITY_COLORS: Record<TaskPriority, string> = {
    Low: '#22C55E',
    Medium: '#EAB308',
    High: '#F97316',
    Urgent: '#EF4444'
}

export default function PriorityChart({ priorityCounts, totalTasks }: PriorityChartProps) {
    // Store the selected chart type.
    // The default selection is donut, matching the original dashboard.
    const [priorityChartType, setPriorityChartType] = useState<'bar' | 'donut'>('donut');

    // Check whether there are any tasks to display in the charts.
    const hasTasks = totalTasks > 0;

    return (
        <section className="dashboard-priority-card">
            <h2>Task distribution by priority</h2>
            {/* Allow the user to switch between bar and donut charts. */}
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
            ) : (
                priorityChartType === 'bar' ? (
                    // Bar chart displays the number of tasks in each priority.
                    // Object.entries() converts the priority counts into chart data.
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart
                            data={Object.entries(priorityCounts).map(([priority, count]) => ({
                                priority,
                                count
                            }))}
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
                                    // Retrieve the priority name from the current chart data item.
                                    // This determines which colour should be used for the bar.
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
                                {/* Display the task count above each bar. */}
                                <LabelList dataKey="count" position="top" />
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                ) : (
                    // Donut chart displays the proportion of tasks in each priority.
                    // The innerRadius creates the hole in the middle of the chart.
                    <div className="dashboard-donut-layout">
                        <div className="dashboard-donut-chart">
                            <ResponsiveContainer width="100%" height={300}>
                                <PieChart>
                                    <Pie
                                        data={Object.entries(priorityCounts).map(([priority, count]) => ({
                                            priority,
                                            count
                                        }))}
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
                                                fill={PRIORITY_COLORS[String(props.payload.priority) as 
                                                    TaskPriority]}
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
                                    <Tooltip wrapperClassName="dashboard-chart-tooltip" />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        {/* Display priority names, matching colours and task counts. */}
                        <div className="dashboard-donut-legend">
                            {Object.entries(priorityCounts).map(([priority, count]) => (
                                <div className="dashboard-donut-legend-item" key={priority}>
                                    <span
                                        className="dashboard-donut-legend-color"
                                        style={{ backgroundColor: PRIORITY_COLORS[priority as TaskPriority] }}
                                    />
                                    <span>{priority} ({count})</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            )}
        </section>
    )
}