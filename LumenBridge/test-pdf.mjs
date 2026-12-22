import assert from 'node:assert/strict'

// These browser classes are only needed for PDF.js rendering, which this
// extraction-only Node test never invokes.
globalThis.DOMMatrix ??= class {}
globalThis.ImageData ??= class {}
globalThis.Path2D ??= class {}
const {extractPdfText}=await import('../Lumen/pdf-text.mjs')

const {default:pdfFile}=await import('./pdf-fixture.cjs')

const signal=new AbortController().signal
assert.match(await extractPdfText(pdfFile('The sample passphrase is blue tulip.'),signal),/Page 1\s+The sample passphrase is blue tulip\./)
await assert.rejects(extractPdfText(pdfFile(''),signal),/no readable text/)
await assert.rejects(extractPdfText(new File(['broken file'],'invalid.pdf'),signal),/not a readable PDF/)
console.log('PASS generated PDF extraction, page markers, empty text and invalid PDF handling')
