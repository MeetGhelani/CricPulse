import crypto from 'crypto';

const PEPPER = process.env.SCORING_TOKEN_PEPPER || 'cricpulse-default-pepper-change-in-prod';

export function generateScoringToken(): string {
  return `cp_score_${crypto.randomBytes(18).toString('base64url')}`;
}

export function hashScoringToken(token: string): string {
  return crypto.createHash('sha256').update(`${PEPPER}:${token}`).digest('hex');
}

export function verifyScoringToken(token: string, expectedHash: string): boolean {
  if (!token || !expectedHash) return false;
  const actualHash = hashScoringToken(token);
  const a = Buffer.from(actualHash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generatePublicMatchId(): string {
  return `M-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}
