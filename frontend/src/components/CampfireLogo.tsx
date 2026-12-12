interface Props {
  size?: number;
}

export function CampfireLogo({ size = 28 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <rect width="40" height="40" rx="11" fill="var(--logo-bg)" />
      <path d="M9.5 31.5L30.5 26.5" stroke="#8C5332" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M9.5 26.5L30.5 31.5" stroke="#6B3D22" strokeWidth="3.6" strokeLinecap="round" />
      <path
        d="M20 7.5C20 7.5 28.5 13.8 28.5 20.6C28.5 25.4 24.7 28.8 20 28.8C15.3 28.8 11.5 25.4 11.5 20.6C11.5 17.7 13.1 15.1 14.9 13.4C14.7 15.4 15.8 16.5 16.9 16.5C15.8 13.2 17.6 9.6 20 7.5Z"
        fill="var(--accent)"
      />
      <path
        d="M20.2 15.2C20.2 15.2 24.4 18.4 24.4 22.1C24.4 24.7 22.4 26.6 20 26.6C17.6 26.6 15.6 24.7 15.6 22.1C15.6 19.6 17.9 17.1 20.2 15.2Z"
        fill="#FBBF24"
      />
      <circle cx="27.5" cy="9.5" r="1.6" fill="#F59E0B" />
    </svg>
  );
}
