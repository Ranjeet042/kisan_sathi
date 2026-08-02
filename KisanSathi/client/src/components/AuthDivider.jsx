// Horizontal rule with a centered caption ("or continue with…") between the
// auth form and the alternative sign-in options.
export default function AuthDivider({ label, className = 'my-6' }) {
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-slate-200" />
      </div>
      <div className="relative flex justify-center text-sm">
        <span className="bg-white/80 px-4 text-slate-500">{label}</span>
      </div>
    </div>
  );
}
