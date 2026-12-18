import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import type { DbTransactionManager } from "@swasthsetu/data-layer";
import { parsePaginationQuery, sendSuccess } from "../../shared/response";

export function createOrgRouter(deps: {
  db: DbTransactionManager;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  router.get("/phcs", async (req, res, next) => {
    try {
      const actor = req.actor!;
      const { page, pageSize } = parsePaginationQuery(req);
      const offset = (page - 1) * pageSize;

      const items = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
        const result = await tx.query(
          `SELECT id, organization_id, code, name, block_name, contact_phone, emergency_contact_info, status
           FROM phcs
           WHERE status = 'ACTIVE'
           ORDER BY name ASC
           LIMIT $1 OFFSET $2`,
          [pageSize, offset]
        );
        return result.rows;
      });

      sendSuccess(req, res, { items, page, pageSize });
    } catch (err) {
      next(err);
    }
  });

  router.get("/villages", async (req, res, next) => {
    try {
      const actor = req.actor!;
      const { page, pageSize } = parsePaginationQuery(req);
      const offset = (page - 1) * pageSize;

      const items = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
        const result = await tx.query(
          `SELECT id, phc_id, code, name, gram_panchayat, estimated_population, estimated_households, status
           FROM villages
           WHERE status = 'ACTIVE'
           ORDER BY name ASC
           LIMIT $1 OFFSET $2`,
          [pageSize, offset]
        );
        return result.rows;
      });

      sendSuccess(req, res, { items, page, pageSize });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
