// Schemas more than one API uses. Imported by the others as
// '@gerdquest/api-types/common' (the package's own export map), which both the
// game's bundler resolution and the CDK package's nodenext resolution accept.
import { z } from 'zod'

/** A calendar date, YYYY-MM-DD. */
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** Campaign ids: lower-case letters, digits and dashes, at most 64. */
export const campaignIdSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/)
