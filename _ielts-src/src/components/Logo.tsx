/** Julie wordmark. The outlines live once in index.html (#jl-word); the colour comes from the CSS variable --lw. */
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <svg className={`logo-word ${className}`.trim()} viewBox="-265 -1472 3831.2 1964" role="img" aria-label="Julie">
      <use href="#jl-word" />
    </svg>
  );
}
