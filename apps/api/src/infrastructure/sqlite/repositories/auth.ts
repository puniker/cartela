import type {
  AuthorityRepository,
  AuthTokenRepository,
  OAuthStateRepository,
  SessionRepository,
  UserRepository,
} from "../../../application/ports";
import type { Authority, AuthProviderName, AuthToken, AuthTokenPurpose, OAuthState, Session, User } from "../../../domain/auth";
import { isUniqueViolation, type Db } from "../database";
import type {
  AuthTokensTable,
  OAuthStatesTable,
  SessionsTable,
  UserAuthoritiesTable,
  UsersTable,
} from "../schema";

function toUser(row: UsersTable): User {
  return {
    id: row.id,
    email: row.email,
    emailVerifiedAt: row.email_verified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toAuthority(row: UserAuthoritiesTable): Authority {
  return {
    id: row.id,
    userId: row.user_id,
    provider: row.provider as AuthProviderName,
    providerSubject: row.provider_subject,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
  };
}

function toSession(row: SessionsTable): Session {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    lastSeenAt: row.last_seen_at,
    userAgent: row.user_agent,
    ip: row.ip,
  };
}

function toAuthToken(row: AuthTokensTable): AuthToken {
  return {
    id: row.id,
    userId: row.user_id,
    purpose: row.purpose as AuthTokenPurpose,
    tokenHash: row.token_hash,
    nextPath: row.next_path,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
  };
}

function toOAuthState(row: OAuthStatesTable): OAuthState {
  return {
    stateHash: row.state_hash,
    provider: "google",
    codeVerifier: row.code_verifier,
    nonce: row.nonce,
    nextPath: row.next_path,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

export function createUserRepository(db: Db): UserRepository {
  return {
    async findById(id) {
      const row = await db.selectFrom("users").selectAll().where("id", "=", id).executeTakeFirst();
      return row ? toUser(row) : null;
    },
    async findByEmail(email) {
      // La columna es COLLATE NOCASE: la comparación no distingue mayúsculas.
      const row = await db.selectFrom("users").selectAll().where("email", "=", email).executeTakeFirst();
      return row ? toUser(row) : null;
    },
    async insert(user) {
      try {
        await db
          .insertInto("users")
          .values({
            id: user.id,
            email: user.email,
            email_verified_at: user.emailVerifiedAt,
            created_at: user.createdAt,
            updated_at: user.updatedAt,
          })
          .execute();
        return true;
      } catch (error) {
        if (isUniqueViolation(error)) return false;
        throw error;
      }
    },
    async markEmailVerified(id, at) {
      await db
        .updateTable("users")
        .set({ email_verified_at: at, updated_at: at })
        .where("id", "=", id)
        .where("email_verified_at", "is", null)
        .execute();
    },
  };
}

export function createAuthorityRepository(db: Db): AuthorityRepository {
  return {
    async findForUser(userId, provider) {
      const row = await db
        .selectFrom("user_authorities")
        .selectAll()
        .where("user_id", "=", userId)
        .where("provider", "=", provider)
        .executeTakeFirst();
      return row ? toAuthority(row) : null;
    },
    async findBySubject(provider, subject) {
      const row = await db
        .selectFrom("user_authorities")
        .selectAll()
        .where("provider", "=", provider)
        .where("provider_subject", "=", subject)
        .executeTakeFirst();
      return row ? toAuthority(row) : null;
    },
    async insert(authority) {
      await db
        .insertInto("user_authorities")
        .values({
          id: authority.id,
          user_id: authority.userId,
          provider: authority.provider,
          provider_subject: authority.providerSubject,
          password_hash: authority.passwordHash,
          created_at: authority.createdAt,
          last_used_at: authority.lastUsedAt,
        })
        .execute();
    },
    async updatePasswordHash(userId, passwordHash) {
      await db
        .updateTable("user_authorities")
        .set({ password_hash: passwordHash })
        .where("user_id", "=", userId)
        .where("provider", "=", "password")
        .execute();
    },
    async markUsed(id, at) {
      await db.updateTable("user_authorities").set({ last_used_at: at }).where("id", "=", id).execute();
    },
  };
}

export function createSessionRepository(db: Db): SessionRepository {
  return {
    async insert(session) {
      await db
        .insertInto("sessions")
        .values({
          id: session.id,
          user_id: session.userId,
          token_hash: session.tokenHash,
          created_at: session.createdAt,
          expires_at: session.expiresAt,
          last_seen_at: session.lastSeenAt,
          user_agent: session.userAgent,
          ip: session.ip,
        })
        .execute();
    },
    async findActiveByTokenHash(tokenHash, now) {
      const row = await db
        .selectFrom("sessions")
        .selectAll()
        .where("token_hash", "=", tokenHash)
        .where("expires_at", ">", now)
        .executeTakeFirst();
      return row ? toSession(row) : null;
    },
    async touch(id, at) {
      await db.updateTable("sessions").set({ last_seen_at: at }).where("id", "=", id).execute();
    },
    async delete(id) {
      await db.deleteFrom("sessions").where("id", "=", id).execute();
    },
    async deleteForUser(userId) {
      await db.deleteFrom("sessions").where("user_id", "=", userId).execute();
    },
    async deleteExpired(now) {
      await db.deleteFrom("sessions").where("expires_at", "<=", now).execute();
    },
  };
}

export function createAuthTokenRepository(db: Db): AuthTokenRepository {
  return {
    async insert(token) {
      await db
        .insertInto("auth_tokens")
        .values({
          id: token.id,
          user_id: token.userId,
          purpose: token.purpose,
          token_hash: token.tokenHash,
          next_path: token.nextPath,
          created_at: token.createdAt,
          expires_at: token.expiresAt,
          used_at: token.usedAt,
        })
        .execute();
    },
    async invalidateForUser(userId, purpose, at) {
      await db
        .updateTable("auth_tokens")
        .set({ used_at: at })
        .where("user_id", "=", userId)
        .where("purpose", "=", purpose)
        .where("used_at", "is", null)
        .execute();
    },
    async consume(tokenHash, purpose, now) {
      const row = await db
        .updateTable("auth_tokens")
        .set({ used_at: now })
        .where("token_hash", "=", tokenHash)
        .where("purpose", "=", purpose)
        .where("used_at", "is", null)
        .where("expires_at", ">", now)
        .returningAll()
        .executeTakeFirst();
      return row ? toAuthToken(row) : null;
    },
  };
}

export function createOAuthStateRepository(db: Db): OAuthStateRepository {
  return {
    async insert(state) {
      await db
        .insertInto("oauth_states")
        .values({
          state_hash: state.stateHash,
          provider: state.provider,
          code_verifier: state.codeVerifier,
          nonce: state.nonce,
          next_path: state.nextPath,
          created_at: state.createdAt,
          expires_at: state.expiresAt,
        })
        .execute();
    },
    async consume(stateHash, now) {
      const row = await db.deleteFrom("oauth_states").where("state_hash", "=", stateHash).returningAll().executeTakeFirst();
      if (!row || row.expires_at <= now) return null;
      return toOAuthState(row);
    },
    async deleteExpired(now) {
      await db.deleteFrom("oauth_states").where("expires_at", "<=", now).execute();
    },
  };
}
