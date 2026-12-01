import { z } from 'zod';
import { BOARD_COLORS, PRIORITIES } from '../../shared/types';

const title = z.string().trim().min(1, 'Required').max(140);
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const boardSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(240).optional(),
  color: z.enum(BOARD_COLORS).optional(),
});

export const columnSchema = z.object({
  title: z.string().trim().min(1).max(40),
  wipLimit: z.number().int().min(1).max(99).nullable().optional(),
  isDone: z.boolean().optional(),
});

export const cardPatchSchema = z
  .object({
    title,
    description: z.string().max(4000),
    priority: z.enum(PRIORITIES),
    dueDate: dateKey.nullable(),
    assigneeId: z.number().int().positive().nullable(),
    labelIds: z.array(z.number().int().positive()).max(10),
    checklist: z
      .array(z.object({ id: z.string().min(1).max(40), text: z.string().trim().min(1).max(200), done: z.boolean() }))
      .max(50),
  })
  .partial()
  .strict();

export const newCardSchema = cardPatchSchema.extend({ title });

export const moveSchema = z.object({
  columnId: z.number().int().positive().optional(),
  index: z.number().int().min(0),
});
