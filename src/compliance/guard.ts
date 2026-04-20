import { createLogger } from '../utils/logger.js';

const logger = createLogger('compliance');

/**
 * Validates that a URL belongs to the approved domain.
 * Used in live mode before every navigation.
 */
export function isDomainApproved(url: string, approvedDomain: string): boolean {
  try {
    const parsed = new URL(url);
    const approved = approvedDomain.toLowerCase().replace(/^www\./, '');
    const actual = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return actual === approved || actual.endsWith(`.${approved}`);
  } catch {
    logger.warn({ url }, 'Could not parse URL for domain check');
    return false;
  }
}
