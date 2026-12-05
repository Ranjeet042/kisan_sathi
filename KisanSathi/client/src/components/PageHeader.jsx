import { motion } from 'framer-motion';

// Title + subtitle block every dashboard page opens with, optionally with an
// action (button/link) pinned to the right.
export default function PageHeader({ title, subtitle, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={children ? 'flex flex-wrap items-center justify-between gap-4' : undefined}
    >
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="text-slate-600 mt-2">{subtitle}</p>}
      </div>
      {children}
    </motion.div>
  );
}
