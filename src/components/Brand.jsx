export default function Brand({ compact = false, as = 'div', onClick }) {
  const Tag = as;
  return (
    <Tag
      className={`brand ${compact ? 'brand-compact' : ''}`}
      {...(as === 'button' ? { type: 'button', onClick } : {})}
    >
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="brand-word">
        Mind <em>Battle</em>
      </span>
    </Tag>
  );
}
