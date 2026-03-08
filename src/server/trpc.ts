import { initTRPC } from '@trpc/server'
import 'server-only'

const t = initTRPC.create()

export const router = t.router
export const publicProcedure = t.procedure