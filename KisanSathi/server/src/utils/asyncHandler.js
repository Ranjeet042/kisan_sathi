// Async route wrapper. Catches rejected promises so we don't have to
// repeat try/catch in every controller.

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
