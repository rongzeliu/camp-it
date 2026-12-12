interface Props {
  size?: number;
}

export function CampfireLogo({ size = 24 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <path d="M5.5 26.5L26.5 21.5" stroke="var(--text-muted)" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M5.5 21.5L26.5 26.5" stroke="var(--text-primary)" strokeWidth="2.8" strokeLinecap="round" />
      <path
        d="M16 3.5C16 3.5 23.5 9.2 23.5 15.6C23.5 20.1 20.1 23.2 16 23.2C11.9 23.2 8.5 20.1 8.5 15.6C8.5 12.9 9.9 10.6 11.5 9C11.4 10.8 12.3 11.8 13.3 11.8C12.3 8.8 13.9 5.4 16 3.5Z"
        fill="var(--accent)"
      />
      <path
        d="M16.1 10.8C16.1 10.8 19.6 13.5 19.6 16.8C19.6 19.1 18 20.8 16 20.8C14 20.8 12.4 19.1 12.4 16.8C12.4 14.6 14.3 12.4 16.1 10.8Z"
        fill="var(--bg)"
        fillOpacity="0.45"
      />
    </svg>
  );
}
