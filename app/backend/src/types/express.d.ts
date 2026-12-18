import type { ActorContext } from "@swasthsetu/data-layer";
import type { SignedTokenClaims } from "../shared/security";

declare global {
  namespace Express {
    interface Request {
      correlationId: string;
      actor?: ActorContext;
      tokenClaims?: SignedTokenClaims;
    }
  }
}
