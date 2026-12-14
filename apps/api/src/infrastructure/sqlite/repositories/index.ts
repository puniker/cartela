import type { Repositories } from "../../../application/ports";
import type { Db } from "../database";
import {
  createAuthorityRepository,
  createAuthTokenRepository,
  createOAuthStateRepository,
  createSessionRepository,
  createUserRepository,
} from "./auth";
import { createBusinessRepository, createMembershipRepository, createSlugRepository } from "./businesses";
import { createCatalogRepository, createHealthRepository } from "./catalog";
import { createCategoryRepository, createDishRepository } from "./menu";
import { createPublicMenuRepository } from "./public-menu";
import { createQrDesignRepository } from "./qr";
import { createUploadTicketRepository } from "./uploads";
import { createMenuVisitRepository } from "./visits";

export function createRepositories(db: Db): Repositories {
  return {
    users: createUserRepository(db),
    authorities: createAuthorityRepository(db),
    sessions: createSessionRepository(db),
    authTokens: createAuthTokenRepository(db),
    oauthStates: createOAuthStateRepository(db),
    businesses: createBusinessRepository(db),
    memberships: createMembershipRepository(db),
    slugs: createSlugRepository(db),
    catalog: createCatalogRepository(db),
    categories: createCategoryRepository(db),
    dishes: createDishRepository(db),
    publicMenu: createPublicMenuRepository(db),
    uploadTickets: createUploadTicketRepository(db),
    qrDesigns: createQrDesignRepository(db),
    menuVisits: createMenuVisitRepository(db),
    health: createHealthRepository(db),
  };
}
