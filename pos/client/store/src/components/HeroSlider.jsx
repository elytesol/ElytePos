import { useEffect, useState } from 'react';
import { Icon } from './Icons.jsx';

const FALLBACK = [{
  eyebrow: 'Welcome',
  title: 'Shop Online With Us',
  text: 'Browse our catalogue and order for delivery in minutes.',
  tag: 'Easy online ordering'
}];

export default function HeroSlider({ slides, onExplore }) {
  const list = slides && slides.length ? slides : FALLBACK;
  const signature = list.map((slide) => slide.title).join('|');
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => { setIndex(0); }, [signature]);
  useEffect(() => {
    if (paused || list.length < 2) return undefined;
    const timer = setInterval(() => setIndex((current) => (current + 1) % list.length), 6000);
    return () => clearInterval(timer);
  }, [paused, list.length, signature]);

  const go = (delta) => setIndex((current) => (current + delta + list.length) % list.length);
  const slide = list[Math.min(index, list.length - 1)];

  return (
    <section
      className="store-hero"
      aria-label="Featured highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="store-hero-glow" aria-hidden="true" />
      <div className="store-hero-grid" aria-hidden="true" />
      <div className="store-container store-hero-inner">
        <div className="store-hero-copy" key={signature + index}>
          <span className="store-hero-eyebrow">{slide.eyebrow}</span>
          <h1>{slide.title}</h1>
          <p>{slide.text}</p>
          <div className="store-hero-actions">
            <button type="button" className="store-hero-cta" onClick={onExplore}>
              Explore the shop <Icon name="arrow" size={17} />
            </button>
            {slide.tag && <span className="store-hero-tag"><Icon name="truck" size={15} /> {slide.tag}</span>}
          </div>
        </div>
        <div className={`store-hero-art ${slide.image ? 'store-hero-art-photo' : ''}`} aria-hidden="true">
          {slide.image ? (
            <img src={slide.image} alt="" className="store-hero-photo" />
          ) : (
            <>
              <span className="store-hero-ring store-hero-ring-one" />
              <span className="store-hero-ring store-hero-ring-two" />
              <span className="store-hero-ring store-hero-ring-three" />
              <span className="store-hero-art-icon"><Icon name="store" size={40} /></span>
            </>
          )}
          <span className="store-hero-art-label">{slide.image ? 'TENWI · CURATED STYLE' : 'LIVE STOCK · EASY ORDERING'}</span>
        </div>
      </div>
      {list.length > 1 && (
        <div className="store-container store-hero-controls">
          <button type="button" className="store-hero-arrow" onClick={() => go(-1)} aria-label="Previous slide">
            <Icon name="left" size={17} />
          </button>
          <div className="store-hero-dots" role="tablist" aria-label="Slides">
            {list.map((item, dotIndex) => (
              <button
                key={item.title + dotIndex}
                type="button"
                className={`store-hero-dot ${dotIndex === index ? 'active' : ''}`}
                onClick={() => setIndex(dotIndex)}
                aria-label={`Go to slide ${dotIndex + 1}`}
                aria-selected={dotIndex === index}
                role="tab"
              />
            ))}
          </div>
          <button type="button" className="store-hero-arrow" onClick={() => go(1)} aria-label="Next slide">
            <Icon name="right" size={17} />
          </button>
          <span className="store-hero-counter">{String(index + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}</span>
        </div>
      )}
    </section>
  );
}
