import { useMemo, useState } from "react";

interface AppLogoProps {
  className?: string;
  alt?: string;
}

const AppLogo = ({ className, alt = "UAEU Logo" }: AppLogoProps) => {
  const baseClassName = "w-[10rem] h-[2.5rem] sm:w-[13rem] sm:h-[3.25rem] md:w-[16rem] md:h-[4rem] object-contain";
  const candidates = useMemo(
    () => [
      "/UAE-Logo-card.png",
      "/UAE-Logo-card.jpg",
      "/UAE-Logo-card.jpeg",
      "/UAE-Logo-card.webp",
      "/UAE-Logo-card.svg",
      "/placeholder.svg",
    ],
    []
  );
  const [srcIndex, setSrcIndex] = useState(0);

  return (
    <img
      src={candidates[srcIndex]}
      alt={alt}
      className={`${baseClassName} ${className ?? ""}`.trim()}
      onError={() => setSrcIndex((prev) => Math.min(prev + 1, candidates.length - 1))}
    />
  );
};

export default AppLogo;
