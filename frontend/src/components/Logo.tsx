import { Sprout } from "lucide-react";

export default function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "w-11 h-11" : size === "sm" ? "w-7 h-7" : "w-9 h-9";
  const icon = size === "lg" ? 22 : size === "sm" ? 15 : 18;
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-lg";

  return (
    <div className="flex items-center gap-2.5">
      <div className={`${box} rounded-xl bg-forest flex items-center justify-center shrink-0`}>
        <Sprout size={icon} className="text-moss" strokeWidth={2.4} />
      </div>
      <span className={`${text} font-bold text-ink tracking-tight`}>
        GramSetu <span className="text-forest">AI</span>
      </span>
    </div>
  );
}
