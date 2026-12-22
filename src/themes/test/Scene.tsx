const SHAPES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  top: `${(i * 53) % 100}%`,
  scale: 0.4 + (i % 4) * 0.35,
  animationDelay: `${i * -1.3}s`,
}));

export function Scene() {
  return SHAPES.map((style, i) => <span key={i} className="test-shape" style={style} />);
}
