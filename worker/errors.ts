export type CasaErrorKind = 'invalid' | 'unauthorized' | 'forbidden' | 'not-found' | 'conflict';

export class CasaError extends Error {
  constructor(
    readonly kind: CasaErrorKind,
    message: string
  ) {
    super(message);
    this.name = 'CasaError';
  }
}

export function casaErrorStatus(kind: CasaErrorKind): 400 | 401 | 403 | 404 | 409 {
  switch (kind) {
    case 'invalid':
      return 400;
    case 'unauthorized':
      return 401;
    case 'forbidden':
      return 403;
    case 'not-found':
      return 404;
    case 'conflict':
      return 409;
  }
}
