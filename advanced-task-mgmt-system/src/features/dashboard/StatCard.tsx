interface StatCardProps {
    value: number | string; // The main number or percentage displayed on the card.
    label: string; // The description explaining what the displayed value represents.
    description?: string; // Optional supporting information displayed below the description.
}

// Displays one dashboard statistic.
// Props allow the parent component to reuse this card with different values.
export default function StatCard({ value, label, description }: StatCardProps) {
    return (
        <div className="dashboard-stat-card">
            <h2>{value}</h2>
            <p>{label}</p>
            {description && <span>{description}</span>}
        </div>
    );
}
