type QuestMascotProps = {
  className?: string;
  size?: "mini" | "small" | "medium" | "large";
};

const sizes = {
  mini: "h-8 w-8",
  small: "h-16 w-16",
  medium: "h-24 w-24",
  large: "h-36 w-36"
};

export default function QuestMascot({ className = "", size = "medium" }: QuestMascotProps) {
  return (
    <img
      src="/kohei1.png"
      alt="Kohei's pineapple bun quest mascot"
      className={`${sizes[size]} object-contain ${className}`}
    />
  );
}
