import { z } from "zod";
import { createRouter, publicQuery } from "./middleware";
import { analyzeCase, approveCase, listAudit, listCases, rejectCase, retestCase } from "./queries/cases";

const caseId = z.object({ caseId: z.number().int().positive() });

export const casesRouter = createRouter({
  list: publicQuery.query(() => listCases()),
  audit: publicQuery
    .input(z.object({ caseId: z.number().int().positive().optional() }).optional())
    .query(({ input }) => listAudit(input?.caseId)),
  analyze: publicQuery.input(caseId).mutation(({ input }) => analyzeCase(input.caseId)),
  approve: publicQuery
    .input(caseId.extend({
      approver: z.string().trim().min(3, "Укажите имя утверждающего").max(120),
      confirmed: z.literal(true, { error: "Подтвердите проверку действия" }),
    }))
    .mutation(({ input }) => approveCase(input.caseId, input.approver)),
  reject: publicQuery
    .input(caseId.extend({
      actor: z.string().trim().min(3).max(120),
      reason: z.string().trim().min(5, "Укажите причину отклонения").max(1000),
    }))
    .mutation(({ input }) => rejectCase(input.caseId, input.actor, input.reason)),
  retest: publicQuery.input(caseId).mutation(({ input }) => retestCase(input.caseId)),
});

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  cases: casesRouter,
});

export type AppRouter = typeof appRouter;
