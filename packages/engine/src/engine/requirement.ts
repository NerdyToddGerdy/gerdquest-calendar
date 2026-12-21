// The written form of a counted requirement (an option's `requires`), shared by
// the reducer and the pack checks: `<prefix>*>=<n>` is "at least n of the run's
// flags or legacy marks start with prefix", as in `hl_freed_*>=12`.
export const COUNT_REQUIREMENT = /^([^*!]+)\*>=(\d+)$/
