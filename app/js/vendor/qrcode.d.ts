// Declarations for the third-party qrcode.js beside it. TypeScript resolves this
// file first, so the vendor source is not type-checked and not edited.

declare function qrcode(typeNumber: number, errorCorrectionLevel: string): any;
export default qrcode;
export const stringToBytes: any;
