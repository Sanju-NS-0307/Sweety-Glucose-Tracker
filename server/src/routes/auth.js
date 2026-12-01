import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { COOKIE_NAME, cookieOptions, setSessionCookie } from '../auth.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function createAuthRouter({ store, jwtSecret, secureCookies, requireAuth }) {
  const router = Router();
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Please try again in 15 minutes.' },
  });

  router.post('/register', authLimiter, async (request, response, next) => {
    try {
      const body = request.body ?? {};
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = body.password;
      if (!name || name.length > 100) return response.status(400).json({ error: 'Enter your name (up to 100 characters).' });
      if (!EMAIL_PATTERN.test(email) || email.length > 254) return response.status(400).json({ error: 'Enter a valid email address.' });
      if (typeof password !== 'string' || Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72) {
        return response.status(400).json({ error: 'Password must be between 8 and 72 bytes.' });
      }
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await store.createUser({ name, email, passwordHash });
      setSessionCookie(response, user, { jwtSecret, secureCookies });
      response.status(201).json({ user });
    } catch (error) {
      if (error.code === '23505' && error.constraint === 'app_users_email_lower_unique') {
        return response.status(409).json({ error: 'An account with this email already exists.' });
      }
      next(error);
    }
  });

  router.post('/login', authLimiter, async (request, response, next) => {
    try {
      const body = request.body ?? {};
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const user = email ? await store.findUserByEmail(email) : null;
      const validPassword = user && password && await bcrypt.compare(password, user.passwordHash);
      if (!validPassword) return response.status(401).json({ error: 'Email or password is incorrect.' });
      const publicUser = { id: user.id, name: user.name, email: user.email };
      setSessionCookie(response, publicUser, { jwtSecret, secureCookies });
      response.json({ user: publicUser });
    } catch (error) { next(error); }
  });

  router.post('/logout', (request, response) => {
    response.clearCookie(COOKIE_NAME, { ...cookieOptions(secureCookies), maxAge: undefined });
    response.status(204).end();
  });

  router.get('/me', requireAuth, async (request, response, next) => {
    try {
      const user = await store.findUserById(request.user.id);
      if (!user) return response.status(401).json({ error: 'Please log in to continue.' });
      response.json({ user });
    } catch (error) { next(error); }
  });
  return router;
}
