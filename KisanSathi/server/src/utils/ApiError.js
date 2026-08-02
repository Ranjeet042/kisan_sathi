// Central ApiError class. Throw it anywhere; the error handler turns it into
// a uniform JSON response. `code` is a machine-readable string for the client.

export class ApiError extends Error {
  constructor(status, message, code = 'error', details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
