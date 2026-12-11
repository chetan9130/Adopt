import { LayoutDashboard } from "lucide-react";
export default function ListingPreview({ pets }: { pets: any[] }) {
  return (
    <div className="screen">
      <small>
        <LayoutDashboard size={13} /> Shelter dashboard
      </small>
      <strong>My listings</strong>
      <div>
        {pets.slice(0, 3).map((p) => (
          <span key={p.id}>
            {p.photos[0] && <img src={p.photos[0]} alt="" />}
            {p.name}
          </span>
        ))}
      </div>
    </div>
  );
}
