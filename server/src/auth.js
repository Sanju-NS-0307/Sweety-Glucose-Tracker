import jwt from 'jsonwebtoken';

export const COOKIE_NAME = 'sweety_session';
const SESSION_SECONDS = 60 * 60 * 24 * 7;

export function cookieOptions(secure) {
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_SECONDS * 1000,
  };
}

export function setSessionCookie(response, user, { jwtSecret, secureCookies }) {
  const token = jwt.sign({ sub: user.id, email: user.email }, jwtSecret, {
    algorithm: 'HS256', expiresIn: SESSION_SECONDS, issuer: 'sweety-api', audience: 'sweety-web',
  });
  response.cookie(COOKIE_NAME, token, cookieOptions(secureCookies));
}

export function requireAuth({ jwtSecret }) {
  return (request, response, next) => {
    const token = request.cookies?.[COOKIE_NAME];
    if (!token) return response.status(401).json({ error: 'Please log in to continue.' });
    try {
      const claims = jwt.verify(token, jwtSecret, {
        algorithms: ['HS256'], issuer: 'sweety-api', audience: 'sweety-web',
      });
      if (!/^\d+$/.test(claims.sub)) throw new Error('Invalid subject');
      request.user = { id: claims.sub, email: claims.email };
      next();
    } catch {
      response.clearCookie(COOKIE_NAME, { ...cookieOptions(false), maxAge: undefined });
      return response.status(401).json({ error: 'Your session has expired. Please log in again.' });
    }
  };
}

export function requireSameOrigin(frontendOrigin) {
  return (request, response, next) => {
    const origin = request.get('origin');
    if (origin && origin !== frontendOrigin) {
      return response.status(403).json({ error: 'Request origin is not allowed.' });
    }
    next();
  };
}
