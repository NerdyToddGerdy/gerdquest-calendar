// No zod here: the game's entry bundle imports this (sign-in runs before anything else loads).

/**
 * Google's first sign-in for an address an email account already has: the
 * pre sign-up trigger links them and stops that sign-in with this message.
 * The game sees it in the redirect's error_description and signs in again,
 * which now lands in the email account.
 */
export const ACCOUNT_LINKED_MARKER = 'GERDQUEST_LINKED'
