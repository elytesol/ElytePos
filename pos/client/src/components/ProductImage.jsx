import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';

function initialsOf(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/** Product thumbnail with a clean Package/initials fallback when no image or the image fails. */
export default function ProductImage({ src, name = '', className = '', iconSize = 22 }) {
  const [failed, setFailed] = useState(false);
  const url = String(src ?? '').trim();

  useEffect(() => { setFailed(false); }, [url]);

  const wrapperClass = `product-card-icon product-image ${className}`.trim();

  if (!url || failed) {
    const initials = initialsOf(name);
    return (
      <span className={wrapperClass} aria-hidden="true">
        {initials ? <span className="product-image-initials">{initials}</span> : <Package size={iconSize} />}
      </span>
    );
  }

  return (
    <span className={wrapperClass}>
      <img src={url} alt={name || 'Product image'} loading="lazy" onError={() => setFailed(true)} />
    </span>
  );
}
