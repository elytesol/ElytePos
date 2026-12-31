import { Icon } from './Icons.jsx';

export default function Breadcrumbs({ items = [], navigate }) {
  if (!items.length) return null;
  return (
    <nav className="store-breadcrumbs" aria-label="Breadcrumb">
      <div className="store-container">
        <ol>
          {items.map((item, index) => {
            const last = index === items.length - 1;
            return (
              <li key={`${item.label}-${index}`}>
                {last || !item.to ? (
                  <span aria-current="page">{item.label}</span>
                ) : (
                  <>
                    <button type="button" onClick={() => navigate(item.to)}>{item.label}</button>
                    <Icon name="right" size={13} />
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
