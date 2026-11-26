export type ErrorCode =
  | 'SKILL_NOT_FOUND'
  | 'FILE_NOT_FOUND'
  | 'CATALOG_INVALID'
  | 'KNOWLEDGE_INDEX_INVALID'
  | 'KNOWLEDGE_INTEGRITY_MISMATCH'
  | 'KNOWLEDGE_VERSION_MISMATCH'
  | 'DOCUMENT_NOT_FOUND'
  | 'UPSTREAM_REDIRECT'
  | 'UPSTREAM_TIMEOUT'
  | 'UPSTREAM_UNAVAILABLE'
  | 'UPSTREAM_HTTP_ERROR'
  | 'UPSTREAM_TOO_LARGE'
  | 'INTEGRITY_MISMATCH'
  | 'CONTENT_ENCODING_INVALID'
  | 'INTERNAL_ERROR';

export class ServiceError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}
