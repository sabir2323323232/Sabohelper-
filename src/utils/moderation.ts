export interface ModerationResult {
  allowed: boolean;
  reason: string;
}

// Strict patterns for URLs, domains, messaging invites, and obfuscated links
const LINK_PATTERNS: RegExp[] = [
  /https?:\/\//i,
  /\bwww\./i,
  /\b(?:wa\.me|t\.me|bit\.ly|tinyurl\.com|youtu\.be|goo\.gl|linktr\.ee|shorturl\.at|is\.gd)\b/i,
  /\b[a-z0-9-]+\.(?:com|net|org|pk|in|io|co|xyz|info|me|gg|app|site|shop|online|link|top|vip|click|club|biz|tv|cc)\b/i,
  /\b[a-z0-9-]+\s*(?:\(\s*dot\s*\)|\[\s*dot\s*\]|\s+dot\s+)\s*(?:com|net|org|pk|in|io|xyz|me)\b/i,
  /@[a-z0-9_]{4,}/i,
];

// Strict earning, referral, crypto, scam, and solicitation keywords (English + Roman Urdu)
const EARNING_SPAM_PATTERNS: RegExp[] = [
  /\bearn\s*(?:money|cash|daily|online|free|dollars?|rs|pkr)\b/i,
  /\b(?:online\s*earning|daily\s*income|passive\s*income|work\s*from\s*home|part\s*time\s*job|make\s*money|free\s*money|quick\s*money|double\s*(?:your\s*)?money|free\s*bonus|sign\s*up\s*bonus|withdrawal|withdraw\s*proof)\b/i,
  /\b(?:paisa|paise|rupay|dollar)\s*(?:kamao|kamayein|kamain|kamana|double)\b/i,
  /\b(?:ghar\s*bethe|ghar\s*baith[ey]?)\s*(?:kamao|kamayein|earning|job|work)\b/i,
  /\b(?:refer|referral|promo\s*code|invite\s*code|affiliate|airdrop|crypto|bitcoin|usdt|binance|forex|trading\s*signal|investment\s*plan|invest\s*now|roi|guaranteed\s*profit)\b/i,
  /\b(?:whatsapp\s*me|dm\s*me|inbox\s*me|msg\s*me|message\s*me|contact\s*me|call\s*me|join\s*(?:my|our)\s*(?:group|channel|team)|telegram|click\s*(?:here|link|bio)|link\s*in\s*bio)\b/i,
  /\b(?:bisp|ehsaas\s*program\s*prize|lottery|jackpot|win\s*prize|lucky\s*draw)\b/i,
];

// Detect phone numbers used for soliciting off-platform contact (9+ digits allowing separators)
const PHONE_SOLICIT_PATTERN = /(?:\+?\d[\s\-().]{0,2}){9,}\d/;

export function validateCommunityComment(rawText: string): ModerationResult {
  const text = String(rawText || '').trim();

  if (text.length < 3) {
    return {
      allowed: false,
      reason: 'Comment kam az kam 3 huroof ka hona chahiye.',
    };
  }

  if (text.length > 500) {
    return {
      allowed: false,
      reason: 'Comment 500 huroof se zyada lamba nahi ho sakta.',
    };
  }

  for (const pattern of LINK_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'Is comment mein link, website ya username handle hai — links bilkul allow nahi hain.',
      };
    }
  }

  for (const pattern of EARNING_SPAM_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason:
          'Online earning, referral, crypto, promotion ya contact wale comments bilkul accept nahi kiye jate.',
      };
    }
  }

  if (PHONE_SOLICIT_PATTERN.test(text)) {
    return {
      allowed: false,
      reason: 'Apna ya kisi ka phone number comments mein likhna allow nahi hai.',
    };
  }

  return { allowed: true, reason: '' };
}
