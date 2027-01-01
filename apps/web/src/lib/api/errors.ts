/** Thrown by v1 handlers → `{ error }` with this status. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
