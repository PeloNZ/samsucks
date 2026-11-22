# JSDoc types: strictness, first files, `.d.ts` layout

Type: grilling
Status: open
Blocked by: 01

## Question

How does ADR 0002 become a slice? Read ADR 0002 and the answer on ticket 01 (error counts).

- `jsconfig.json` strictness: `checkJs` only, or `strict`? Per-file `// @ts-check` first, or all files?
- Where do `.d.ts` files live (screen contract, Tizen and build globals)?
- Pin `typescript` in the `Dockerfile`. Add a `check.sh` step. Does the step fail on any error, or on new errors only?
- Which new interfaces from tickets 03, 04 and 08 get types first?
- Which existing errors does the slice fix, and which does it leave?

Record the spec fields in the answer.
