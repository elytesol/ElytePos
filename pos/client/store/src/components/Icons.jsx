const base = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true
};

export function Icon({ name, size = 18, className = '' }) {
  const props = { ...base, width: size, height: size, className };
  switch (name) {
    case 'cart':
      return <svg {...props}><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /><path d="M2 3h2.2l2.3 11.2a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L21 7H5.4" /></svg>;
    case 'search':
      return <svg {...props}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
    case 'left':
      return <svg {...props}><path d="m15 18-6-6 6-6" /></svg>;
    case 'right':
      return <svg {...props}><path d="m9 18 6-6-6-6" /></svg>;
    case 'check':
      return <svg {...props}><path d="m5 12 4.5 4.5L19 7" /></svg>;
    case 'arrow':
      return <svg {...props}><path d="M5 12h14m-6-6 6 6-6 6" /></svg>;
    case 'phone':
      return <svg {...props}><path d="M21 16.4v2.6a2 2 0 0 1-2.2 2A18 18 0 0 1 3 5.2 2 2 0 0 1 5 3h2.6a2 2 0 0 1 2 1.7c.1.8.3 1.5.6 2.2a2 2 0 0 1-.5 2.1L8.4 10a14 14 0 0 0 5.6 5.6l1-1.3a2 2 0 0 1 2.1-.5c.7.3 1.4.5 2.2.6a2 2 0 0 1 1.7 2Z" /></svg>;
    case 'pin':
      return <svg {...props}><path d="M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.7" /></svg>;
    case 'whatsapp':
      return <svg {...props}><path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-4.8a8.5 8.5 0 1 1 15.9-4.1Z" /><path d="M9 9.1c.3-.5.6-.5.9-.5h.6c.2 0 .5.1.6.5l.7 1.6c.1.3.1.5-.1.7l-.4.5c.5.9 1.3 1.7 2.2 2.2l.5-.4c.2-.2.4-.2.7-.1l1.6.7c.4.1.5.4.5.6v.6c0 .3 0 .6-.5.9-.6.5-1.4.7-2.4.4a9.6 9.6 0 0 1-5.3-5.3c-.3-1 0-1.8.4-2.4Z" /></svg>;
    case 'close':
      return <svg {...props}><path d="M18 6 6 18M6 6l12 12" /></svg>;
    case 'truck':
      return <svg {...props}><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7z" /><circle cx="7.5" cy="18" r="1.8" /><circle cx="17.5" cy="18" r="1.8" /></svg>;
    case 'package':
      return <svg {...props}><path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z" /><path d="M3 7l9 5 9-5M12 12v10" /></svg>;
    case 'clock':
      return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'refresh':
      return <svg {...props}><path d="M20 11a8 8 0 1 0-2 5.3M20 4v7h-7" /></svg>;
    case 'plus':
      return <svg {...props}><path d="M12 5v14M5 12h14" /></svg>;
    case 'minus':
      return <svg {...props}><path d="M5 12h14" /></svg>;
    case 'trash':
      return <svg {...props}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>;
    case 'tag':
      return <svg {...props}><path d="M3 11V4h7l10 10-7 7L3 11Z" /><circle cx="7.5" cy="7.5" r="1.2" /></svg>;
    case 'store':
      return <svg {...props}><path d="M3 9V5h18v4M4 9v11h16V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 20v-6h6v6" /></svg>;
    default:
      return <svg {...props}><circle cx="12" cy="12" r="9" /></svg>;
  }
}
