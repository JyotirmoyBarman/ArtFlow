/** Slow, blurred colour orbs behind the interface. Disabled for reduced motion via CSS. */
export function AmbientBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="absolute -left-40 -top-40 h-[520px] w-[520px] animate-float rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="absolute -right-32 top-1/3 h-[460px] w-[460px] animate-float rounded-full bg-fuchsia-600/[0.14] blur-[120px] [animation-delay:-6s]" />
      <div className="absolute -bottom-48 left-1/3 h-[520px] w-[520px] animate-float rounded-full bg-cyan-500/[0.12] blur-[130px] [animation-delay:-12s]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(5,5,10,0.6)_70%)]" />
    </div>
  );
}
