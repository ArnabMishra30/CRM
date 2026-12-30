import { z } from 'zod';
import { documentTypes } from './document.service.js';

const id = z.string().min(1);

export const generateSchema = {
  params: z.object({
    type: z.enum(documentTypes()),
    id,
  }),
  query: z.object({ download: z.enum(['0', '1']).optional() }),
};

export default { generateSchema };
