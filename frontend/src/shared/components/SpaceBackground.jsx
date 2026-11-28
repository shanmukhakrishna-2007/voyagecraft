export function SpaceBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#070B14]">
      <div className="absolute inset-0 vc-grid-bg" />
      {/* Top-Left Mode Orb (20% opacity) */}
      <div
        className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full blur-[140px] opacity-20 transition-colors duration-500"
        style={{ backgroundColor: 'var(--mode)' }}
      />
      {/* Bottom-Right Violet Orb (15% opacity) */}
      <div className="absolute -bottom-48 -right-40 w-[540px] h-[540px] rounded-full bg-violet-600 blur-[150px] opacity-15" />
    </div>
  );
}
export default SpaceBackground;
