interface AeroXLogoProps {
  size?: number;
  className?: string;
}

export function AeroXLogo({ size = 26, className = "" }: AeroXLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#2563EB" />
      <path
        d="M9.5 25.5L16.2 10.5H19.8L26.5 25.5H22.8L21.3 21.8H14.7L13.2 25.5H9.5ZM15.9 18.7H20.1L18 13.5L15.9 18.7Z"
        fill="white"
      />
      <path
        d="M23.5 9.5L28 14L23.5 18.5"
        stroke="white"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.65"
      />
    </svg>
  );
}
