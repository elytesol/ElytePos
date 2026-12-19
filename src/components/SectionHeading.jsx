export default function SectionHeading({ eyebrow, title, description, align = 'center', light = false, id }) {
  return (
    <div
      id={id}
      className={`section-heading section-heading-${align} ${light ? 'section-heading-light' : ''}`}
    >
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}
