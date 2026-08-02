// The API always shapes failures as `{ error: { code, message } }`, so every
// page unwrapped the same axios error by hand before showing it.
export function getErrorMessage(err, fallback = '') {
  return err?.response?.data?.error?.message || fallback;
}
