import { motion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';

// Inline form-level error banner. `variant="soft"` is the auth-card style,
// `variant="bordered"` the larger one used on the full-width page forms.
export default function FormError({ message, variant = 'soft', icon: Icon = AlertCircle }) {
  if (!message) return null;
  const bordered = variant === 'bordered';
  const styles = bordered
    ? 'text-sm font-semibold text-red-600 bg-red-50 p-4 rounded-2xl border border-red-200'
    : 'text-sm text-red-600 bg-red-50 p-3 rounded-xl';
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex items-center gap-2 ${styles}`}
    >
      {bordered ? <Icon size={18} className="flex-shrink-0" /> : <Icon className="h-5 w-5 flex-shrink-0" />}
      <span>{message}</span>
    </motion.div>
  );
}
