import { motion } from 'framer-motion';
import Spinner from './Spinner.jsx';

// Primary form submit button: same spinner + "loading" label swap on every
// form, with the page's own gradient/rounding passed in via `className` and
// its own entrance/press animation via the remaining motion props.
export default function SubmitButton({ loading, loadingLabel, className = '', disabled, children, ...motionProps }) {
  return (
    <motion.button
      type="submit"
      className={className}
      disabled={disabled ?? loading}
      {...motionProps}
    >
      <span className="flex items-center justify-center gap-2">
        {loading ? (
          <>
            <Spinner />
            {loadingLabel}
          </>
        ) : children}
      </span>
    </motion.button>
  );
}
