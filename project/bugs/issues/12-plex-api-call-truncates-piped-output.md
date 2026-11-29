# The plex-api skill's `call.mjs` truncates JSON at 64 KB when piped

Status: ready-for-agent
Category: bug
Source: artist metadata exploration (2026-11-30); reproduced

## Agent brief
**Problem:** `.claude/skills/plex-api/scripts/call.mjs` calls `process.exit()` right after `console.log(...)`. When stdout is a pipe, Node writes to it asynchronously, so `process.exit()` ends the process before the rest of the output is written. Output stops at about 64 KB and the next command gets invalid JSON.

**Reproduce:**

    node .claude/skills/plex-api/scripts/call.mjs /library/metadata/<artistId>/similar --raw | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>JSON.parse(s))'

Result: `SyntaxError: Unterminated string in JSON at position 65535`. The same command redirected to a file (`> out.json`) gives complete JSON.

**Required behaviour:**
- Piped output is complete for any response size.
- The exit code stays 0 for a 2xx answer and 1 otherwise. The usage and validation failures in `fail()` keep their codes (1 or 2).

**Simplest fix:** Set `process.exitCode` instead of calling `process.exit()` at the two places after the response is printed (the non-JSON branch and the end of the file). `fail()` prints to stderr before any stdout output, so it can keep `process.exit()`.

## Comments
