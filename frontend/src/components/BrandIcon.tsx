interface BrandIconProps {
  size?: number;
}

/** Фирменная иконка: три золотые монеты, лежащие друг на друге. */
export const BrandIcon = ({ size = 32 }: BrandIconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="8 8 32 32"
    aria-label="Три золотые монеты"
    role="img"
    focusable="false"
    style={{ display: 'block' }}
  >
    {/* нижняя монета */}
    <path d="M10 29v4a14 5 0 0 0 28 0v-4Z" fill="#b7790c" />
    <ellipse cx="24" cy="29" rx="14" ry="5" fill="#efb52e" />

    {/* средняя монета */}
    <path d="M10 22v4a14 5 0 0 0 28 0v-4Z" fill="#c98a12" />
    <ellipse cx="24" cy="22" rx="14" ry="5" fill="#f7c948" />

    {/* верхняя монета */}
    <path d="M10 15v4a14 5 0 0 0 28 0v-4Z" fill="#d99a16" />
    <ellipse cx="24" cy="15" rx="14" ry="5" fill="#ffd666" />
    <ellipse
      cx="24"
      cy="15"
      rx="9"
      ry="2.8"
      fill="none"
      stroke="#fff3c4"
      strokeWidth="1.4"
      opacity="0.9"
    />
  </svg>
);
